import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isFirebaseAdminUser, OperationType } from '../firebase';

export interface VisitorMessageItem {
  id: string;
  senderName: string;
  contactInfo: string;
  subject: string;
  message: string;
  status: 'unread' | 'read';
  visitorId: string;
  host: string;
  createdAtIso: string;
}

export interface SubmitVisitorMessagePayload {
  senderName: string;
  contactInfo?: string;
  subject: string;
  message: string;
}

const VISITOR_ID_KEY = 'sgk_visitor_id';

function generateSafeId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    }
  } catch {
    // ignore
  }
  const rand = Math.random().toString(36).slice(2, 12);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeId('v');
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateSafeId('v');
  }
}

function getCurrentHost(): string {
  try {
    const h = window.location.hostname || 'unknown';
    return h.slice(0, 120) || 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function submitVisitorMessage(payload: SubmitVisitorMessagePayload): Promise<void> {
  const senderName = payload.senderName.trim().slice(0, 80);
  const contactInfo = (payload.contactInfo || '').trim().slice(0, 120);
  const subject = payload.subject.trim().slice(0, 120);
  const message = payload.message.trim().slice(0, 2000);

  if (senderName.length < 1) {
    throw new Error('Lütfen adınızı veya unvanınızı yazın.');
  }
  if (subject.length < 1) {
    throw new Error('Lütfen mesaj konusunu yazın.');
  }
  if (message.length < 3) {
    throw new Error('Mesajınız en az 3 karakter olmalıdır.');
  }

  const msgId = generateSafeId('vm');
  const visitorId = getOrCreateVisitorId();
  const host = getCurrentHost();

  try {
    await setDoc(doc(db, 'visitor_messages', msgId), {
      senderName,
      contactInfo,
      subject,
      message,
      status: 'unread',
      visitorId,
      host,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `visitor_messages/${msgId}`);
  }
}

export async function fetchAdminMessages(): Promise<VisitorMessageItem[]> {
  await auth.authStateReady();
  if (!isFirebaseAdminUser(auth.currentUser)) {
    return [];
  }

  try {
    const q = query(collection(db, 'visitor_messages'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      let createdAtIso = '';
      if (data.createdAt && typeof data.createdAt.toDate === 'function') {
        createdAtIso = data.createdAt.toDate().toISOString();
      }
      return {
        id: d.id,
        senderName: typeof data.senderName === 'string' ? data.senderName : 'İsimsiz',
        contactInfo: typeof data.contactInfo === 'string' ? data.contactInfo : '',
        subject: typeof data.subject === 'string' ? data.subject : '(Konu yok)',
        message: typeof data.message === 'string' ? data.message : '',
        status: data.status === 'read' ? 'read' : 'unread',
        visitorId: typeof data.visitorId === 'string' ? data.visitorId : '',
        host: typeof data.host === 'string' ? data.host : '',
        createdAtIso,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'visitor_messages');
  }
}

export async function markVisitorMessageStatus(
  msgId: string,
  nextStatus: 'read' | 'unread'
): Promise<void> {
  await auth.authStateReady();
  if (!isFirebaseAdminUser(auth.currentUser)) {
    throw new Error('Bu işlem için yetkili yönetici Google oturumu gerekir.');
  }
  try {
    await updateDoc(doc(db, 'visitor_messages', msgId), {
      status: nextStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `visitor_messages/${msgId}`);
  }
}

export async function deleteVisitorMessage(msgId: string): Promise<void> {
  await auth.authStateReady();
  if (!isFirebaseAdminUser(auth.currentUser)) {
    throw new Error('Bu işlem için yetkili yönetici Google oturumu gerekir.');
  }
  try {
    await deleteDoc(doc(db, 'visitor_messages', msgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `visitor_messages/${msgId}`);
  }
}
