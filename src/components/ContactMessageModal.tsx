import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  Inbox,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogIn,
  RefreshCw,
  Trash2,
  MailOpen,
  Mail,
  User as UserIcon,
  Phone,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, isFirebaseAdminUser } from '../firebase';
import { signInAdminWithGoogle } from '../utils/analytics';
import {
  submitVisitorMessage,
  fetchAdminMessages,
  markVisitorMessageStatus,
  deleteVisitorMessage,
  VisitorMessageItem,
} from '../utils/messages';

interface ContactMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
  initialTab?: 'send' | 'inbox';
}

export const ContactMessageModal: React.FC<ContactMessageModalProps> = ({
  isOpen,
  onClose,
  isAdmin = false,
  initialTab = 'send',
}) => {
  const [activeTab, setActiveTab] = useState<'send' | 'inbox'>(initialTab);

  // Ziyaretçi Mesaj Gönderme Formu State
  const [senderName, setSenderName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Yönetici Gelen Kutusu State (YALNIZCA yönetici oturumunda kullanılır)
  const [authUser, setAuthUser] = useState<User | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [messagesList, setMessagesList] = useState<VisitorMessageItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyMsgId, setBusyMsgId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(isAdmin ? initialTab : 'send');
      setSendError(null);
      setAuthError(null);
      setInboxError(null);
      setConfirmDeleteId(null);
    }
  }, [isOpen, isAdmin, initialTab]);

  const isVerifiedGoogleAdmin = isFirebaseAdminUser(authUser);

  const loadInbox = async () => {
    if (!isAdmin || !isVerifiedGoogleAdmin) return;
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const items = await fetchAdminMessages();
      setMessagesList(items);
    } catch (err) {
      console.error('Gelen mesajlar yüklenemedi:', err);
      setInboxError('Mesajlar yüklenirken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAdmin && activeTab === 'inbox' && isVerifiedGoogleAdmin) {
      void loadInbox();
    }
  }, [isOpen, isAdmin, activeTab, isVerifiedGoogleAdmin]);

  if (!isOpen) return null;

  const handleSubmitMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);

    if (senderName.trim().length < 1) {
      setSendError('Lütfen adınızı veya unvanınızı yazın.');
      return;
    }
    if (subject.trim().length < 1) {
      setSendError('Lütfen mesaj konusunu belirtin.');
      return;
    }
    if (message.trim().length < 3) {
      setSendError('Mesajınız en az 3 karakter olmalıdır.');
      return;
    }

    setSending(true);
    try {
      await submitVisitorMessage({
        senderName,
        contactInfo,
        subject,
        message,
      });
      setSendSuccess(true);
      setSenderName('');
      setContactInfo('');
      setSubject('');
      setMessage('');
    } catch (err) {
      console.error('Mesaj gönderme hatası:', err);
      setSendError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Mesaj gönderilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await signInAdminWithGoogle();
      if (!res.ok) {
        setAuthError(res.error || 'Google doğrulaması tamamlanamadı.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleStatus = async (item: VisitorMessageItem) => {
    setBusyMsgId(item.id);
    const nextStatus = item.status === 'unread' ? 'read' : 'unread';
    try {
      await markVisitorMessageStatus(item.id, nextStatus);
      setMessagesList((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: nextStatus } : m))
      );
    } catch (err) {
      console.error('Durum güncellenemedi:', err);
      setInboxError('Mesaj durumu güncellenemedi.');
    } finally {
      setBusyMsgId(null);
    }
  };

  const handleDelete = async (msgId: string) => {
    setBusyMsgId(msgId);
    try {
      await deleteVisitorMessage(msgId);
      setMessagesList((prev) => prev.filter((m) => m.id !== msgId));
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('Mesaj silinemedi:', err);
      setInboxError('Mesaj silinemedi.');
    } finally {
      setBusyMsgId(null);
    }
  };

  const formatDateTR = (iso: string) => {
    if (!iso) return 'Az önce';
    try {
      return new Date(iso).toLocaleString('tr-TR', {
        timeZone: 'Europe/Istanbul',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const unreadCount = messagesList.filter((m) => m.status === 'unread').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-primary)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Başlık */}
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-primary)' }}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              {activeTab === 'inbox' && isAdmin ? <Inbox className="w-5 h-5" /> : <Send className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-800 dark:text-slate-100">
                {activeTab === 'inbox' && isAdmin ? 'Gelen Mesajlar (Yalnızca Yönetici)' : 'Yöneticiye Mesaj Gönder'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {activeTab === 'inbox' && isAdmin
                  ? 'Ziyaretçilerden gelen gizli mesajlar yalnızca size görünür'
                  : 'Görüş, öneri veya sorunuzu gizli olarak doğrudan iletin'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-500/10 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Yalnızca Yönetici Girişi Açıkken Sekme Geçişi */}
        {isAdmin && (
          <div className="flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('send')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'send'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Mesaj Gönder</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inbox')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'inbox'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>Gelen Mesajlar</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* SEKME 1: MESAJ GÖNDERME FORMU (TÜM ZİYARETÇİLER) */}
        {(activeTab === 'send' || !isAdmin) && (
          <>
            {sendSuccess ? (
              <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-sm text-emerald-800 dark:text-emerald-200">
                  Mesajınız Güvenle İletildi
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                  Mesajınız şifreli olarak kaydedildi; yalnızca site yöneticisi tarafından görüntülenebilir.
                </p>
                <div className="flex gap-2 justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setSendSuccess(false)}
                    className="px-4 py-2 rounded-xl border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    Yeni Mesaj Yaz
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                  >
                    Tamam
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitMessage} className="space-y-3.5">
                <div className="p-3 rounded-2xl bg-teal-500/10 border border-teal-500/25 flex items-start gap-2.5 text-[11px] leading-relaxed text-teal-900 dark:text-teal-100">
                  <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <p>
                    Bu alandan yazdığınız mesajlar <strong>kesinlikle gizlidir</strong>; diğer ziyaretçiler tarafından görülmez, yalnızca site yöneticisi okuyabilir.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Adınız / Unvanınız *
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Örn: Ahmet Yılmaz / ABC Ltd."
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      İletişim (E-posta / Telefon — İsteğe Bağlı)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="Örn: 05xx xxx xx xx veya e-posta"
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Konu *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Örn: Taksitlendirme hesaplaması hakkında soru / öneri"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Mesajınız *
                    </label>
                    <span className="text-[10px] font-mono text-slate-400">
                      {message.length} / 2000
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Mesajınızı buraya yazın..."
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y min-h-[110px]"
                  />
                </div>

                {sendError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{sendError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-primary)' }}>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-md flex items-center gap-1.5"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{sending ? 'Gönderiliyor...' : 'Mesajı Gönder'}</span>
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {/* SEKME 2: YALNIZCA YÖNETİCİ GELEN KUTUSU */}
        {isAdmin && activeTab === 'inbox' && (
          <div className="space-y-3">
            {!isVerifiedGoogleAdmin ? (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">
                    Mesajları Okumak İçin Google Doğrulaması Gerekir
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                    Gelen mesajlar yalnızca yetkili hesabınız (<strong>benbilmem812@gmail.com</strong>) doğrulandığında bulut veritabanından çekilir.
                  </p>
                </div>
                {authError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs">
                    {authError}
                  </div>
                )}
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleSignIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-md"
                >
                  {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>{authLoading ? 'Doğrulanıyor...' : 'Google ile Doğrula ve Mesajları Aç'}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span>Toplam {messagesList.length} mesaj</span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold border border-rose-500/25">
                        {unreadCount} okunmamış
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={loadingInbox}
                    onClick={() => void loadInbox()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
                    <span>Yenile</span>
                  </button>
                </div>

                {inboxError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{inboxError}</span>
                  </div>
                )}

                {loadingInbox && messagesList.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
                    <span>Mesajlar yükleniyor...</span>
                  </div>
                ) : messagesList.length === 0 ? (
                  <div className="py-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 space-y-1">
                    <Inbox className="w-7 h-7 mx-auto text-slate-400" />
                    <div className="font-bold text-slate-600 dark:text-slate-300">Henüz gelen mesaj yok</div>
                    <div>Ziyaretçiler &ldquo;Mesaj Gönder&rdquo; alanını kullandığında burada listelenir.</div>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
                    {messagesList.map((item) => {
                      const isUnread = item.status === 'unread';
                      const isBusy = busyMsgId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                            isUnread
                              ? 'bg-teal-500/10 border-teal-500/35'
                              : 'bg-slate-500/5 border-slate-300/60 dark:border-slate-700/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100">
                                  {item.subject}
                                </span>
                                {isUnread && (
                                  <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-rose-600 text-white font-black">
                                    Yeni
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <UserIcon className="w-3 h-3" />
                                  {item.senderName}
                                </span>
                                {item.contactInfo && (
                                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
                                    <Phone className="w-3 h-3" />
                                    {item.contactInfo}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-[10.5px]">
                                  <Clock className="w-3 h-3" />
                                  {formatDateTR(item.createdAtIso)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleStatus(item)}
                                className="p-1.5 rounded-lg hover:bg-slate-500/15 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
                                title={isUnread ? 'Okundu olarak işaretle' : 'Okunmadı yap'}
                              >
                                {isUnread ? <MailOpen className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
                              </button>
                              {confirmDeleteId === item.id ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDelete(item.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold cursor-pointer disabled:opacity-40"
                                >
                                  Sil
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer disabled:opacity-40"
                                  title="Mesajı sil"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                            {item.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
