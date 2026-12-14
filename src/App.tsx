import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { ToolsDrawer } from './components/ToolsDrawer';
import { TaksitTablosu } from './components/TaksitTablosu';
import { VadeKarsilastirma } from './components/VadeKarsilastirma';
import { TaksitFormuModal } from './components/TaksitFormuModal';
import { DonemBorcDokumu, BorcTuruDagilimi } from './components/DonemBorcDokumu';
import {
  TecilUygunlukAnalizi,
  DonemOzetItem,
  SicilDokumOzet,
  GuideDemoMode,
  GUIDE_MODE_OPTIONS,
} from './components/TecilUygunlukAnalizi';
import { MuvafakatnameModal } from './components/MuvafakatnameModal';
import {
  SectionAssistantBanner,
  AssistantTooltipPin,
  GlobalSiteAssistant,
} from './components/SectionAssistantBanner';
import { SiteStatusModal } from './components/SiteStatusModal';
import { AnalyticsModal } from './components/AnalyticsModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { ContactMessageModal } from './components/ContactMessageModal';
import {
  formatTL,
  parseTL,
  calculate6183,
  getYetkiBilgisi,
  getTodayDateISO,
  detectIlGrubu,
  IlYetkiGrubu
} from './utils/calculator';
import { extractSgimAndSgm, cleanSgmName, extractSicilSiraNo } from './utils/sgkFormParser';
import {
  Coins,
  Calculator,
  Calendar,
  Percent,
  ShieldCheck,
  Building,
  Layers,
  ChevronDown,
  Sparkles,
  Scale,
  CheckCircle2,
  AlertTriangle,
  FileText,
  FileCheck,
  FileSignature,
  BarChart3,
  BookOpen,
  Clock,
  Inbox,
  Play,
  MousePointer2,
  Square
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseAdminUser } from './firebase';
import { safeStorage } from './utils/storage';
import { fetchSiteStatus, updateSiteStatus } from './utils/siteStatusService';
import { initAnalytics, trackEvent, signOutAdminGoogle } from './utils/analytics';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'amoled'>(() => {
    return (safeStorage.getItem('theme', 'light') as 'light' | 'dark' | 'amoled') || 'light';
  });
  const [colorTheme, setColorTheme] = useState<string>(() => {
    return safeStorage.getItem('themeColor', 'sgk') || 'sgk';
  });
  const [guideMode, setGuideMode] = useState<GuideDemoMode>(() => {
    const saved = safeStorage.getItem('sgk_tecil_guide_mode', 'gps_pulse') as GuideDemoMode;
    return GUIDE_MODE_OPTIONS.some((o) => o.id === saved) ? saved : 'gps_pulse';
  });

  const handleSelectGuideMode = (nextMode: GuideDemoMode) => {
    setGuideMode(nextMode);
    safeStorage.setItem('sgk_tecil_guide_mode', nextMode);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    safeStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-color', colorTheme);
    safeStorage.setItem('themeColor', colorTheme);
  }, [colorTheme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : prev === 'dark' ? 'amoled' : 'light'));
  };

  // Tools Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab'>('bilgiTab');
  const [drawerTitle, setDrawerTitle] = useState('Bilgi Portalı');

  const openDrawer = (tab: 'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab', title: string) => {
    setDrawerTab(tab);
    setDrawerTitle(title);
    setDrawerOpen(true);
  };

  // Taksit Formu & Döküm Modal state
  const [dokumOpen, setDokumOpen] = useState(false);
  const [hesapYesNoStep, setHesapYesNoStep] = useState<1 | 2 | 3>(1);
  const [taksitFormuOpen, setTaksitFormuOpen] = useState(false);
  const [muvafakatnameOpen, setMuvafakatnameOpen] = useState(false);

  // Canlı Yayın Durumu - Varsayılan açık (sunucudan dinamik sorgulanır)
  const [isSiteOpen, setIsSiteOpen] = useState<boolean>(true);
  const [siteStatusModalOpen, setSiteStatusModalOpen] = useState(false);
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageModalTab, setMessageModalTab] = useState<'send' | 'inbox'>('send');
  const hesapSectionRef = useRef<HTMLElement>(null);
  const demoTimersRef = useRef<number[]>([]);
  const demoSnapshotRef = useRef<{
    genelgeModu: '2026-24' | 'standart';
    faizOraniInput: string;
    teminatLimitiInput: string;
    taksitSayisi: number;
    taksitInput: string;
    pesinatTarihi: string;
    pesinatMode: 'taksiteGore' | 'yuzdeOn' | 'manuel';
    borcInput: string;
    pesinatInput: string;
    borcTuruDagilimi: BorcTuruDagilimi | null;
    hesapSonucu: ReturnType<typeof calculate6183>;
  } | null>(null);
  const [isDemoAnimating, setIsDemoAnimating] = useState(false);
  const [demoTargetKey, setDemoTargetKey] = useState<'borc' | 'taksit' | 'tarih' | 'faiz' | 'pesinat' | 'hesapla' | null>(null);
  const [demoStepInfo, setDemoStepInfo] = useState<{ step: number; total: number; title: string; detail: string } | null>(null);
  const [demoClickPulse, setDemoClickPulse] = useState(false);
  const [demoSpotlightRect, setDemoSpotlightRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  // Google Analytics ve Ziyaretçi Sayacını Başlat
  useEffect(() => {
    initAnalytics();
  }, []);

  // Geliştirici çalışma ortamı tespiti (bu önizleme penceresinde rahatça çalışabilmeniz için)
  const isDevHost = typeof window !== 'undefined' && (
    window.location.hostname.includes('-dev-') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );

  // Canlı bağlantıda (ais-pre-...) PIN veya yetkili Google hesabıyla (benbilmem812@gmail.com) yönetici girişi yapılmış mı?
  const [adminUnlockedSession, setAdminUnlockedSession] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('sgk_admin_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [isGoogleAdmin, setIsGoogleAdmin] = useState<boolean>(() => isFirebaseAdminUser(auth.currentUser));
  const [previewVisitorView, setPreviewVisitorView] = useState(false);
  const canSeeAdminOnly = (adminUnlockedSession || isGoogleAdmin) && !previewVisitorView;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setIsGoogleAdmin(isFirebaseAdminUser(user));
    });
    return unsub;
  }, []);

  // Sunucudan site durumunu ilk yüklemede ve periyodik olarak sorgula
  useEffect(() => {
    let isMounted = true;
    const syncStatus = async () => {
      const open = await fetchSiteStatus();
      if (isMounted) {
        setIsSiteOpen(open);
      }
    };

    // İlk açılışta hemen sunucuya sor
    syncStatus();

    // 4 saniyede bir ve sekme aktifleşince durumu senkronize et
    const interval = setInterval(syncStatus, 4000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncStatus();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isMounted = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const [adminAuthModalOpen, setAdminAuthModalOpen] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<'status' | 'analytics' | 'uygunluk' | null>(null);

  // Yönetici bölümlerine erişim kontrolü (Yalnızca PIN veya Yetkili Google hesabı doğrulamalı)
  const handleOpenAdminSection = (section: 'status' | 'analytics' | 'uygunluk') => {
    if (canSeeAdminOnly) {
      if (section === 'status') {
        setSiteStatusModalOpen(true);
      } else if (section === 'analytics') {
        setAnalyticsModalOpen(true);
      } else {
        setTimeout(() => {
          document.getElementById('tecil-uygunluk-analizi-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    } else {
      setPendingAdminAction(section);
      setAdminAuthModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    setAdminUnlockedSession(true);
    try {
      sessionStorage.setItem('sgk_admin_unlocked', 'true');
    } catch {}
    setAdminAuthModalOpen(false);
    if (pendingAdminAction === 'status') {
      setSiteStatusModalOpen(true);
    } else if (pendingAdminAction === 'analytics') {
      setAnalyticsModalOpen(true);
    } else if (pendingAdminAction === 'uygunluk') {
      showToast('Uygunluk Analizi paneli yalnızca sizin oturumunuz için açıldı.');
      setTimeout(() => {
        document.getElementById('tecil-uygunluk-analizi-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
    setPendingAdminAction(null);
  };

  const handleToggleSiteStatus = async (open: boolean) => {
    setIsSiteOpen(open);
    if (open) {
      setAdminUnlockedSession(true);
      setPreviewVisitorView(false);
      try {
        sessionStorage.setItem('sgk_admin_unlocked', 'true');
        safeStorage.setItem('sgk_site_canli_durumu', 'acik');
      } catch {}
    } else {
      try {
        safeStorage.setItem('sgk_site_canli_durumu', 'kapali');
      } catch {}
    }
    await updateSiteStatus(open);
    showToast(open ? 'Site canlıya açıldı. Tüm ziyaretçiler artık erişebilir.' : 'Site kapatıldı. Ziyaretçiler artık bakım ekranını görecek.');
  };

  // Sadece yöneticinin bildiği gizli kısayol: Alt + K veya Ctrl + Shift + A
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.altKey && (e.key === 'k' || e.key === 'K')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a'))
      ) {
        e.preventDefault();
        handleOpenAdminSection('status');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDevHost, canSeeAdminOnly]);

  // Genelge Modu: '2026-24' (03.12.2026 - 01.02.2027 %18 Faiz) | 'standart' (2024/12 & 2026/15)
  const [genelgeModu, setGenelgeModu] = useState<'2026-24' | 'standart'>('2026-24');
  const [ilYetkiGrubu, setIlYetkiGrubu] = useState<IlYetkiGrubu>('buyuksehir');

  // Form Inputs - Kullanıcı giriş yapıncaya kadar tamamen boş başlatılır
  const [borcInput, setBorcInput] = useState('');
  const [taksitSayisi, setTaksitSayisi] = useState(36);
  const [taksitInput, setTaksitInput] = useState('36');
  const [pesinatTarihi, setPesinatTarihi] = useState(() => getTodayDateISO());
  const [faizOraniInput, setFaizOraniInput] = useState('18');
  const [teminatLimitiInput, setTeminatLimitiInput] = useState('10.000.000,00');
  // Peşinat modu: 'taksiteGore' (Borç / Taksit Sayısı) | 'yuzdeOn' (Borç * 0.10) | 'manuel'
  const [pesinatMode, setPesinatMode] = useState<'taksiteGore' | 'yuzdeOn' | 'manuel'>('taksiteGore');
  const [pesinatInput, setPesinatInput] = useState('');
  const [borcTuruDagilimi, setBorcTuruDagilimi] = useState<BorcTuruDagilimi | null>(null);
  const [dokumDonemleri, setDokumDonemleri] = useState<DonemOzetItem[]>([]);
  const [dokumSicilleri, setDokumSicilleri] = useState<SicilDokumOzet[]>([]);

  // Accordion toggles
  const [likiditeOpen, setLikiditeOpen] = useState(false);
  const [teminatOpen, setTeminatOpen] = useState(false);
  const [devamEdenOpen, setDevamEdenOpen] = useState(false);
  const [mevcutKalanTaksitInput, setMevcutKalanTaksitInput] = useState('');
  const [mevcutPlanDurumu, setMevcutPlanDurumu] = useState<'likidite_050_ustu' | 'raporsuz_36ay' | 'likidite_050_alti'>('raporsuz_36ay');

  // Likidite inputs (Kullanıcı girmeden önce tutar olmaması için boş başlatılır)
  const [likiditeTab, setLikiditeTab] = useState<'bilanco' | 'isletme'>('bilanco');
  const [bilancoDv, setBilancoDv] = useState('');
  const [bilancoStok, setBilancoStok] = useState('');
  const [bilancoKy, setBilancoKy] = useState('');

  const [isletmeKasa, setIsletmeKasa] = useState('');
  const [isletmeBanka, setIsletmeBanka] = useState('');
  const [isletmeAlacak, setIsletmeAlacak] = useState('');
  const [isletmeBorclar, setIsletmeBorclar] = useState('');

  // Plan Tipi: 'kanuni' (6183 m.48 Artan Faizli - SGK Resmî Usulü) | 'esit' (Eşit Sabit Taksit)
  const [planTipi, setPlanTipi] = useState<'kanuni' | 'esit'>('kanuni');
  const [pesinatDahilMi, setPesinatDahilMi] = useState(false);

  // Hesaplama sonucu - Borç girilmeden önce boş cetvel
  const [hesapSonucu, setHesapSonucu] = useState(() => {
    return calculate6183(0, taksitSayisi, 0, pesinatTarihi, 18, 'kanuni', false);
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const parseFaizOrani = (val: string): number => {
    const parsed = parseFloat(val.replace(',', '.'));
    return !isNaN(parsed) && parsed >= 0 ? parsed : genelgeModu === '2026-24' ? 18 : 29;
  };

  const handleGenelgeModuChange = (yeniMod: '2026-24' | 'standart') => {
    setGenelgeModu(yeniMod);
    const yeniOranStr = yeniMod === '2026-24' ? '18' : '29';
    const yeniOranNum = yeniMod === '2026-24' ? 18 : 29;
    setFaizOraniInput(yeniOranStr);
    const borc = parseTL(borcInput);
    const pesinat = parseTL(pesinatInput);
    const res = calculate6183(borc, taksitSayisi, pesinat, pesinatTarihi, yeniOranNum, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
    showToast(
      yeniMod === '2026-24'
        ? '2026/24 Genelgesi (%18 faiz, 48 ay raporsuz sınır, güncel SGM yetkileri) aktif edildi.'
        : 'Standart 2024/12 & 2026/15 Genelgesi usulüne geçildi (%29).'
    );
  };

  const handlePlanTipiChange = (newPlan: 'kanuni' | 'esit') => {
    setPlanTipi(newPlan);
    const borc = parseTL(borcInput);
    const pesinat = parseTL(pesinatInput);
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, taksitSayisi, pesinat, pesinatTarihi, faiz, newPlan, pesinatDahilMi);
    setHesapSonucu(res);
    showToast(newPlan === 'kanuni' ? '6183 m.48 Resmî Kanuni Plan (artan faizli) seçildi.' : 'Eşit sabit taksitli plan seçildi.');
  };

  const handlePesinatDahilMiChange = (newPd: boolean) => {
    setPesinatDahilMi(newPd);
    const borc = parseTL(borcInput);
    const pesinat = parseTL(pesinatInput);
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, taksitSayisi, pesinat, pesinatTarihi, faiz, planTipi, newPd);
    setHesapSonucu(res);
    showToast(newPd ? 'Peşinat tablonun 1. sırasına dahil edildi.' : 'Peşinat tablodan ayrıldı.');
  };

  const getAutoPesinat = (borcVal: number, vadeVal: number, mode: 'taksiteGore' | 'yuzdeOn' | 'manuel' = pesinatMode): number => {
    if (borcVal <= 0) return 0;
    if (mode === 'yuzdeOn') {
      return Math.round(borcVal * 0.1 * 100) / 100;
    }
    return Math.round((borcVal / Math.max(1, vadeVal)) * 100) / 100;
  };

  const handlePesinatModeSelect = (newMode: 'taksiteGore' | 'yuzdeOn' | 'manuel') => {
    setPesinatMode(newMode);
    if (newMode === 'manuel') return;
    const borc = parseTL(borcInput);
    if (borc > 0) {
      const autoP = getAutoPesinat(borc, taksitSayisi, newMode);
      setPesinatInput(formatTL(autoP));
      const faiz = parseFaizOrani(faizOraniInput);
      const res = calculate6183(borc, taksitSayisi, autoP, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
    }
  };

  const clearDemoTimers = () => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearDemoTimers();
    };
  }, []);

  useEffect(() => {
    if (!isDemoAnimating || !demoTargetKey) {
      setDemoSpotlightRect(null);
      return;
    }

    const measure = () => {
      const container = hesapSectionRef.current;
      if (!container) return;
      const target = container.querySelector(`[data-demo-target="${demoTargetKey}"]`) as HTMLElement | null;
      if (!target) return;
      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      setDemoSpotlightRect({
        top: tRect.top - cRect.top - 5,
        left: tRect.left - cRect.left - 5,
        width: tRect.width + 10,
        height: tRect.height + 10,
      });
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const tId = window.setTimeout(measure, 80);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(tId);
      window.removeEventListener('resize', measure);
    };
  }, [isDemoAnimating, demoTargetKey, borcInput, taksitInput, pesinatInput]);

  const restoreDemoSnapshot = () => {
    const snap = demoSnapshotRef.current;
    if (!snap) return;
    setGenelgeModu(snap.genelgeModu);
    setFaizOraniInput(snap.faizOraniInput);
    setTeminatLimitiInput(snap.teminatLimitiInput);
    setTaksitSayisi(snap.taksitSayisi);
    setTaksitInput(snap.taksitInput);
    setPesinatTarihi(snap.pesinatTarihi);
    setPesinatMode(snap.pesinatMode);
    setBorcInput(snap.borcInput);
    setPesinatInput(snap.pesinatInput);
    setBorcTuruDagilimi(snap.borcTuruDagilimi);
    setHesapSonucu(snap.hesapSonucu);
    demoSnapshotRef.current = null;
  };

  const stopDemoAnimation = (restore = true) => {
    clearDemoTimers();
    if (restore) {
      restoreDemoSnapshot();
    }
    setIsDemoAnimating(false);
    setDemoTargetKey(null);
    setDemoStepInfo(null);
    setDemoClickPulse(false);
    setDemoSpotlightRect(null);
  };

  const startDemoAnimation = () => {
    clearDemoTimers();
    if (!demoSnapshotRef.current) {
      demoSnapshotRef.current = {
        genelgeModu,
        faizOraniInput,
        teminatLimitiInput,
        taksitSayisi,
        taksitInput,
        pesinatTarihi,
        pesinatMode,
        borcInput,
        pesinatInput,
        borcTuruDagilimi,
        hesapSonucu,
      };
    }

    const scenario = {
      borc: 1500000,
      vade: 36,
      faiz: '18',
      pesinatMode: 'taksiteGore' as const,
    };

    const today = getTodayDateISO();
    const validDate = today <= '2027-02-01' ? today : '2027-02-01';
    const faizNum = 18;
    const autoP = getAutoPesinat(scenario.borc, scenario.vade, scenario.pesinatMode);

    // Başlangıçta kutuları sıfırla ki kullanıcı her adımın doluşunu sakin bir tempoda görsün
    setGenelgeModu('2026-24');
    setFaizOraniInput(scenario.faiz);
    setTeminatLimitiInput('10.000.000,00');
    setTaksitSayisi(36);
    setTaksitInput('36');
    setPesinatTarihi(validDate);
    setPesinatMode(scenario.pesinatMode);
    setBorcInput('');
    setPesinatInput('');
    setBorcTuruDagilimi(null);
    setHesapSonucu(calculate6183(0, 36, 0, validDate, faizNum, planTipi, pesinatDahilMi));

    setIsDemoAnimating(true);
    setDemoTargetKey('borc');
    setDemoStepInfo({
      step: 1,
      total: 5,
      title: 'Borç Tutarı Yazılıyor',
      detail: 'Nokta koymadan sadece rakamları yazın; kutudan çıkınca sistem otomatik noktalar.',
    });

    hesapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    const triggerTap = (atMs: number) => {
      schedule(atMs, () => setDemoClickPulse(true));
      schedule(atMs + 500, () => setDemoClickPulse(false));
    };

    // 1. Adım: Borç tutarını yavaş ve okunaklı tempoda rakam rakam yaz
    const rawDigits = String(Math.round(scenario.borc));
    let t = 1400;
    for (let i = 1; i <= rawDigits.length; i++) {
      const slice = rawDigits.slice(0, i);
      schedule(t, () => {
        setBorcInput(slice);
      });
      t += 380;
    }
    triggerTap(t + 550);
    schedule(t + 850, () => {
      setBorcInput(formatTL(scenario.borc));
    });

    // 2. Adım: Taksit Sayısı
    t += 3100;
    schedule(t, () => {
      setDemoTargetKey('taksit');
      setDemoStepInfo({
        step: 2,
        total: 5,
        title: `${scenario.vade} Ay Vade Seçiliyor`,
        detail: '1–72 ay yazabilir veya alttaki hızlı vade düğmesine tıklayabilirsiniz (≤48 ay raporsuz).',
      });
    });
    triggerTap(t + 1500);
    schedule(t + 1800, () => {
      setTaksitSayisi(scenario.vade);
      setTaksitInput(scenario.vade.toString());
    });

    // 3. Adım: Peşinat Tarihi & Faiz
    t += 3900;
    schedule(t, () => {
      setDemoTargetKey('tarih');
      setDemoStepInfo({
        step: 3,
        total: 5,
        title: 'Tarih ve %18 Faiz Kontrolü',
        detail: '2026/24 Genelgesi için ilk ödeme en geç 01.02.2027 olmalı, yıllık faiz %18 gelir.',
      });
    });
    t += 3400;
    schedule(t, () => {
      setDemoTargetKey('faiz');
    });
    triggerTap(t + 1200);

    // 4. Adım: İlk Taksit / Peşinat
    t += 3500;
    schedule(t, () => {
      setDemoTargetKey('pesinat');
      setDemoStepInfo({
        step: 4,
        total: 5,
        title: `İlk Taksit (1/${scenario.vade}) Hesaplanıyor`,
        detail: `Borcun 1/${scenario.vade}'i (${formatTL(autoP)} ₺) otomatik ilk taksit olarak yerleşir.`,
      });
    });
    triggerTap(t + 1500);
    schedule(t + 1800, () => {
      setPesinatInput(formatTL(autoP));
    });

    // 5. Adım: Hesapla Butonuna Tıkla, Sonucu Göster ve Ardından Otomatik Temizle
    t += 4000;
    schedule(t, () => {
      setDemoTargetKey('hesapla');
      setDemoStepInfo({
        step: 5,
        total: 5,
        title: 'Plan Hesaplanıyor...',
        detail: '"Hesapla ve Planı Güncelle" butonuna basınca altta taksit cetveli ve Ek-1 hazırlanır.',
      });
    });
    triggerTap(t + 1500);
    schedule(t + 1800, () => {
      const res = calculate6183(
        scenario.borc,
        scenario.vade,
        autoP,
        validDate,
        faizNum,
        planTipi,
        pesinatDahilMi
      );
      setHesapSonucu(res);
      setDemoStepInfo({
        step: 5,
        total: 5,
        title: 'Örnek Plan Hazır!',
        detail: 'İşlem tamamlandı. Kendi verinizi girebilmeniz için form birazdan otomatik temizlenecek.',
      });
    });

    schedule(t + 5800, () => {
      restoreDemoSnapshot();
      setIsDemoAnimating(false);
      setDemoTargetKey(null);
      setDemoStepInfo(null);
      setDemoSpotlightRect(null);
      showToast('Örnek animasyon tamamlandı. Şimdi kendi bilgilerinizi girebilirsiniz.');
    });
  };

  const handleBorcChange = (val: string) => {
    setBorcInput(val);
    setBorcTuruDagilimi(null);
  };

  const handleBorcBlur = () => {
    const numeric = parseTL(borcInput);
    if (numeric > 0) {
      setBorcInput(formatTL(numeric));
      const autoPesinat = pesinatMode === 'manuel' ? parseTL(pesinatInput) : getAutoPesinat(numeric, taksitSayisi);
      if (pesinatMode !== 'manuel') {
        setPesinatInput(formatTL(autoPesinat));
      }
      const faiz = parseFaizOrani(faizOraniInput);
      const res = calculate6183(numeric, taksitSayisi, autoPesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
    }
  };

  const handlePesinatChange = (val: string) => {
    setPesinatInput(val);
    setPesinatMode('manuel');
    const num = parseTL(val);
    if (!isNaN(num) && num >= 0) {
      const borc = parseTL(borcInput);
      const faiz = parseFaizOrani(faizOraniInput);
      const res = calculate6183(borc, taksitSayisi, num, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
    }
  };

  const handlePesinatTarihiChange = (newDate: string) => {
    setPesinatTarihi(newDate);
    const borc = parseTL(borcInput);
    if (borc > 0 && newDate) {
      const pesinat = parseTL(pesinatInput);
      const faiz = parseFaizOrani(faizOraniInput);
      const res = calculate6183(borc, taksitSayisi, pesinat, newDate, faiz, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
    }
  };

  const handleFaizOraniChange = (val: string) => {
    setFaizOraniInput(val);
    const borc = parseTL(borcInput);
    const parsed = parseFloat(val.replace(',', '.'));
    if (borc > 0 && !isNaN(parsed) && parsed >= 0) {
      const pesinat = parseTL(pesinatInput);
      const res = calculate6183(borc, taksitSayisi, pesinat, pesinatTarihi, parsed, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
    }
  };

  const runCalculation = () => {
    const borc = parseTL(borcInput);
    const pesinat = parseTL(pesinatInput);
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, taksitSayisi, pesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
    trackEvent('tecil_hesaplama_yapildi', {
      borc_tutari: borc,
      vade: taksitSayisi,
      pesinat: pesinat,
      plan_tipi: planTipi,
    });
    showToast('Hesaplama başarıyla güncellendi.');
  };

  const handleSelectAlternativeVade = (newVade: number) => {
    setTaksitSayisi(newVade);
    setTaksitInput(newVade.toString());
    const borc = parseTL(borcInput);
    const autoPesinat = pesinatMode === 'manuel' ? parseTL(pesinatInput) : getAutoPesinat(borc, newVade);
    if (pesinatMode !== 'manuel') {
      setPesinatInput(formatTL(autoPesinat));
    }
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, newVade, autoPesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
    showToast(`${newVade} aylık vade seçildi ve ilk taksit otomatik hesaplandı.`);
  };

  const handleTaksitSayisiChange = (newVade: number) => {
    if (isNaN(newVade) || newVade <= 0) return;
    const validVade = Math.min(72, Math.max(1, newVade));
    setTaksitSayisi(validVade);
    setTaksitInput(validVade.toString());
    const borc = parseTL(borcInput);
    const autoPesinat = pesinatMode === 'manuel' ? parseTL(pesinatInput) : getAutoPesinat(borc, validVade);
    if (pesinatMode !== 'manuel') {
      setPesinatInput(formatTL(autoPesinat));
    }
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, validVade, autoPesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
  };

  const handleBorcChangeFromModal = (newBorc: number, newPesinat?: number) => {
    if (isNaN(newBorc) || newBorc <= 0) return;
    setBorcInput(formatTL(newBorc));
    setBorcTuruDagilimi(null);
    const pesinatVal = newPesinat !== undefined ? newPesinat : Math.round((newBorc / taksitSayisi) * 100) / 100;
    setPesinatInput(formatTL(pesinatVal));
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(newBorc, taksitSayisi, pesinatVal, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
  };

  const handlePesinatChangeFromModal = (newPesinat: number) => {
    if (isNaN(newPesinat) || newPesinat < 0) return;
    setPesinatInput(formatTL(newPesinat));
    const borc = parseTL(borcInput);
    const faiz = parseFaizOrani(faizOraniInput);
    const res = calculate6183(borc, taksitSayisi, newPesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
    setHesapSonucu(res);
  };

  // Borçlu bilgileri state
  const [borcluInfo, setBorcluInfo] = useState<{
    unvan?: string;
    sigortaNo?: string;
    isyeriAdresi?: string;
    ilMudurlugu?: string;
    sgkMerkezi?: string;
    tcknVkn?: string;
    vergiDairesi?: string;
    ticaretSicilNo?: string;
    telefon?: string;
    faks?: string;
    gsm?: string;
    eposta?: string;
    ikametgahAdresi?: string;
    ekSatir?: string;
    ekSatirBaslik?: string;
    ekSatirBirlestir?: boolean;
    ekSatir2?: string;
    ekSatirBaslik2?: string;
    ekSatirBirlestir2?: boolean;
  }>({
    ilMudurlugu: '',
    sgkMerkezi: '',
    unvan: '',
    sigortaNo: '',
    isyeriAdresi: '',
    tcknVkn: '',
    vergiDairesi: '',
    ticaretSicilNo: '',
    telefon: '',
    faks: '',
    gsm: '',
    eposta: '',
    ikametgahAdresi: '',
    ekSatir: '',
    ekSatirBaslik: '',
    ekSatirBirlestir: true,
    ekSatir2: '',
    ekSatirBaslik2: '',
    ekSatirBirlestir2: true,
  });

  const handleTransferFromDokum = (
    amount: number,
    unvan?: string,
    sicilNo?: string,
    adres?: string,
    sgm?: string,
    dagilim?: BorcTuruDagilimi
  ) => {
    if (amount > 0) {
      const formatted = formatTL(amount);
      setBorcInput(formatted);
      setBorcTuruDagilimi(dagilim || null);
      const autoPesinat = Math.round((amount / taksitSayisi) * 100) / 100;
      setPesinatInput(formatTL(autoPesinat));
      const faiz = parseFaizOrani(faizOraniInput);
      const res = calculate6183(amount, taksitSayisi, autoPesinat, pesinatTarihi, faiz, planTipi, pesinatDahilMi);
      setHesapSonucu(res);
      const turBilgisi =
        dagilim && dagilim.maxTurTutar > 0 && Math.abs(amount - dagilim.maxTurTutar) > 1
          ? ` (En yüksek borç türü — ${dagilim.maxTurAdi}: ${formatTL(dagilim.maxTurTutar)} ₺)`
          : '';
      showToast(`SGK dökümündeki tutar (${formatted} ₺${turBilgisi}) aktarıldı. İlk taksit (${formatTL(autoPesinat)} ₺) tecil planına yansıtıldı.`);
    }

    if (unvan || sicilNo || adres || sgm) {
      const parsedLocation = extractSgimAndSgm(`${sgm || ''} ${adres || ''} ${sicilNo || ''}`);
      setBorcluInfo((prev) => {
        let nextIl = parsedLocation.il || prev.ilMudurlugu || '';
        let nextMerkez = parsedLocation.merkez || '';

        // Kullanıcı kesin kuralı: İl Ordu ise Sosyal Güvenlik Merkezi her zaman ALTINORDU olmalıdır
        if (nextIl.toLocaleUpperCase('tr-TR').trim() === 'ORDU') {
          nextMerkez = 'ALTINORDU';
        } else if (!nextMerkez && sgm) {
          nextMerkez = cleanSgmName(sgm, nextIl);
        }

        return {
          ...prev,
          ...(unvan ? { unvan } : {}),
          ...(sicilNo ? { sigortaNo: extractSicilSiraNo(sicilNo) } : {}),
          ...(adres ? { isyeriAdresi: adres } : {}),
          ...(nextIl ? { ilMudurlugu: nextIl } : {}),
          ...(nextMerkez ? { sgkMerkezi: nextMerkez } : {}),
        };
      });

      const detectedGroup = detectIlGrubu(parsedLocation.il || borcluInfo.ilMudurlugu);
      if (detectedGroup) {
        setIlYetkiGrubu(detectedGroup);
      }
    }
  };

  // Dinamik Teminat ve Yetki Hesaplamaları
  const currentBorc = parseTL(borcInput);
  const hasCokluBorcTuru =
    Boolean(borcTuruDagilimi && borcTuruDagilimi.maxTurTutar > 0 && Math.abs(currentBorc - borcTuruDagilimi.maxTurTutar) > 1);
  // 900.000 TL belge sınırı ve 2026/24 yetki tutarları borç türü bazında (Prim+GZ, İPC+GZ, İşsizlik+GZ ayrı ayrı) ölçülür
  const zorDurumEsasBorc =
    borcTuruDagilimi && borcTuruDagilimi.maxTurTutar > 0 ? borcTuruDagilimi.maxTurTutar : currentBorc;
  const currentTeminatLimit = parseTL(teminatLimitiInput);
  const currentTeminatGerekli = currentBorc > currentTeminatLimit;
  const currentAsanKisim = Math.max(0, currentBorc - currentTeminatLimit);
  const currentGerekenTeminat = currentTeminatGerekli ? currentAsanKisim / 2 : 0;
  const currentYetki = getYetkiBilgisi(zorDurumEsasBorc, genelgeModu, ilYetkiGrubu);
  const isAfter202624Deadline = genelgeModu === '2026-24' && Boolean(pesinatTarihi) && pesinatTarihi > '2027-02-01';

  // Bilanço likidite
  const bDv = parseTL(bilancoDv);
  const bStok = parseTL(bilancoStok);
  const bKy = parseTL(bilancoKy);
  const hasBilancoData = bilancoDv.trim() !== '' || bilancoStok.trim() !== '' || bilancoKy.trim() !== '';
  const bilancoOrani = bKy > 0 ? (bDv - bStok) / bKy : 0;

  // İşletme likidite
  const iKasa = parseTL(isletmeKasa);
  const iBanka = parseTL(isletmeBanka);
  const iAlacak = parseTL(isletmeAlacak);
  const iBorc = parseTL(isletmeBorclar);
  const hasIsletmeData = isletmeKasa.trim() !== '' || isletmeBanka.trim() !== '' || isletmeAlacak.trim() !== '' || isletmeBorclar.trim() !== '';
  const isletmeOrani = iBorc > 0 ? (iKasa + iBanka + iAlacak) / iBorc : 0;

  const isLikiditeCalculated = likiditeTab === 'bilanco' ? (hasBilancoData && bKy > 0) : (hasIsletmeData && iBorc > 0);
  const currentLikiditeRasyosu = likiditeTab === 'bilanco' ? bilancoOrani : isletmeOrani;


  return (
    <div
      className="min-h-screen flex flex-col antialiased selection:bg-teal-500 selection:text-white text-slate-900 dark:text-slate-100"
      style={{
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header & Tools Navbar */}
      <Header
        onOpenDrawer={openDrawer}
        onOpenMuvafakatname={() => setMuvafakatnameOpen(true)}
        theme={theme}
        onSelectTheme={(t) => setTheme(t)}
        guideMode={guideMode}
        onSelectGuideMode={handleSelectGuideMode}
        isSiteOpen={isSiteOpen}
        onOpenSiteStatusModal={() => handleOpenAdminSection('status')}
        onOpenAnalytics={() => handleOpenAdminSection('analytics')}
        onOpenMessageModal={(tab = 'send') => {
          setMessageModalTab(tab);
          setMessageModalOpen(true);
        }}
        isAdmin={canSeeAdminOnly}
      />

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-8 w-full flex-1 space-y-8">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 flex items-center gap-3 animate-in slide-in-from-bottom duration-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span className="text-xs font-semibold">{toastMessage}</span>
          </div>
        )}

        {/* SGK Dönem Borç Dökümü Açılır / Kapanır Panel */}
        <div id="donem-borc-dokumu-section">
          <DonemBorcDokumu
            onTransferToTecil={handleTransferFromDokum}
            onPeriodsChange={setDokumDonemleri}
            onSicillerChange={setDokumSicilleri}
            guideMode={guideMode}
            onSelectGuideMode={handleSelectGuideMode}
            isOpen={dokumOpen}
            onToggleOpen={setDokumOpen}
          />
        </div>

        {/* Resmî SGK Taksit Formları Açılır / Kapanır Panel (Ek-1 & Ek-1/b) */}
        <TaksitFormuModal
          isInline={true}
          isOpen={taksitFormuOpen}
          onClose={() => setTaksitFormuOpen(!taksitFormuOpen)}
          borc={currentBorc}
          taksitSayisi={taksitSayisi}
          onTaksitSayisiChange={handleTaksitSayisiChange}
          onBorcChange={handleBorcChangeFromModal}
          onPesinatChange={handlePesinatChangeFromModal}
          pesinatTutari={parseTL(pesinatInput)}
          pesinatTarihi={pesinatTarihi}
          pesinatModeProp={pesinatMode}
          onPesinatModeChange={setPesinatMode}
          likiditeOrani={likiditeTab === 'bilanco' ? bilancoOrani : isletmeOrani}
          likiditeTab={likiditeTab}
          bilancoData={{ dv: bDv, stok: bStok, ky: bKy }}
          isletmeData={{ kasa: iKasa, banka: iBanka, alacak: iAlacak, borclar: iBorc }}
          initialBorclu={borcluInfo}
          faizOrani={parseFaizOrani(faizOraniInput)}
          genelgeModu={genelgeModu}
          guideMode={guideMode}
          onSelectGuideMode={handleSelectGuideMode}
        />

        {/* Calculation Input Card */}
        <section
          ref={hesapSectionRef}
          id="hesaplama-input-section"
          className="relative rounded-3xl border shadow-xl p-6 sm:p-8 space-y-6 group"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-primary)',
          }}
        >
          <div className="flex items-center justify-between pb-4 border-b flex-wrap gap-3 cursor-default" style={{ borderColor: 'var(--border-primary)' }}>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-teal-600/10 text-teal-600 dark:text-teal-400 group-hover:bg-teal-600 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100">
                  Borç ve Tecil Parametreleri
                </h2>
                <p className="text-[11px] text-slate-500 font-medium">
                  {genelgeModu === '2026-24'
                    ? '2026/24 Genelgesi (%18 Faiz • 03.12.2026 – 01.02.2027) rehberliği aktif'
                    : 'Genel 2024/12 & 2026/15 Genelge usulü aktif'}
                </p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <div className="inline-flex p-1 rounded-2xl border bg-slate-100 dark:bg-slate-800/80" style={{ borderColor: 'var(--border-primary)' }}>
                <button
                  type="button"
                  onClick={() => handleGenelgeModuChange('2026-24')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    genelgeModu === '2026-24'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  2026/24 Genelgesi (%18)
                </button>
                <button
                  type="button"
                  onClick={() => handleGenelgeModuChange('standart')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    genelgeModu === 'standart'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Standart Usul
                </button>
              </div>

              <button
                type="button"
                onClick={() => openDrawer('bilgiTab', '📖 Bilgi Portalı & 2026/24 (%18) Genelge')}
                className="px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>2026/24 Genelge Metni</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isDemoAnimating) {
                    stopDemoAnimation(true);
                  } else {
                    startDemoAnimation();
                  }
                }}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDemoAnimating
                    ? 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 animate-pulse'
                    : 'border-teal-600/35 bg-teal-600/10 hover:bg-teal-600/20 text-teal-800 dark:text-teal-300'
                }`}
                title={
                  isDemoAnimating
                    ? 'Canlı animasyonu durdur'
                    : 'Kutuların üzerinde hareketli imleçle örnek girişi izleyin (bitince otomatik temizlenir)'
                }
              >
                {isDemoAnimating ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>Animasyonu Durdur</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Animasyonlu Örnek İzle</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <SectionAssistantBanner
            sectionId="hesaplama"
            guideMode={guideMode}
            onSelectGuideMode={handleSelectGuideMode}
            classicBadge="TECİL ASİSTANI"
            classicText={
              currentBorc <= 0
                ? 'Borç tutarını doğrudan yazabilir veya yukarıdaki Dönem Borç Dökümü panelinden tek tıkla aktarabilirsiniz. 2026/24 Genelgesi (%18 faiz) kapsamında 48 aya kadar raporsuz tecil hesaplanır.'
                : genelgeModu === '2026-24' && taksitSayisi <= 48
                ? `${formatTL(currentBorc)} TL borç için ${taksitSayisi} ay (48 ay ve altı) seçili — Çok Zor Durum Raporu (Ek-1/a) gerekmez, sadece Ek-1 yeterlidir. Giriş kutularının hemen altındaki "Hesapla ve Planı Güncelle" butonuna tıklayın.`
                : `${taksitSayisi} ay vade için likidite oranının ≤ 0,50 olması ve Ek-1/a veya Ek-1/b düzenlenmesi gerekir; alttaki Likidite Hesaplayıcıyı kullanabilirsiniz.`
            }
            gpsText={
              currentBorc <= 0
                ? '1. Adım: Parlayan "Borç Tutarı (Prim Aslı)" kutusuna tutar girin veya yukarıdaki Döküm Panelinden aktarın.'
                : !hesapSonucu
                ? '2. Adım: Parlayan "Hesapla ve Planı Güncelle" butonuna tıklayarak ödeme planını oluşturun.'
                : 'Ödeme planı oluşturuldu — alt bölümden alternatif vade kıyaslayın veya Ek-1 / Muvafakatname açın.'
            }
            gpsBadge={currentBorc <= 0 ? 'Borç Girin' : !hesapSonucu ? 'Hesapla' : 'Plan Hazır ✓'}
            gpsCompleted={Boolean(hesapSonucu)}
            stripTitle="3 Karede Tecil Planı Hesaplama"
            stripFrames={[
              {
                badge: '1. KARE',
                title: 'Borç & Vade Belirle',
                desc: 'Borç tutarını girin; 2026/24’te 48 ay raporsuz, likidite ≤ 0,50 ise 72 ay seçebilirsiniz.',
              },
              {
                badge: '2. KARE',
                title: 'Peşinat & Teminat Kontrol',
                desc: 'Peşinat tarihi son 01.02.2027 olmalı; 10M TL altında teminat gerekmez.',
              },
              {
                badge: '3. KARE',
                title: 'Hesapla & Form Üret',
                desc: 'Ödeme planını çıkarıp Ek-1 Başvuru Formunu hazır verilerle açın.',
              },
            ]}
            voiceText="Borç ve Tecil Parametreleri bölümündesiniz. Borç tutarını ve taksit sayısını girerek 2026 taksim 24 genelgesi yüzde on sekiz faiz oranına göre aylık taksit planını hesaplayabilirsiniz."
            sgkMap={{
              portalTitle: '2026/24 Genelgesi Önemli Kurallar & Yetki Haritası',
              menuPath: ['Vade: ≤ 48 Ay (Raporsuz - Tek Ek-1)', 'Vade: 49–72 Ay (Likidite ≤ 0,50 + Ek-1/a veya Ek-1/b)', 'Teminat Sınırı: 10.000.000 TL (Üstünün %50’si)'],
              targetItem: 'Son Başvuru ve İlk Peşinat: 01.02.2027',
              checkTitle: 'Yetki & Avantaj:',
              checkLines: [
                'Yıllık Tecil Faizi: %18 (03.12.2026 sonrası tüm taksitlerde)',
                'İlk taksit ödenince araç yakalama şerhleri kalkar',
                'SGM/İl Yetkisi (İst/Ank/İzm 18M, Büyükşehir 15M, Diğer 13M TL)',
              ],
            }}
            smartDropbox={{
              title: 'Döküm PDF / Metninden Otomatik Doldur',
              desc: 'Elle tek tek yazmak yerine Dönem Borç Dökümünü yükleyin; toplam borç ve firma bilgileri buraya insin.',
              buttonLabel: 'Dönem Dökümünü Aç',
              onAction: () => {
                setDokumOpen(true);
                document.getElementById('donem-borc-dokumu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              },
            }}
            yesNoNode={
              <div className="p-3.5 rounded-2xl border border-indigo-500/40 bg-indigo-500/5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-black text-indigo-700 dark:text-indigo-300">
                  <span>Hızlı Hesaplama Rehberi ({hesapYesNoStep} / 3)</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((dot) => (
                      <button
                        key={dot}
                        type="button"
                        onClick={() => setHesapYesNoStep(dot as 1 | 2 | 3)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          hesapYesNoStep === dot ? 'bg-indigo-600 w-8' : 'bg-indigo-300/60 dark:bg-slate-700 w-5'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {hesapYesNoStep === 1 && (
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      1. Elinizde borcu çekeceğimiz SGK Dönem Borç Dökümü / PDF var mı?
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDokumOpen(true);
                          document.getElementById('donem-borc-dokumu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Evet, Dökümü Aç
                      </button>
                      <button
                        type="button"
                        onClick={() => setHesapYesNoStep(2)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold cursor-pointer"
                      >
                        Hayır, Tutarı Elle Gireceğim ➔
                      </button>
                    </div>
                  </div>
                )}
                {hesapYesNoStep === 2 && (
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      2. Raporsuz en fazla 48 ay mı, yoksa 49–72 ay uzun vade mi seçmek istersiniz?
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setHesapYesNoStep(1)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        ◀ Geri
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (taksitSayisi > 48) handleTaksitSayisiChange(48);
                          setHesapYesNoStep(3);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        ≤ 48 Ay (Raporsuz - Tek Ek-1)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (taksitSayisi <= 48) handleTaksitSayisiChange(60);
                          setLikiditeOpen(true);
                          setHesapYesNoStep(3);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        49–72 Ay (Likidite ≤ 0,50)
                      </button>
                    </div>
                  </div>
                )}
                {hesapYesNoStep === 3 && (
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      3. Şimdi ödeme planını hesaplayıp resmi başvuru formunu açalım mı?
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setHesapYesNoStep(2)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        ◀ Geri
                      </button>
                      <button
                        type="button"
                        onClick={() => runCalculation()}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                      >
                        Planı Hesapla ✓
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaksitFormuOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Ek-1 Formunu Aç
                      </button>
                    </div>
                  </div>
                )}
              </div>
            }
          />

          {isDemoAnimating && demoStepInfo && (
            <div className="p-3.5 rounded-2xl border border-indigo-500/50 bg-indigo-600/10 dark:bg-indigo-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="flex items-start gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping mt-1.5 shrink-0" />
                <div className="text-xs text-slate-800 dark:text-slate-100">
                  <div className="font-extrabold text-indigo-700 dark:text-indigo-300">
                    Canlı Animasyon • Adım {demoStepInfo.step}/{demoStepInfo.total}: {demoStepInfo.title}
                  </div>
                  <div className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-0.5">
                    {demoStepInfo.detail}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => stopDemoAnimation(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer shrink-0 inline-flex items-center gap-1"
              >
                <Square className="w-3 h-3" />
                <span>Durdur</span>
              </button>
            </div>
          )}

          {/* Form Grid */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCalculation();
            }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Borç Tutarı */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                  <span className="inline-flex items-center">
                    <span>Borç Tutarı (Prim Aslı) *</span>
                    <AssistantTooltipPin
                      guideMode={guideMode}
                      title="Borç Tutarı (Prim Aslı + GZ)"
                      body="Tecile konu toplam borç tutarını nokta koymadan veya yukarıdaki Dönem Borç Dökümünden aktararak girebilirsiniz. 10.000.000 TL altında teminat aranmaz."
                    />
                  </span>
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Nokta kullanmadan yazın</span>
                </label>
                <div className="relative" data-demo-target="borc">
                  <input
                    type="text"
                    value={borcInput}
                    onChange={(e) => handleBorcChange(e.target.value)}
                    onBlur={handleBorcBlur}
                    className={`form-control-custom pr-9 font-bold ${
                      guideMode === 'gps_pulse' && currentBorc <= 0 && !isDemoAnimating
                        ? 'ring-4 ring-amber-400 animate-pulse'
                        : ''
                    }`}
                    placeholder="0,00"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">₺</span>
                </div>
              </div>

              {/* Taksit Sayısı */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center">
                    <span>Taksit Sayısı (Ay) *</span>
                    <AssistantTooltipPin
                      guideMode={guideMode}
                      title="Taksit Süresi Sınırları"
                      body="2026/24 Genelgesi kapsamında 48 aya kadar Çok Zor Durum Raporu (Ek-1/a) olmadan tecil verilebilir. 49–72 ay için likidite ≤ 0,50 ve Ek-1/a veya Ek-1/b gerekir."
                    />
                  </label>
                  <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                    1 - 72 Ay Doğrudan Giriş
                  </span>
                </div>
                <div className="relative" data-demo-target="taksit">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={taksitInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^\d]/g, '');
                      setTaksitInput(val);
                      const num = parseInt(val, 10);
                      if (!isNaN(num) && num >= 1 && num <= 72) {
                        handleTaksitSayisiChange(num);
                      }
                    }}
                    onBlur={() => {
                      const num = parseInt(taksitInput.replace(/[^\d]/g, ''), 10);
                      if (isNaN(num) || num < 1) {
                        handleTaksitSayisiChange(1);
                        setTaksitInput('1');
                      } else if (num > 72) {
                        handleTaksitSayisiChange(72);
                        setTaksitInput('72');
                      } else {
                        handleTaksitSayisiChange(num);
                        setTaksitInput(num.toString());
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const num = parseInt(taksitInput.replace(/[^\d]/g, ''), 10);
                        if (!isNaN(num) && num >= 1 && num <= 72) {
                          handleTaksitSayisiChange(num);
                        }
                      }
                    }}
                    className="form-control-custom font-black text-slate-900 dark:text-slate-100 pr-9 text-base w-full"
                    placeholder="36"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">Ay</span>
                </div>

                {/* Hızlı Vade Seçimi - Tek Satır (Asla 2 satıra taşmaz) */}
                <div className="flex items-center justify-between gap-1 pt-0.5 flex-nowrap text-[10px]">
                  <span className="text-slate-400 font-bold shrink-0">Hızlı:</span>
                  {[12, 24, 36, 48, 60, 72].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleTaksitSayisiChange(m)}
                      className={`px-1.5 py-0.5 rounded font-extrabold text-[10px] transition-all cursor-pointer shrink-0 ${
                        taksitSayisi === m
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'bg-slate-500/10 hover:bg-slate-500/20 text-slate-700 dark:text-slate-300'
                      }`}
                      title={
                        genelgeModu === '2026-24' && m === 48
                          ? '2026/24 Genelgesi raporsuz azami 48 ay vadeyi seç'
                          : genelgeModu === '2026-24' && m > 48
                          ? `${m} ay (Likidite ≤ 0,50 ve Ek-1/a veya Ek-1/b gerektirir)`
                          : `${m} ay vadeyi doğrudan seç`
                      }
                    >
                      {m} Ay
                    </button>
                  ))}
                </div>
              </div>

              {/* Yasal Teminat Muafiyet Limiti */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center">
                  <span>Yasal Teminat Muafiyet Limiti</span>
                  <AssistantTooltipPin
                    guideMode={guideMode}
                    title="Teminat Muafiyeti (10 Milyon TL)"
                    body="Toplam borç 10.000.000 TL altında kaldığında teminat istenmez. Aşarsa aşan kısmın %50'si oranında banka teminat mektubu veya Ek-9 haciz muvafakatnamesi gerekir."
                  />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={teminatLimitiInput}
                    onChange={(e) => setTeminatLimitiInput(e.target.value)}
                    className="form-control-custom pr-9 font-mono"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">₺</span>
                </div>
              </div>

              {/* Peşinat Tarihi */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center">
                    <span>Başlangıç / Peşinat Tarihi</span>
                    <AssistantTooltipPin
                      guideMode={guideMode}
                      title="Son Başvuru ve Peşinat Tarihi"
                      body="2026/24 Genelgesi (%18 faiz) için başvurunun ve ilk taksit (peşinat) ödemesinin en geç 01.02.2027 tarihine kadar yapılması şarttır."
                    />
                  </label>
                  {genelgeModu === '2026-24' && (
                    <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300">
                      Son: 01.02.2027
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  data-demo-target="tarih"
                  value={pesinatTarihi}
                  onChange={(e) => handlePesinatTarihiChange(e.target.value)}
                  className={`form-control-custom font-bold ${
                    isAfter202624Deadline ? 'border-rose-500 ring-1 ring-rose-500/40' : ''
                  }`}
                />
                {isAfter202624Deadline && (
                  <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center justify-between gap-2 pt-0.5">
                    <span>⚠️ 01.02.2027 geçilirse %18 faiz uygulanmaz!</span>
                    <button
                      type="button"
                      onClick={() => handlePesinatTarihiChange('2027-02-01')}
                      className="underline shrink-0 cursor-pointer"
                    >
                      01.02.2027 Yap
                    </button>
                  </div>
                )}
              </div>

              {/* Yıllık Faiz Oranı */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center">
                    <span>Yıllık Tecil Faizi Oranı (%)</span>
                    <AssistantTooltipPin
                      guideMode={guideMode}
                      title="Yıllık Tecil Faizi (%18)"
                      body="2026/24 Genelgesi kapsamında yıllık %18 uygulanır. 03.12.2026 öncesinde başlamış mevcut tecillerin kalan taksitlerine de otomatik %18 yansır."
                    />
                  </label>
                  {genelgeModu === '2026-24' && (
                    parseFaizOrani(faizOraniInput) !== 18 ? (
                      <button
                        type="button"
                        onClick={() => handleFaizOraniChange('18')}
                        className="text-[10px] font-bold text-amber-600 dark:text-amber-400 underline cursor-pointer"
                      >
                        %18&apos;e Sıfırla
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400">
                        2026/24: %18
                      </span>
                    )
                  )}
                </div>
                <div className="relative" data-demo-target="faiz">
                  <input
                    type="text"
                    value={faizOraniInput}
                    onChange={(e) => handleFaizOraniChange(e.target.value)}
                    className="form-control-custom pr-9 font-bold text-teal-600"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">%</span>
                </div>
              </div>

              {/* İlk Taksit / Peşinat */}
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between flex-wrap gap-1.5">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <span>İlk Taksit / Peşinat *</span>
                    <AssistantTooltipPin
                      guideMode={guideMode}
                      align="right"
                      title="İlk Taksit (1/N) ve %10 Peşinat"
                      body="6183 m.48 ve 2026/24 uyarınca toplam borcun taksit sayısına bölünmesiyle (1/N) bulunan tutar ilk taksittir; isterseniz isteğe bağlı %10 seçebilirsiniz."
                    />
                  </label>
                  <div className="inline-flex items-center gap-1 bg-slate-500/10 p-0.5 rounded-lg text-[10px]">
                    <button
                      type="button"
                      onClick={() => handlePesinatModeSelect('taksiteGore')}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        pesinatMode === 'taksiteGore'
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      1/{taksitSayisi} Taksit
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePesinatModeSelect('yuzdeOn')}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        pesinatMode === 'yuzdeOn'
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                      title="İsteğe bağlı olarak borcun %10'u kadar peşinat uygular"
                    >
                      İsteğe Bağlı %10
                    </button>
                  </div>
                </div>
                <div className="relative" data-demo-target="pesinat">
                  <input
                    type="text"
                    value={pesinatInput}
                    onChange={(e) => handlePesinatChange(e.target.value)}
                    onBlur={() => {
                      const num = parseTL(pesinatInput);
                      if (num >= 0) setPesinatInput(formatTL(num));
                    }}
                    className={`form-control-custom pr-9 font-bold text-amber-700 dark:text-amber-400 ${
                      currentBorc > 0 && parseTL(pesinatInput) < Math.round((currentBorc / (taksitSayisi || 1)) * 100) / 100 - 0.05
                        ? 'border-amber-500 ring-1 ring-amber-500/40'
                        : ''
                    }`}
                    placeholder="0,00"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">₺</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 gap-2">
                  <span>
                    {currentBorc > 0 && parseTL(pesinatInput) < Math.round((currentBorc / (taksitSayisi || 1)) * 100) / 100 - 0.05 ? (
                      <span className="text-amber-600 dark:text-amber-400 font-bold">
                        ℹ️ Eşit ilk taksit (1/{taksitSayisi}): {formatTL(Math.round((currentBorc / (taksitSayisi || 1)) * 100) / 100)} ₺
                      </span>
                    ) : genelgeModu === '2026-24' ? (
                      <span>1/{taksitSayisi} eşit ilk taksit otomatik hesaplanır; son ödeme: <strong>01.02.2027</strong>.</span>
                    ) : (
                      <span>Taksit sayısı ({taksitSayisi} ay) girilince 1/{taksitSayisi} ilk taksit otomatik güncellenir.</span>
                    )}
                  </span>
                  <span className="font-bold text-slate-700 dark:text-slate-300 shrink-0">
                    %{parseTL(borcInput) > 0 ? ((parseTL(pesinatInput) / parseTL(borcInput)) * 100).toFixed(1) : '0.0'}
                  </span>
                </div>
              </div>
            </div>

            {/* Calculate Button */}
            <div className="flex justify-end gap-3 -mt-1">
              <button
                type="submit"
                data-site-spotlight="hesapla-btn"
                data-demo-target="hesapla"
                className={`w-full sm:w-auto justify-center px-6 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer ${
                  guideMode === 'gps_pulse' && currentBorc > 0 && !hesapSonucu && !isDemoAnimating
                    ? 'ring-4 ring-amber-400 animate-pulse shadow-lg'
                    : ''
                }`}
              >
                <Calculator className="w-4 h-4" />
                <span>Hesapla ve Planı Güncelle</span>
              </button>
            </div>

            {/* Genelgeye Göre Akıllı Başvuru, Belge ve Süre Yönlendirmesi */}
            {genelgeModu === '2026-24' && taksitSayisi <= 48 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-teal-500/10 border border-teal-500/30 text-slate-900 dark:text-slate-100 space-y-2.5 animate-in fade-in duration-200">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-xl bg-teal-500/20 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-extrabold block text-sm text-teal-900 dark:text-teal-200">
                        2026/24 Genelgesi (%18) — {taksitSayisi} Ay (48 Ay ve Altı) Başvuru Rehberi
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-0.5">
                        48 aya kadar (dâhil) taleplerde <strong>Çok Zor Durum Raporu (Ek-1/a) veya Mali Durum Bildirim Formu (Ek-1/b) istenmez</strong>; yalnızca <strong>Ek-1 Tecil Talep Formu</strong> yeterlidir.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTaksitFormuOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px] cursor-pointer shadow-xs transition-all shrink-0"
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    <span>Ek-1 Talep Formunu Aç</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-teal-500/20">
                    <strong className="text-slate-900 dark:text-slate-100 block">Dönem &amp; Son Gün:</strong>
                    <span className="text-slate-600 dark:text-slate-300">
                      <strong>2026/11 (Kasım) ve öncesi</strong> prim + 01.02.2027'ye kadar kesinleşmiş İPC kapsamdadır (2026/12 ve sonrası hariç). Başvuru &amp; peşinat son günü: <strong>01.02.2027</strong>.
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-teal-500/20">
                    <strong className="text-slate-900 dark:text-slate-100 block">İcra, Haciz &amp; Yakalama:</strong>
                    <span className="text-slate-600 dark:text-slate-300">
                      İlk taksit ödenince icra/haciz/satış durur, <strong>araç yakalama şerhleri kalkar</strong> (mevcut hacizler baki kalır; satış ilanı varsa masraflarla satış iptal edilir).
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-teal-500/20">
                    <strong className="text-slate-900 dark:text-slate-100 block">Yetki &amp; Ödeme Kolaylığı:</strong>
                    <span className="text-slate-600 dark:text-slate-300">
                      Tutara bakılmaksızın SGM/İl komisyonunca sonuçlandırılır (<strong>Merkeze gönderilmez</strong>). Plan sisteme girilince tebliğ beklenmeden bankadan ödenebilir.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {(genelgeModu === '2026-24' ? taksitSayisi > 48 : taksitSayisi > 36) && (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-100 space-y-3 animate-in fade-in duration-200">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <span className="font-extrabold block text-sm text-amber-900 dark:text-amber-200">
                      ⚠️ {taksitSayisi} Ay Tecil İçin Uygulama Kuralları ve Gerekli Belgeler ({genelgeModu === '2026-24' ? '2026/24 Genelgesi' : '2024/12 & 2026/15'})
                    </span>
                    <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                      {genelgeModu === '2026-24' ? (
                        <>
                          2026/24 sayılı Genelge uyarınca, <strong>48 ayı aşan ({taksitSayisi} ay)</strong> tecil taleplerinde <strong>kademeli tecil uygulanamaz</strong> ve çok zor durum tespiti için <strong>Ek-1/a veya Ek-1/b</strong> zorunludur. <em>(Eklerin arka sayfalarındaki eski likidite ve süre bilgileri dikkate alınmaz.)</em>
                        </>
                      ) : (
                        <>
                          SGK 2024/12 ve 2026/15 sayılı Genelgeleri uyarınca, <strong>36 ayı aşan ({taksitSayisi} ay)</strong> tecil taleplerinde <strong>kademeli taksitlendirme yapılamaz</strong>; yalnızca eşit taksitler halinde ödeme planı düzenlenebilir.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Kullanılacak Resmî Belgeler ve Koşullar */}
                <div className="pt-2 border-t border-amber-500/20 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {/* 1. Zor Durum Belgesi: Ek 1-a veya Ek 1-b */}
                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-amber-500/20 space-y-1.5 shadow-xs">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                      <FileCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>1. Zor Durum Tespit Belgesi:</span>
                    </div>
                    {zorDurumEsasBorc > 900000 ? (
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-normal">
                        {hasCokluBorcTuru && borcTuruDagilimi ? (
                          <>
                            En yüksek borç türü (<strong>{borcTuruDagilimi.maxTurAdi}: {formatTL(zorDurumEsasBorc)} ₺</strong>) 900.000 TL üzerinde olduğundan, 4/1-a işverenlerde <strong>SMMM veya YMM onaylı Çok Zor Durum Raporu (Ek-1/a)</strong> alınması zorunludur <em>(4/1-b'de Mali Durum Bildirim Formu kullanılır)</em>.
                          </>
                        ) : (
                          <>
                            Toplam borç <strong>{formatTL(zorDurumEsasBorc)} ₺</strong> (900.000 TL üzeri) olduğundan, 4/1-a işverenlerde <strong>SMMM veya YMM onaylı Çok Zor Durum Raporu (Ek-1/a)</strong> alınması zorunludur <em>(4/1-b'de Mali Durum Bildirim Formu kullanılır)</em>.
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-normal">
                        {hasCokluBorcTuru && borcTuruDagilimi ? (
                          <>
                            Toplam borç <strong>{formatTL(currentBorc)} ₺</strong> olsa da borç türü bazında en yüksek tutar (<strong>{borcTuruDagilimi.maxTurAdi}: {formatTL(zorDurumEsasBorc)} ₺</strong>) 900.000 TL ve altında kaldığından borçlunun bizzat dolduracağı <strong>Mali Durum Bildirim Formu (Ek-1/b — Beyan)</strong> yeterlidir.
                          </>
                        ) : (
                          <>
                            Toplam borç <strong>{formatTL(zorDurumEsasBorc)} ₺</strong> (900.000 TL ve altı) olduğundan, borçlunun bizzat dolduracağı <strong>Mali Durum Bildirim Formu (Ek-1/b — Beyan)</strong> yeterlidir.
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. Rasyo / Likidite Oranı Şartı */}
                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-amber-500/20 space-y-1.5 shadow-xs">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                      <Scale className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span>2. Rasyo / Likidite Oranı Şartı:</span>
                    </div>
                    <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-normal">
                      {genelgeModu === '2026-24' ? (
                        <>
                          48 ayı aşan ({taksitSayisi} ay) tecil verilebilmesi için Ek-1/a veya Ek-1/b'de likidite oranının mutlaka <strong>0,50 ve altında</strong> olması şarttır. <em>(0,50 üzeri ise raporsuz da azami 48 eşit taksit verilebilir.)</em>
                        </>
                      ) : (
                        <>
                          36 ayı aşan ({taksitSayisi} ay) tecil verilebilmesi için Ek-1/a / Ek-1/b formunda tespit edilecek likidite oranının mutlaka <strong>0,50 ve altında</strong> olması şarttır. <em>(0,51 - 1,00 arası ise azami 36 ay verilebilir).</em>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 3. Teminat Belgesi */}
                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-amber-500/20 space-y-1.5 shadow-xs">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>3. Teminat Belgesi (10 Milyon TL Sınırı):</span>
                    </div>
                    <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-normal">
                      {currentTeminatGerekli ? (
                        <>Borç 10 Milyon TL'yi aştığından aşan tutarın %50'si (<strong>{formatTL(currentGerekenTeminat)} ₺</strong>) için <strong>Banka Teminat Mektubu veya Ek-9 Haciz Muvafakatnamesi</strong> aranır.</>
                      ) : (
                        <>Borç 10.000.000 TL altında kaldığından <strong>teminat aranmaz</strong>.</>
                      )}
                    </div>
                  </div>

                  {/* 4. Resmî Talep Formu */}
                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-amber-500/20 flex flex-col justify-between gap-2 shadow-xs">
                    <div>
                      <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                        <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                        <span>4. Resmî Başvuru Formu:</span>
                      </div>
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-normal">
                        Borçlunun imzalı <strong>SGK Tecil ve Taksitlendirme Talep Formu</strong> (Ek-1) en geç <strong>01.02.2027</strong>'ye kadar verilmelidir.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTaksitFormuOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-[11px] cursor-pointer shadow-xs transition-all self-start"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      <span>Resmî Formu Aç ve Düzenle</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Accordion 1: Teminat Değerlendirmesi & Yetki Makamı */}
            <div className="border rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-primary)' }}>
              <button
                type="button"
                onClick={() => setTeminatOpen(!teminatOpen)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-500/5 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 font-bold text-xs">
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="text-slate-800 dark:text-slate-100">
                    Teminat Durumu &amp; Yetki Makamı İncelemesi ({genelgeModu === '2026-24' ? '2026/24 Limitleri' : 'Standart'})
                  </span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${teminatOpen ? 'rotate-180' : ''}`} />
              </button>

              {teminatOpen && (
                <div className="p-4 border-t space-y-3 text-xs bg-slate-500/5" style={{ borderColor: 'var(--border-primary)' }}>
                  {genelgeModu === '2026-24' && (
                    <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="font-bold text-slate-700 dark:text-slate-200 text-[11px]">
                          İl Statüsü Seçimi (2026/24 Md. 6 SGM Yetki Sınırı):
                        </span>
                        {borcluInfo.ilMudurlugu && (
                          <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400">
                            Dökümden algılanan il: {borcluInfo.ilMudurlugu}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          { id: 'istAnkIzm' as const, label: 'İstanbul, Ankara, İzmir', limit: '18.000.000 TL' },
                          { id: 'buyuksehir' as const, label: 'Diğer Büyükşehirler', limit: '15.000.000 TL' },
                          { id: 'diger' as const, label: 'Büyükşehir Olmayan İller', limit: '13.000.000 TL' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setIlYetkiGrubu(opt.id)}
                            className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              ilYetkiGrubu === opt.id
                                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="font-bold text-[11px]">{opt.label}</div>
                            <div className={`text-[10px] ${ilYetkiGrubu === opt.id ? 'text-teal-100' : 'text-slate-500'}`}>
                              SGM Yetkisi: {opt.limit}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                      <span className="font-bold text-slate-500 text-[11px] block">Teminat Durumu:</span>
                      {currentTeminatGerekli ? (
                        <div className="text-amber-600 dark:text-amber-400 font-bold">
                          ⚠️ Teminat Gereklidir (Aşan Kısmın %50'si)
                          <div className="font-mono text-sm mt-1 text-slate-900 dark:text-slate-100">
                            Gereken Teminat: {formatTL(currentGerekenTeminat)} ₺
                          </div>
                        </div>
                      ) : (
                        <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                          ✓ 10.000.000 TL altında kaldığından teminat aranmaz.
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                      <span className="font-bold text-slate-500 text-[11px] block">Tecile Yetkili Makam:</span>
                      <div className="font-bold text-teal-700 dark:text-teal-400 text-sm">
                        {currentYetki.makam}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{currentYetki.aciklama}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 2: Likidite Oranı Hesaplama */}
            <div className="border rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-primary)' }}>
              <button
                type="button"
                onClick={() => setLikiditeOpen(!likiditeOpen)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-500/5 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 font-bold text-xs">
                  <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <span className="text-slate-800 dark:text-slate-100">Çok Zor Durum &amp; Likidite Rasyosu Hesaplayıcı (Bilanço / İşletme)</span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${likiditeOpen ? 'rotate-180' : ''}`} />
              </button>

              {likiditeOpen && (
                <div className="p-4 border-t space-y-4 text-xs bg-slate-500/5" style={{ borderColor: 'var(--border-primary)' }}>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLikiditeTab('bilanco')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                        likiditeTab === 'bilanco' ? 'bg-indigo-600 text-white' : 'bg-slate-500/10'
                      }`}
                    >
                      Bilanço Esası (Dönen Varlıklar - Stoklar / Kısa Vadeli Kaynaklar)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLikiditeTab('isletme')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                        likiditeTab === 'isletme' ? 'bg-indigo-600 text-white' : 'bg-slate-500/10'
                      }`}
                    >
                      İşletme Hesabı (Kasa + Banka + Alacaklar / Borçlar)
                    </button>
                  </div>

                  {likiditeTab === 'bilanco' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Dönen Varlıklar (TL):</label>
                        <input
                          type="text"
                          value={bilancoDv}
                          placeholder="0,00"
                          onChange={(e) => setBilancoDv(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Stoklar (TL):</label>
                        <input
                          type="text"
                          value={bilancoStok}
                          placeholder="0,00"
                          onChange={(e) => setBilancoStok(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Kısa Vadeli Yabancı Kaynaklar (TL):</label>
                        <input
                          type="text"
                          value={bilancoKy}
                          placeholder="0,00"
                          onChange={(e) => setBilancoKy(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Kasa (TL):</label>
                        <input
                          type="text"
                          value={isletmeKasa}
                          placeholder="0,00"
                          onChange={(e) => setIsletmeKasa(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Banka (TL):</label>
                        <input
                          type="text"
                          value={isletmeBanka}
                          placeholder="0,00"
                          onChange={(e) => setIsletmeBanka(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Kısa Vadeli Alacaklar (TL):</label>
                        <input
                          type="text"
                          value={isletmeAlacak}
                          placeholder="0,00"
                          onChange={(e) => setIsletmeAlacak(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1">Kısa Vadeli Borçlar (TL):</label>
                        <input
                          type="text"
                          value={isletmeBorclar}
                          placeholder="0,00"
                          onChange={(e) => setIsletmeBorclar(e.target.value)}
                          className="form-control-custom font-mono"
                        />
                      </div>
                    </div>
                  )}

                  <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-500">Hesaplanan Likidite Oranı:</span>
                      <div className="font-black text-lg font-mono text-indigo-600 dark:text-indigo-400">
                        {isLikiditeCalculated ? currentLikiditeRasyosu.toFixed(2) : '-'}
                      </div>
                    </div>
                    <div className="text-right text-[11px]">
                      {!isLikiditeCalculated ? (
                        <span className="px-2.5 py-1 rounded-full bg-slate-500/10 text-slate-500 dark:text-slate-400 font-bold">
                          ℹ️ Rasyo için lütfen yukarıdaki tutarları giriniz
                        </span>
                      ) : currentLikiditeRasyosu <= 0.5 ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 font-bold">
                          ✓ Çok Zor Durum: Azami 72 Aya Kadar Eşit Taksit Edilebilir
                        </span>
                      ) : genelgeModu === '2026-24' ? (
                        <span className="px-2.5 py-1 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 font-bold">
                          ℹ️ 2026/24 Genelgesi: Likidite &gt; 0,50 ➔ Azami 48 Eşit Taksit (Reddedilmez)
                        </span>
                      ) : currentLikiditeRasyosu <= 1.0 ? (
                        <span className="px-2.5 py-1 rounded-full bg-teal-500/10 text-teal-600 font-bold">
                          ✓ Çok Zor Durum: Azami 36 Aya Kadar Tecil Edilebilir
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 font-bold">
                          ✕ Likidite &gt; 1,00 Olduğundan Tecil Talebi Reddedilir
                        </span>
                      )}
                    </div>
                  </div>

                  {/* İstenen Zor Durum Formu (900.000 TL Kuralı) */}
                  <div className="p-3 rounded-xl border bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div>
                      <span className="font-bold text-slate-700 dark:text-slate-200 block text-xs">
                        {genelgeModu === '2026-24'
                          ? '48 Ayı Aşan Taleplerde Zor Durum Belgesi (2026/24 Genelgesi):'
                          : 'Zor Durum Tespit Belgesi (2024/12 & 2026/15 Genelgeleri):'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {genelgeModu === '2026-24' && taksitSayisi <= 48
                          ? '48 ay ve altı taleplerde belge sunulmadan tecil yapılabilir.'
                          : zorDurumEsasBorc > 900000
                          ? hasCokluBorcTuru && borcTuruDagilimi
                            ? `${borcTuruDagilimi.maxTurAdi} borç türü 900.000 TL'yi aştığından (${formatTL(zorDurumEsasBorc)} ₺)`
                            : `Borç tutarı 900.000 TL'yi aştığından (${formatTL(zorDurumEsasBorc)} ₺)`
                          : hasCokluBorcTuru && borcTuruDagilimi
                          ? `Toplam ${formatTL(currentBorc)} ₺ olsa da en yüksek borç türü (${borcTuruDagilimi.maxTurAdi}: ${formatTL(zorDurumEsasBorc)} ₺) 900.000 TL altında`
                          : `Borç tutarı 900.000 TL ve altında olduğundan (${formatTL(zorDurumEsasBorc)} ₺)`}
                      </span>
                    </div>
                    <div>
                      {genelgeModu === '2026-24' && taksitSayisi <= 48 ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-extrabold text-[11px] border border-teal-500/30">
                          ✓ 48 Ay Altı: Sadece Ek-1 Yeterli (Rapor Gerekmez)
                        </span>
                      ) : zorDurumEsasBorc > 900000 ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-extrabold text-[11px] border border-amber-500/30">
                          📄 Ek 1-a: SMMM / YMM Onaylı Çok Zor Durum Raporu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-extrabold text-[11px] border border-teal-500/30">
                          📝 Ek 1-b: Borçlu Beyanına Dayalı Mali Durum Bildirim Formu
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 3: 03/12/2026 Öncesi Devam Eden Teciller (+12 Taksit & Otomatik %18) */}
            <div className="border rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-primary)' }}>
              <button
                type="button"
                onClick={() => setDevamEdenOpen(!devamEdenOpen)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-500/5 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 font-bold text-xs">
                  <div className="p-2.5 rounded-xl bg-teal-600/10 text-teal-600 dark:text-teal-400 group-hover:bg-teal-600 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
                    <Clock className="w-4 h-4" />
                  </div>
                  <span className="text-slate-800 dark:text-slate-100">
                    03/12/2026 Öncesi Başlatılan Mevcut Teciller (+12 Taksit Uzatma &amp; Otomatik %18 Kontrolü)
                  </span>
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${devamEdenOpen ? 'rotate-180' : ''}`} />
              </button>

              {devamEdenOpen && (
                <div className="p-4 border-t space-y-3 text-xs bg-slate-500/5" style={{ borderColor: 'var(--border-primary)' }}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        1. Kalan Taksitlere +12 Taksit İlavesi (Son Talep: 01.02.2027)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-500 block mb-1">Mevcut Tecil Türü:</label>
                          <select
                            value={mevcutPlanDurumu}
                            onChange={(e) => setMevcutPlanDurumu(e.target.value as 'likidite_050_ustu' | 'raporsuz_36ay' | 'likidite_050_alti')}
                            className="form-control-custom text-xs"
                          >
                            <option value="raporsuz_36ay">Raporsuz (≤ 36 Ay)</option>
                            <option value="likidite_050_ustu">Likidite &gt; 0,50 (≤ 36 Ay)</option>
                            <option value="likidite_050_alti">Likidite ≤ 0,50 (Azami 72 Ay)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-500 block mb-1">Kalan Taksit Sayısı:</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={mevcutKalanTaksitInput}
                            onChange={(e) => setMevcutKalanTaksitInput(e.target.value.replace(/[^\d]/g, ''))}
                            placeholder="Örn: 24"
                            className="form-control-custom font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[11px] text-teal-900 dark:text-teal-200">
                        {mevcutPlanDurumu === 'likidite_050_alti' ? (
                          <span>Likidite ≤ 0,50 olan dosyalar zaten azami 72 ay sınırına tabi olduğundan bu kapsamdaki +12 taksit ilavesi likidite &gt; 0,50 ve raporsuz ≤ 36 ay dosyalar için düzenlenmiştir.</span>
                        ) : (
                          <>
                            <strong>Yeniden çok zor durum tespiti gerekmez.</strong>{' '}
                            {parseInt(mevcutKalanTaksitInput || '0', 10) > 0
                              ? `Mevcut kalan ${parseInt(mevcutKalanTaksitInput, 10)} takside en fazla +12 taksit eklenerek ${parseInt(mevcutKalanTaksitInput, 10) + 12} takside çıkarılabilir.`
                              : 'Kalan taksit sayısına en fazla +12 taksit ilave edilebilir; işlemi yürüten ünitece (yetki tutarına bakılmaksızın) sonuçlandırılır.'}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border bg-white dark:bg-slate-800 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        2. Otomatik %18 Tecil Faizine Geçiş (İkinci Bölüm Md. 2)
                      </div>
                      <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                        <li>
                          Talep tarihinden <strong>03/12/2026</strong> tarihine kadar geçen süre için eski yürürlükteki oranlar uygulanır.
                        </li>
                        <li>
                          <strong>03/12/2026 (dâhil) ve sonrası</strong> dönemler için kalan taksitlere yıllık <strong>%18</strong> tecil faizi uygulanır.
                        </li>
                        <li>
                          <strong>Ek başvuru şartı aranmaz;</strong> devam eden ve henüz karara bağlanmamış tüm tecillere otomatik yansıtılır.
                        </li>
                        <li>
                          Ayrıca 01.02.2027 itibarıyla vadesi geçmiş yeni borçlar (aksamış taksit olmamak ve talep şartıyla) mevcut plana eklenebilir; <strong>2026 Aralık ve sonrası</strong> hariçtir.
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Canlı Animasyonlu Odak Çerçevesi & Hareketli İmleç Katmanı */}
          {isDemoAnimating && demoSpotlightRect && demoStepInfo && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-30 rounded-2xl border-2 border-indigo-500 dark:border-amber-400 bg-indigo-500/8 dark:bg-amber-400/10 shadow-[0_0_26px_rgba(99,102,241,0.45)] transition-all duration-1000 ease-out"
                style={{
                  top: `${demoSpotlightRect.top}px`,
                  left: `${demoSpotlightRect.left}px`,
                  width: `${demoSpotlightRect.width}px`,
                  height: `${demoSpotlightRect.height}px`,
                }}
              />

              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-40 transition-all duration-1000 ease-out"
                style={{
                  top: `${demoSpotlightRect.top + demoSpotlightRect.height - 14}px`,
                  left: `${Math.max(12, demoSpotlightRect.left + demoSpotlightRect.width - 28)}px`,
                }}
              >
                <div className="relative flex items-center">
                  <span className="absolute -inset-2.5 rounded-full bg-indigo-500/35 dark:bg-amber-400/35 animate-demo-ripple" />
                  <MousePointer2
                    className={`w-6 h-6 text-indigo-600 dark:text-amber-300 fill-white dark:fill-slate-900 drop-shadow-lg ${
                      demoClickPulse ? 'animate-demo-tap' : ''
                    }`}
                  />
                </div>
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-40 w-64 sm:w-72 p-3 rounded-2xl border border-indigo-500/50 bg-slate-900 text-white shadow-2xl transition-all duration-1000 ease-out"
                style={{
                  top:
                    demoTargetKey === 'hesapla'
                      ? `${Math.max(8, demoSpotlightRect.top - 96)}px`
                      : `${demoSpotlightRect.top + demoSpotlightRect.height + 10}px`,
                  left: `${Math.max(
                    12,
                    Math.min(
                      demoSpotlightRect.left,
                      (hesapSectionRef.current?.clientWidth || 360) - 296
                    )
                  )}px`,
                }}
              >
                <div className="text-[11px] font-extrabold text-amber-300 flex items-center justify-between gap-2">
                  <span>{demoStepInfo.title}</span>
                  <span className="font-mono text-indigo-200">
                    {demoStepInfo.step}/{demoStepInfo.total}
                  </span>
                </div>
                <div className="text-[11px] text-slate-200 leading-snug mt-1">
                  {demoStepInfo.detail}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Results Overview Grid */}
        {hesapSonucu && (
          <section id="sonuc-ozeti-section" className="space-y-6">
            <SectionAssistantBanner
              sectionId="sonuc"
              guideMode={guideMode}
              onSelectGuideMode={handleSelectGuideMode}
              classicBadge="ÖDEME PLANI ASİSTANI"
              classicText="Üstteki kutularda ana para, peşinat ve faizi görebilirsiniz. Alttaki 'Alternatif Vade Karşılaştırması' kartlarından başka aya tek tıkla geçebilir veya tablodan Kanuni (6183 m.48) ile Eşit taksit görünümünü değiştirebilirsiniz."
              classicActionLabel="Ek-1 Formuna Aktar"
              onClassicAction={() => {
                setTaksitFormuOpen(true);
                document.getElementById('taksit-formu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              gpsText="Ödeme planınız hazır — alternatif vadeleri kıyaslayın ya da Ek-1 Başvuru Formu / Ek-9 Muvafakatnameyi açın."
              gpsBadge={`${hesapSonucu.taksitSayisi} Ay • %${hesapSonucu.faizOrani}`}
              gpsCompleted={true}
              stripTitle="3 Karede Sonuç ve Resmi Çıktılar"
              stripFrames={[
                {
                  badge: '1. KARE',
                  title: 'Vadeleri Kıyasla',
                  desc: 'Alternatif vade kartlarından aylık ödeme farkını tek tıkla görün.',
                },
                {
                  badge: '2. KARE',
                  title: 'Kanuni / Eşit Plan',
                  desc: '6183 m.48 kanuni azalan faizli veya eşit taksit modunu inceleyin.',
                },
                {
                  badge: '3. KARE',
                  title: 'Ek-1 & Ek-9 Yazdır',
                  desc: 'Hesaplanan bu tutarla resmi başvuru formunu hemen bastırın.',
                },
              ]}
              voiceText="Ödeme planı sonuçları oluşturuldu. Alternatif vade sürelerini karşılaştırabilir, taksit tablosunu inceleyebilir ve resmi Ek-1 başvuru formuna geçebilirsiniz."
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* Toplam Borç */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
              >
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">Toplam Borç (Asıl)</span>
                <span className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                  {formatTL(hesapSonucu.anaPara)} ₺
                </span>
              </div>

              {/* Peşinat */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
              >
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 block">İlk Taksit (Peşinat)</span>
                <span className="text-sm sm:text-base font-black text-amber-700 dark:text-amber-400">
                  {formatTL(hesapSonucu.pesinat)} ₺
                </span>
              </div>

              {/* Kalan Borç */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
              >
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">Tecile Konu Borç</span>
                <span className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                  {formatTL(hesapSonucu.kalanBorc)} ₺
                </span>
              </div>

              {/* Taksit Sayısı */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
              >
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">Vade Süresi</span>
                <span className="text-sm sm:text-base font-black text-teal-700 dark:text-teal-400">
                  {hesapSonucu.taksitSayisi} Ay
                </span>
              </div>

              {/* Toplam Tecil Faizi */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
              >
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 block">Toplam Tecil Faizi</span>
                <span className="text-sm sm:text-base font-black text-amber-700 dark:text-amber-400">
                  {formatTL(hesapSonucu.toplamFaiz)} ₺
                </span>
              </div>

              {/* Aylık Taksit Tutarı */}
              <div
                className="p-4 rounded-2xl border shadow-sm space-y-1 bg-teal-500/10 border-teal-500/30"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-teal-800 dark:text-teal-300 block">
                    {planTipi === 'kanuni' ? 'Taksit Aralığı (6183 m.48)' : 'Aylık Sabit Taksit'}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-600 text-white font-bold">
                    {planTipi === 'kanuni' ? 'Yasal' : 'Eşit'}
                  </span>
                </div>
                {planTipi === 'kanuni' ? (
                  <div>
                    <div className="text-xs sm:text-sm font-black text-teal-900 dark:text-teal-200">
                      {formatTL(hesapSonucu.ilkTaksitTutari)} ₺ → {formatTL(hesapSonucu.sonTaksitTutari)} ₺
                    </div>
                    <div className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">
                      Ort: {formatTL(hesapSonucu.aylikSabitTaksit)} ₺ / ay
                    </div>
                  </div>
                ) : (
                  <span className="text-sm sm:text-base font-black text-teal-900 dark:text-teal-200">
                    {formatTL(hesapSonucu.aylikSabitTaksit)} ₺
                  </span>
                )}
              </div>
            </div>

            {/* Alternatif Vade Karşılaştırması */}
            <VadeKarsilastirma
              anaBorc={hesapSonucu.anaPara}
              pesinatTarihi={pesinatTarihi}
              faizOrani={hesapSonucu.faizOrani}
              genelgeModu={genelgeModu}
              onSelectVade={handleSelectAlternativeVade}
            />

            {/* Taksit Tablosu */}
            <TaksitTablosu
              taksitler={hesapSonucu.taksitler}
              toplamBorc={hesapSonucu.anaPara}
              kalanBorc={hesapSonucu.kalanBorc}
              pesinat={hesapSonucu.pesinat}
              toplamFaiz={hesapSonucu.toplamFaiz}
              toplamOdeme={hesapSonucu.toplamOdeme}
              taksitSayisi={hesapSonucu.taksitSayisi}
              faizOrani={hesapSonucu.faizOrani}
              planTipi={planTipi}
              onPlanTipiChange={handlePlanTipiChange}
              pesinatDahilMi={pesinatDahilMi}
              onPesinatDahilMiChange={handlePesinatDahilMiChange}
              ilkTaksitTutari={hesapSonucu.ilkTaksitTutari}
              sonTaksitTutari={hesapSonucu.sonTaksitTutari}
              aylikSabitTaksit={hesapSonucu.aylikSabitTaksit}
            />
          </section>
        )}

        {/* EN ALT BÖLÜM: Mevcut Tecil, Cari Ay ve Yeniden Tecil Uygunluk Analizi (Yalnızca Yönetici Girişinde Görünür; Ziyaretçilerde Hiç Gösterilmez) */}
        {canSeeAdminOnly && (
          <TecilUygunlukAnalizi
            dokumDonemleri={dokumDonemleri}
            dokumSicilleri={dokumSicilleri}
            guideMode={guideMode}
            onSelectGuideMode={handleSelectGuideMode}
            useGlobalOverlays={true}
          />
        )}
      </main>

      {/* Kurumsal Alt Bilgi, Yasal Sorumluluk Reddi ve Gizli Yönetici Tetikleyicisi */}
      <footer className="mt-auto py-5 border-t text-xs text-slate-500 no-print" style={{ borderColor: 'var(--border-primary)' }}>
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4 text-[11px] leading-relaxed">
          <p className="animate-legal-blink text-slate-500 dark:text-slate-400 text-left max-w-4xl">
            <strong className="text-slate-700 dark:text-slate-300 font-bold">Yasal Sorumluluk Reddi:</strong>{' '}
            Bu programın kullanımı tamamen kullanıcının kendi sorumluluğundadır. Program sağlayıcıları; doğruluk, eksiksizlik, güncellik veya belirli bir amaca uygunluk konusunda hiçbir garanti vermemektedir. Kullanıcı, yürürlükteki mevzuata uymakla ve programın kullanımından doğabilecek tüm sorumluluğu kabul etmekle yükümlüdür. Program üzerinden sunulan içerikler hukuki, mali veya profesyonel danışmanlık niteliği taşımaz.
          </p>
          <div className="flex items-center gap-2.5 text-slate-400 shrink-0 self-end md:self-center">
            {/* Yönetici Oturumu Açıkken Görünen Kontroller (YALNIZCA YETKİLİ GİRİŞİ YAPILDIKTAN SONRA GÖRÜNÜR) */}
            {canSeeAdminOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMessageModalTab('inbox');
                    setMessageModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-500/25 transition-all cursor-pointer shadow-xs"
                  title="Yalnızca Yetkili Yönetici Görür: Ziyaretçilerden Gelen Gizli Mesajlar"
                >
                  <Inbox className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Gelen Mesajlar</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenAdminSection('analytics')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-[11px] font-bold border border-teal-500/25 transition-all cursor-pointer shadow-xs"
                  title="Yalnızca Yetkili Yönetici Görür: Canlı Ziyaretçi Sayacı ve Google Analytics"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Ziyaretçi Sayacı</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenAdminSection('status')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                    isSiteOpen
                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-500 border-rose-500/20 hover:bg-rose-500/20'
                  }`}
                  title="Yönetici Paneli (Canlı / Bakım Ayarı)"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isSiteOpen ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`} />
                  <span>{isSiteOpen ? 'Site: Canlı' : 'Site: Kapalı'}</span>
                </button>

                {/* Oturumu Kapat / Gizle Butonu */}
                <button
                  type="button"
                  onClick={() => {
                    setAdminUnlockedSession(false);
                    setIsGoogleAdmin(false);
                    try {
                      sessionStorage.removeItem('sgk_admin_unlocked');
                      sessionStorage.removeItem('sgk_admin_pin');
                    } catch {}
                    void signOutAdminGoogle();
                    showToast('Yönetici oturumu kapatıldı. Kontroller gizlendi.');
                  }}
                  className="px-2 py-0.5 rounded-full bg-slate-500/10 hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 text-[10px] font-medium transition-all cursor-pointer"
                  title="Yönetici oturumunu kapat ve kontrolleri gizle"
                >
                  Çıkış
                </button>
              </>
            )}

            {/* Telif Yazısı: Çift tıklandığında yalnızca yöneticinin bildiği gizli doğrulama penceresini açar */}
            <span
              onDoubleClick={() => handleOpenAdminSection('status')}
              className="font-mono cursor-default select-none text-slate-400 dark:text-slate-500"
              title="T.C. Sosyal Güvenlik Kurumu"
            >
              © {new Date().getFullYear()}
            </span>
          </div>
        </div>
      </footer>

      {/* Tools Drawer */}
      <ToolsDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeSection={drawerTab}
        drawerTitle={drawerTitle}
        onOpenMuvafakatname={() => setMuvafakatnameOpen(true)}
        guideMode={guideMode}
        onSelectGuideMode={handleSelectGuideMode}
      />

      {/* Resmî Muvafakatname ve Belge Düzenleyici Modalı */}
      <MuvafakatnameModal
        isOpen={muvafakatnameOpen}
        onClose={() => setMuvafakatnameOpen(false)}
        initialBorrower={borcluInfo}
        guideMode={guideMode}
        onSelectGuideMode={handleSelectGuideMode}
      />

      {/* Tüm Site Yardım Asistanı (Yüzen Asistan + Odaklı Işıklı Tur) */}
      <GlobalSiteAssistant
        guideMode={guideMode}
        onSelectGuideMode={handleSelectGuideMode}
        hasBorc={currentBorc > 0}
        hasResult={Boolean(hesapSonucu)}
        taksitSayisi={taksitSayisi}
        dokumOpen={dokumOpen}
        onOpenDokum={() => {
          setDokumOpen(true);
          document.getElementById('donem-borc-dokumu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        taksitFormuOpen={taksitFormuOpen}
        onOpenTaksitFormu={() => {
          setTaksitFormuOpen(true);
          document.getElementById('taksit-formu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        muvafakatnameOpen={muvafakatnameOpen}
        onOpenMuvafakatname={() => setMuvafakatnameOpen(true)}
        drawerOpen={drawerOpen}
        drawerTab={drawerTab}
        adminUnlocked={canSeeAdminOnly}
        onScrollToHesaplama={() => {
          setMuvafakatnameOpen(false);
          setDrawerOpen(false);
          document.getElementById('hesaplama-input-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        onRunCalculation={() => runCalculation()}
      />

      {/* Site Canlı Durumu (Açık / Kapalı) Ayar Modalı */}
      <SiteStatusModal
        isOpen={siteStatusModalOpen}
        onClose={() => setSiteStatusModalOpen(false)}
        isSiteOpen={isSiteOpen}
        onToggleSiteStatus={handleToggleSiteStatus}
        onPreviewMaintenance={() => setPreviewVisitorView(true)}
        onOpenAnalytics={() => setAnalyticsModalOpen(true)}
        onOpenChangePin={() => setAdminAuthModalOpen(true)}
      />

      {/* Ziyaretçi Sayacı ve Google Analytics Modalı */}
      <AnalyticsModal
        isOpen={analyticsModalOpen}
        onClose={() => setAnalyticsModalOpen(false)}
      />

      {/* Yönetici Doğrulama (PIN / Email) Modalı */}
      <AdminAuthModal
        isOpen={adminAuthModalOpen}
        onClose={() => setAdminAuthModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
      />

      {/* Ziyaretçi Mesaj Gönderme & Yönetici Gelen Kutusu Modalı */}
      <ContactMessageModal
        isOpen={messageModalOpen}
        onClose={() => setMessageModalOpen(false)}
        isAdmin={canSeeAdminOnly}
        initialTab={messageModalTab}
      />
    </div>
  );
}
