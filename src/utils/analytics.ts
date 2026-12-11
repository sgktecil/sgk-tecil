/**
 * SGK Tecil ve Taksitlendirme - Ziyaretçi ve Google Analytics (GA4) Servisi
 * Kalıcı Firebase Firestore sayacı ile hem paylaşılan sunucu bağlantısında hem de
 * statik (GitHub Pages) yayında tüm kullanıcıların girişlerini eksiksiz kaydeder.
 */

import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseAdminUser,
  OperationType,
} from '../firebase';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

export interface VisitorStats {
  totalVisits: number;
  todayVisits: number;
  todayUniqueVisitors: number;
  todayCalculations: number;
  totalCalculations: number;
  lastVisitAt: string;
  lastVisitHost?: string;
  source?: 'cloud' | 'auth_required' | 'local';
}

const GA_STORAGE_KEY = 'sgk_ga_measurement_id';
const VISITOR_ID_KEY = 'sgk_anon_visitor_id';
const SESSION_ID_KEY = 'sgk_tab_session_id';
const SESSION_VISIT_LOGGED_KEY = 'sgk_visit_logged';
const DAILY_MARK_PREFIX = 'sgk_daily_mark_';
export const DEFAULT_GA_ID = 'G-2E98K2XJTQ';

let isGaInitialized = false;
let visitInitDispatched = false;

/**
 * Türkiye saatiyle (Europe/Istanbul) YYYY-MM-DD gün anahtarı üretir
 */
export function getTurkeyDateKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    if (/^20\d{2}-\d{2}-\d{2}$/.test(parts)) {
      return parts;
    }
  } catch {
    // fallback
  }
  const trMs = date.getTime() + 3 * 60 * 60 * 1000;
  return new Date(trMs).toISOString().split('T')[0];
}

function generateSafeToken(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeToken('v');
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateSafeToken('v');
  }
}

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeToken('s');
    sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return generateSafeToken('s');
  }
}

function getCurrentHost(): string {
  if (typeof window === 'undefined') return 'unknown';
  const raw = (window.location.hostname || 'local').trim();
  return (raw || 'local').slice(0, 120);
}

/**
 * Kayıtlı veya ortam değişkenindeki GA4 Ölçüm Kimliğini (Measurement ID) döner
 */
export function getGaMeasurementId(): string {
  try {
    const saved = localStorage.getItem(GA_STORAGE_KEY);
    if (saved && saved.trim().startsWith('G-')) {
      return saved.trim();
    }
  } catch {
    // ignore
  }

  const envId = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID;
  if (typeof envId === 'string' && envId.trim().startsWith('G-')) {
    return envId.trim();
  }

  return DEFAULT_GA_ID;
}

/**
 * Kullanıcının girdiği GA4 Ölçüm Kimliğini kaydeder ve GA4'ü başlatır
 */
export function setGaMeasurementId(id: string): boolean {
  const cleaned = id.trim().toUpperCase();
  if (cleaned && !cleaned.startsWith('G-')) {
    return false;
  }

  try {
    if (cleaned) {
      localStorage.setItem(GA_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(GA_STORAGE_KEY);
    }
  } catch {
    // ignore
  }

  if (cleaned) {
    loadGoogleAnalytics(cleaned);
  }
  return true;
}

/**
 * Google Analytics (gtag.js) scriptini sayfaya dinamik olarak ekler
 */
export function loadGoogleAnalytics(measurementId: string): void {
  if (typeof window === 'undefined' || !measurementId.startsWith('G-')) return;

  const existingScript = document.getElementById('sgk-ga4-script');
  if (existingScript) {
    existingScript.remove();
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer?.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    page_title: document.title,
    page_location: window.location.href,
    anonymize_ip: true,
  });

  const script = document.createElement('script');
  script.id = 'sgk-ga4-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);

  isGaInitialized = true;
}

/**
 * Uygulama açılışında analitiği başlatır
 */
