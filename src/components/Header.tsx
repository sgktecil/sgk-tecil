import React, { useState, useEffect, useRef } from 'react';
import {
  Wrench,
  Scale,
  Building2,
  Send,
  BookOpen,
  Sun,
  Moon,
  Sparkles,
  Palette,
  FileSignature,
  BarChart3,
  Compass,
  ChevronDown,
  Check,
  MessageSquarePlus,
  Inbox,
} from 'lucide-react';
import { GuideDemoMode, GUIDE_MODE_OPTIONS } from './TecilUygunlukAnalizi';

interface HeaderProps {
  onOpenDrawer: (sectionId: 'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab', title: string) => void;
  onOpenTaksitFormu?: () => void;
  onOpenMuvafakatname?: () => void;
  theme: 'light' | 'dark' | 'amoled';
  onSelectTheme: (theme: 'light' | 'dark' | 'amoled') => void;
  guideMode?: GuideDemoMode;
  onSelectGuideMode?: (mode: GuideDemoMode) => void;
  isSiteOpen?: boolean;
  onOpenSiteStatusModal?: () => void;
  onOpenAnalytics?: () => void;
  onOpenMessageModal?: (tab?: 'send' | 'inbox') => void;
  isAdmin?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenDrawer,
  onOpenMuvafakatname,
  theme = 'light',
  onSelectTheme,
  guideMode = 'gps_pulse',
  onSelectGuideMode,
  onOpenAnalytics,
  onOpenMessageModal,
  isAdmin = false,
}) => {
  const [currentDateTime, setCurrentDateTime] = useState('');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [themeMenuExpanded, setThemeMenuExpanded] = useState(false);
  const [guideMenuExpanded, setGuideMenuExpanded] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const dateStr = now.toLocaleDateString('tr-TR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const timeStr = now.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setCurrentDateTime(`${dateStr} | ${timeStr}`);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      {/* Floating Toolbar (Top-Right): Mesaj Gönder & Araçlar Simgesi */}
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2 no-print">
        {onOpenMessageModal && (
          <button
            type="button"
            onClick={() => {
              setToolsOpen(false);
              onOpenMessageModal('send');
            }}
            className="flex items-center gap-1.5 h-9 px-3 rounded-full shadow-lg border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-primary)',
              color: 'var(--text-primary)',
            }}
            aria-label="Yöneticiye Mesaj Gönder"
            title="Görüş, öneri veya sorunuzu gizlice iletin"
          >
            <MessageSquarePlus className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="sm:hidden">Mesaj</span>
            <span className="hidden sm:inline">Mesaj Gönder</span>
          </button>
        )}

        <div className="relative" ref={toolsRef}>
          <button
            type="button"
            onClick={() => setToolsOpen(!toolsOpen)}
            className="flex items-center justify-center w-9 h-9 rounded-full shadow-lg border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-primary)',
              color: 'var(--text-primary)',
            }}
            aria-label="Araçlar & Görünüm Menüsü"
            title="Araçlar & Görünüm (Aydınlık / Karanlık Tema)"
          >
            <Wrench className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
          </button>

          {toolsOpen && (
            <div
              className="absolute right-0 mt-2 w-72 rounded-2xl shadow-2xl border p-2 text-xs z-50 animate-in fade-in zoom-in-95 duration-150"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-primary)',
                color: 'var(--text-primary)',
              }}
            >
              {/* Araçlar Başlığı */}
              <div className="px-3 pt-1.5 pb-1 text-[10px] uppercase tracking-wider font-extrabold text-slate-400">
                Resmî Yardımcı Araçlar
              </div>

              {/* 1. Maaş Haczi Hesaplama */}
              <button
                type="button"
                onClick={() => {
                  onOpenDrawer('maasTab', '⚖️ Maaş Haczi Hesaplama');
                  setToolsOpen(false);
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500">
                  <Scale className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">Maaş Haczi</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">1/10 ve 1/3 yasal kesinti</div>
                </div>
              </button>

              {/* 2. Banka Rehberi */}
              <button
                type="button"
                onClick={() => {
                  onOpenDrawer('bankaTab', '🏦 Banka Rehberi & DETSİS/KEP');
                  setToolsOpen(false);
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">Banka Rehberi</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">VKN, DETSİS, KEP bilgileri</div>
                </div>
              </button>

              {/* 3. Tebligat Süre Hesaplama */}
              <button
                type="button"
                onClick={() => {
                  onOpenDrawer('tebligatTab', '📨 Tebligat Süre Hesaplama');
                  setToolsOpen(false);
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">Tebligat Süre</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">6183/48 ve 7201/7-a geri sayım</div>
                </div>
              </button>

              {/* 4. Resmî Muvafakatname ve Belge Düzenleyici */}
              <button
                type="button"
                onClick={() => {
                  onOpenMuvafakatname?.();
                  setToolsOpen(false);
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                  <FileSignature className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <span>Muvafakatname Düzenleyici</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-teal-600 text-white font-extrabold">
                      A4
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                    SGK Ek-9 &amp; Resmî Teminat Belgeleri
                  </div>
                </div>
              </button>

              {/* 5. Bilgi Portalı & 2026/24 Genelge */}
              <button
                type="button"
                onClick={() => {
                  onOpenDrawer('bilgiTab', '📖 Bilgi Portalı & 2026/24 (%18) Genelge');
                  setToolsOpen(false);
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">Bilgi Portalı</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">2026/24 (%18), 2024/12 &amp; 2026/15</div>
                </div>
              </button>

              {/* 6. Yöneticiye Mesaj Gönder (Gizli İletişim) */}
              {onOpenMessageModal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenMessageModal('send');
                    setToolsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
                >
                  <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500">
                    <MessageSquarePlus className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <span>Mesaj Gönder</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 font-extrabold border border-teal-500/20">
                        Özel
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                      Sadece yöneticiye ulaşan gizli mesaj
                    </div>
                  </div>
                </button>
              )}

              {/* Aydınlık / Karanlık / AMOLED Tema & Yardım Asistanı Bölümü (Araçlardan çizgiyle ayrılmış açılır-kapanır alt kısım) */}
              <div className="mt-1.5 pt-2 px-1 pb-1 border-t space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                <button
                  type="button"
                  onClick={() => setThemeMenuExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-1.5 py-1.5 rounded-lg hover:bg-slate-500/10 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Görünüm &amp; Tema</span>
                  </span>
                  <span className="flex items-center gap-1 text-[10px] font-extrabold text-teal-600 dark:text-teal-400">
                    <span>
                      {theme === 'light' ? 'Aydınlık' : theme === 'dark' ? 'Karanlık' : 'AMOLED'}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${themeMenuExpanded ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>

                {themeMenuExpanded && (
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => onSelectTheme('light')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white dark:bg-slate-700 text-amber-600 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                      title="Aydınlık tema"
                    >
                      <Sun className="w-3 h-3 text-amber-500" />
                      <span>Aydınlık</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectTheme('dark')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                      title="Karanlık tema"
                    >
                      <Moon className="w-3 h-3 text-indigo-400" />
                      <span>Karanlık</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectTheme('amoled')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        theme === 'amoled'
                          ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                      title="AMOLED saf siyah tema"
                    >
                      <Sparkles className="w-3 h-3 text-purple-400" />
                      <span>AMOLED</span>
                    </button>
                  </div>
                )}

                {/* Yardım Asistanı Seçimi */}
                {onSelectGuideMode && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setGuideMenuExpanded((prev) => !prev)}
                      className="w-full flex items-center justify-between px-1.5 py-1 rounded-lg hover:bg-slate-500/10 transition-colors cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        <span>Yardım Asistanı</span>
                      </span>
                      <span className="flex items-center gap-1 text-[10px] font-extrabold text-teal-600 dark:text-teal-400">
                        <span>
                          {GUIDE_MODE_OPTIONS.find((o) => o.id === guideMode)?.shortLabel || 'GPS + Parlama'}
                        </span>
                        <ChevronDown
                          className={`w-3 h-3 transition-transform ${guideMenuExpanded ? 'rotate-180' : ''}`}
                        />
                      </span>
                    </button>

                    {guideMenuExpanded && (
                      <div className="max-h-52 overflow-y-auto space-y-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 p-1.5 border border-slate-200 dark:border-slate-700">
                        {GUIDE_MODE_OPTIONS.map((opt) => {
                          const isSelected = guideMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onSelectGuideMode(opt.id);
                                setGuideMenuExpanded(false);
                              }}
                              className={`w-full text-left px-2 py-1.5 rounded-lg transition-all cursor-pointer flex items-start justify-between gap-2 ${
                                isSelected
                                  ? 'bg-teal-600 text-white shadow-xs'
                                  : 'hover:bg-white dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-extrabold leading-tight">{opt.title}</div>
                                <div
                                  className={`text-[9.5px] leading-snug ${
                                    isSelected ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {opt.desc}
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 6. Ziyaretçi İstatistikleri & Gelen Mesajlar (Yalnızca Yönetici Oturumu Açıkken Görünür) */}
              {isAdmin && (onOpenAnalytics || onOpenMessageModal) && (
                <div className="pt-1 mt-1 border-t space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                  {onOpenMessageModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenMessageModal('inbox');
                        setToolsOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-teal-500/10 transition-colors text-left cursor-pointer group"
                    >
                      <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                        <Inbox className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <span>Gelen Mesajlar</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-teal-600 text-white font-extrabold">
                            Yönetici
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium">Ziyaretçilerden gelen özel mesajlar</div>
                      </div>
                    </button>
                  )}

                  {onOpenAnalytics && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenAnalytics();
                        setToolsOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-indigo-500/10 transition-colors text-left cursor-pointer group"
                    >
                      <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <span>Ziyaretçi Sayacı</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-indigo-600 text-white font-extrabold">
                            Yönetici
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium">Girişler ve analitik veriler</div>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Header Banner */}
      <header
        className="border-b transition-colors duration-200 shadow-sm pt-8 pb-6 px-4 sm:px-6"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-primary)',
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 px-3 py-1.5 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-200 dark:border-slate-700/60 shrink-0">
              <img
                src="./sgk-logo.svg"
                alt="SGK Logosu"
                className="h-8 w-auto max-w-[110px] object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50 flex items-center gap-2 flex-wrap">
                <span>SGK 6183/48 Tecil ve Taksitlendirme</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold border border-teal-500/20">
                  2026/24 Genelge (%18)
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                Kamu alacaklarının 48. madde kapsamında eşit taksit, faiz, teminat ve yetki hesaplaması
              </p>
            </div>
          </div>

          {/* Sağ Alan: Saat & Tarih */}
          <div className="flex items-center gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono bg-slate-500/5 px-3.5 py-2 rounded-xl border border-slate-500/10">
              {currentDateTime}
            </div>
          </div>
        </div>
      </header>
    </>
  );
};