export function initAnalytics(): void {
  if (!isGaInitialized) {
    const measurementId = getGaMeasurementId();
    if (measurementId) {
      loadGoogleAnalytics(measurementId);
    }
  }

  // React StrictMode çift tetiklemesine karşı oturum bazlı tek kayıt
  if (!visitInitDispatched) {
    visitInitDispatched = true;
    void recordVisit();
  }
}

/**
 * Özel bir kullanıcı hareketini (event) GA4'e ve Firestore'a gönderir
 */
export function trackEvent(eventName: string, params: Record<string, any> = {}): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    try {
      window.gtag('event', eventName, params);
    } catch (e) {
      console.warn('GA4 event gönderilemedi:', e);
    }
  }

  if (eventName.includes('hesaplama')) {
    const calcType: 'tecil' | 'maas' | 'tebligat' | 'diger' = eventName.includes('maas')
      ? 'maas'
      : eventName.includes('tebligat')
      ? 'tebligat'
      : eventName.includes('tecil')
      ? 'tecil'
      : 'diger';
    void recordCalculation(calcType);
  }
}

/**
 * Sayfa görüntüleme takibi
 */
export function trackPageView(title?: string): void {
  const measurementId = getGaMeasurementId();
  if (!measurementId || typeof window === 'undefined' || typeof window.gtag !== 'function') return;

  window.gtag('event', 'page_view', {
    page_title: title || document.title,
    page_location: window.location.href,
  });
}

/**
 * Test sinyali gönderir (kullanıcının GA4 Canlı panosunda hemen test edebilmesi için)
 */
export function sendTestEvent(): boolean {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', 'test_baglanti', {
      test_zamani: new Date().toLocaleTimeString('tr-TR'),
      aciklama: 'SGK Tecil Sistemi Test Sinyali',
    });
    return true;
  }
  return false;
}

/**
 * Ziyareti kalıcı Firestore veritabanına kaydeder (tüm cihaz ve yayınlarda ortak)
 */
export async function recordVisit(): Promise<void> {
  const dateKey = getTurkeyDateKey();
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  const host = getCurrentHost();

  // 1. Oturum bazlı giriş kaydı (aynı sekmede F5 yenilemede şişmez; yeni açılışta sayar)
  let alreadyLoggedSession = false;
  try {
    alreadyLoggedSession = sessionStorage.getItem(SESSION_VISIT_LOGGED_KEY) === '1';
  } catch {
    alreadyLoggedSession = false;
  }

  if (!alreadyLoggedSession) {
    const eventId = generateSafeToken('ve');
    try {
      await setDoc(doc(db, 'visit_events', eventId), {
        dateKey,
        visitorId,
        sessionId,
        host,
        createdAt: serverTimestamp(),
      });
      try {
        sessionStorage.setItem(SESSION_VISIT_LOGGED_KEY, '1');
      } catch {
        // ignore
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, `visit_events/${eventId}`);
      } catch {
        // Ağ engeli veya çevrimdışı durumda hesaplayıcı çalışmaya devam eder
      }
    }
  }

  // 2. Günlük tekil kişi kaydı (aynı tarayıcı günde 1 kez kaydedilir)
  let alreadyMarkedToday = false;
  try {
    alreadyMarkedToday = localStorage.getItem(`${DAILY_MARK_PREFIX}${dateKey}`) === '1';
  } catch {
    alreadyMarkedToday = false;
  }

  if (!alreadyMarkedToday) {
    const dailyId = `${dateKey}_${visitorId}`;
    try {
      await setDoc(doc(db, 'daily_visitors', dailyId), {
        dateKey,
        visitorId,
        host,
        createdAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(`${DAILY_MARK_PREFIX}${dateKey}`, '1');
      } catch {
        // ignore
      }
    } catch (error) {
      // Aynı tarayıcı daha önce aynı dailyId'yi yazdıysa (update yasak olduğu için) permission-denied normaldir
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
        try {
          localStorage.setItem(`${DAILY_MARK_PREFIX}${dateKey}`, '1');
        } catch {
          // ignore
        }
      }
    }
  }
}

/**
 * Yapılan hesaplamayı kalıcı Firestore istatistiğine işler
 */
export async function recordCalculation(
  calcType: 'tecil' | 'maas' | 'tebligat' | 'diger' = 'tecil'
): Promise<void> {
  const dateKey = getTurkeyDateKey();
  const visitorId = getOrCreateVisitorId();
  const host = getCurrentHost();
  const calcId = generateSafeToken('ce');

  try {
    await setDoc(doc(db, 'calculation_events', calcId), {
      dateKey,
      visitorId,
      calcType,
      host,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `calculation_events/${calcId}`);
    } catch {
      // Ağ engeli durumunda hesaplamayı kesme
    }
  }
}

/**
 * Yönetici Google hesabıyla oturum açar (istatistik okumak için gereklidir)
 */
export async function signInAdminWithGoogle(): Promise<{ ok: boolean; email?: string | null; error?: string }> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (!isFirebaseAdminUser(user)) {
      return {
        ok: false,
        email: user.email,
        error: `Bu hesap (${user.email || 'bilinmiyor'}) yetkili yönetici olarak tanımlı değil.`,
      };
    }
    return { ok: true, email: user.email };
  } catch (err: any) {
    const code = err?.code || '';
    let msg = err?.message || 'Google oturumu açılamadı.';
    if (code === 'auth/popup-closed-by-user') {
      msg = 'Giriş penceresi kapatıldı.';
    } else if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'bu alan adı';
      msg = `"${host}" alan adı henüz Firebase Yetkili Alan Adları (Authorized domains) listesinde ekli değil. Firebase Console > Authentication > Settings > Authorized domains bölümüne "${host}" ekleyebilirsiniz.`;
    }
    return { ok: false, error: msg };
  }
}

export async function signOutAdminGoogle(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore
  }
}

/**
 * Güncel ziyaret istatistiklerini kalıcı Firestore veritabanından çeker
 */
export async function fetchVisitorStats(): Promise<VisitorStats> {
  await auth.authStateReady();

  if (!isFirebaseAdminUser(auth.currentUser)) {
    return {
      totalVisits: 0,
      todayVisits: 0,
      todayUniqueVisitors: 0,
      todayCalculations: 0,
      totalCalculations: 0,
      lastVisitAt: '',
      source: 'auth_required',
    };
  }

  const todayKey = getTurkeyDateKey();

  try {
    const [
      totalVisitsSnap,
      todayVisitsSnap,
      todayUniqueSnap,
      totalCalcsSnap,
      todayCalcsSnap,
      latestVisitSnap,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'visit_events')),
      getCountFromServer(query(collection(db, 'visit_events'), where('dateKey', '==', todayKey))),
      getCountFromServer(query(collection(db, 'daily_visitors'), where('dateKey', '==', todayKey))),
      getCountFromServer(collection(db, 'calculation_events')),
      getCountFromServer(query(collection(db, 'calculation_events'), where('dateKey', '==', todayKey))),
      getDocs(query(collection(db, 'visit_events'), orderBy('createdAt', 'desc'), limit(1))),
    ]);

    let lastVisitAt = '';
    let lastVisitHost = '';
    if (!latestVisitSnap.empty) {
      const latestData = latestVisitSnap.docs[0].data() as { createdAt?: any; host?: string };
      if (latestData?.createdAt && typeof latestData.createdAt.toDate === 'function') {
        lastVisitAt = latestData.createdAt.toDate().toISOString();
      }
      if (typeof latestData?.host === 'string') {
        lastVisitHost = latestData.host;
      }
    }

    return {
      totalVisits: totalVisitsSnap.data().count,
      todayVisits: todayVisitsSnap.data().count,
      todayUniqueVisitors: todayUniqueSnap.data().count,
      todayCalculations: todayCalcsSnap.data().count,
      totalCalculations: totalCalcsSnap.data().count,
      lastVisitAt: lastVisitAt || new Date().toISOString(),
      lastVisitHost: lastVisitHost || undefined,
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'visit_events');
  }
}
