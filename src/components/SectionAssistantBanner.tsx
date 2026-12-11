import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageCircle,
  X,
  HelpCircle,
  Play,
  Pause,
  ArrowRight,
  Film,
  Navigation,
  Map as MapIcon,
  Volume2,
  VolumeX,
  UploadCloud,
  CheckSquare,
  Compass,
  Search,
  Sparkles,
} from 'lucide-react';
import type { GuideDemoMode } from './TecilUygunlukAnalizi';

export interface StripFrameItem {
  badge: string;
  title: string;
  desc: string;
}

export interface SgkMapConfig {
  portalTitle: string;
  menuPath: string[];
  targetItem: string;
  checkTitle: string;
  checkLines: string[];
}

interface SectionAssistantBannerProps {
  sectionId: string;
  guideMode: GuideDemoMode;
  onSelectGuideMode?: (mode: GuideDemoMode) => void;
  classicBadge?: string;
  classicText: string;
  classicActionLabel?: string;
  onClassicAction?: () => void;
  gpsText?: string;
  gpsBadge?: string;
  gpsCompleted?: boolean;
  stripTitle?: string;
  stripFrames?: [StripFrameItem, StripFrameItem, StripFrameItem];
  voiceText?: string;
  sgkMap?: SgkMapConfig;
  smartDropbox?: {
    title: string;
    desc: string;
    buttonLabel: string;
    onAction: () => void;
    statusBadge?: string;
  };
  yesNoNode?: React.ReactNode;
  compact?: boolean;
}

// Paylaşılan Web Speech Türkçe seslendirme yardımcısı
let activeSpeechSection: string | null = null;
const speechListeners = new Set<(section: string | null) => void>();

const notifySpeechListeners = (section: string | null) => {
  activeSpeechSection = section;
  speechListeners.forEach((cb) => cb(section));
};

export const stopGlobalAssistantSpeech = () => {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  notifySpeechListeners(null);
};

export const speakGlobalAssistantText = (sectionId: string, text: string) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'tr-TR';
    utter.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (trVoice) utter.voice = trVoice;
    utter.onstart = () => notifySpeechListeners(sectionId);
    utter.onend = () => notifySpeechListeners(null);
    utter.onerror = () => notifySpeechListeners(null);
    notifySpeechListeners(sectionId);
    window.speechSynthesis.speak(utter);
  } catch {
    notifySpeechListeners(null);
  }
};

export const SectionAssistantBanner: React.FC<SectionAssistantBannerProps> = ({
  sectionId,
  guideMode,
  onSelectGuideMode,
  classicBadge,
  classicText,
  classicActionLabel,
  onClassicAction,
  gpsText,
  gpsBadge,
  gpsCompleted = false,
  stripTitle = '3 Karede Bölüm Özeti',
  stripFrames,
  voiceText,
  sgkMap,
  smartDropbox,
  yesNoNode,
  compact = false,
}) => {
  const [stripIdx, setStripIdx] = useState(0);
  const [stripPlaying, setStripPlaying] = useState(true);
  const [speakingThis, setSpeakingThis] = useState(activeSpeechSection === sectionId);

  useEffect(() => {
    const listener = (active: string | null) => {
      setSpeakingThis(active === sectionId);
    };
    speechListeners.add(listener);
    return () => {
      speechListeners.delete(listener);
    };
  }, [sectionId]);

  useEffect(() => {
    if (guideMode !== 'animated_strip' || !stripPlaying || !stripFrames) return;
    const timer = window.setInterval(() => {
      setStripIdx((prev) => (prev + 1) % stripFrames.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [guideMode, stripPlaying, stripFrames]);

  if (guideMode === 'off' || guideMode === 'floating' || guideMode === 'spotlight' || guideMode === 'tooltip') {
    return null;
  }

  // 1. KLASİK KONUŞMA BALONU
  if (guideMode === 'classic') {
    return (
      <div
        className={`no-print relative rounded-2xl bg-slate-900 dark:bg-teal-800/95 text-white ${
          compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
        } shadow-lg border border-slate-700 dark:border-teal-500/60 flex items-start justify-between gap-3 animate-in fade-in duration-200`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <MessageCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="text-[11px] leading-snug font-medium text-slate-100 space-y-1">
            {classicBadge && (
              <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-amber-400/20 text-amber-200 font-black text-[10px]">
                {classicBadge}
              </span>
            )}
            <span>{classicText}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {classicActionLabel && onClassicAction && (
            <button
              type="button"
              onClick={onClassicAction}
              className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer transition-colors"
            >
              {classicActionLabel}
            </button>
          )}
          {onSelectGuideMode && (
            <button
              type="button"
              onClick={() => onSelectGuideMode('off')}
              className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
              title="Yardım balonunu kapat"
              aria-label="Yardım balonunu kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2. GPS TEK SATIR + BUTON PARLAMASI
  if (guideMode === 'gps_pulse') {
    const resolvedText = gpsText || classicText;
    return (
      <div
        className={`no-print px-3.5 py-2 rounded-xl border flex items-center justify-between flex-wrap gap-2 text-xs font-extrabold ${
          gpsCompleted
            ? 'bg-emerald-600 text-white border-emerald-700'
            : 'bg-slate-900 text-white border-amber-400/60'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Navigation className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
          <span className="text-[11px] sm:text-xs">{resolvedText}</span>
        </div>
        {gpsBadge && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/10 text-amber-200 shrink-0">
            {gpsBadge}
          </span>
        )}
      </div>
    );
  }

  // 3. 3 KARELİ MİNİ ANİMASYON
  if (guideMode === 'animated_strip' && stripFrames) {
    return (
      <div className="no-print p-3 rounded-2xl border border-teal-500/35 bg-teal-500/5 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-black text-teal-800 dark:text-teal-200">
            <Film className="w-3.5 h-3.5 text-teal-600" />
            <span>{stripTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setStripPlaying((p) => !p)}
            className="px-2 py-0.5 rounded-lg border border-teal-500/30 bg-white dark:bg-slate-800 text-[10px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1 cursor-pointer"
          >
            {stripPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{stripPlaying ? 'Duraklat' : 'Oynat'}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {stripFrames.map((frame, idx) => {
            const active = stripIdx === idx;
            return (
              <button
                key={frame.badge}
                type="button"
                onClick={() => {
                  setStripPlaying(false);
                  setStripIdx(idx);
                }}
                className={`p-2 rounded-xl border text-left transition-all duration-300 cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600 shadow-md scale-[1.01]'
                    : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-black mb-0.5">
                  <span
                    className={`px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-teal-500/10 text-teal-700 dark:text-teal-300'
                    }`}
                  >
                    {frame.badge}
                  </span>
                  {idx < 2 && <ArrowRight className="w-3 h-3 opacity-70 hidden sm:inline" />}
                </div>
                <div className="text-[11px] font-black leading-tight">{frame.title}</div>
                <p className={`text-[10px] mt-0.5 leading-snug ${active ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'}`}>
                  {frame.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 4. TÜRKÇE SESLİ ANLATIM
  if (guideMode === 'voice_guide') {
    const spoken = voiceText || classicText;
    return (
      <div className="no-print px-3.5 py-2.5 rounded-2xl border border-teal-500/40 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              speakingThis ? 'bg-teal-500 animate-pulse' : 'bg-slate-800'
            }`}
          >
            <Volume2 className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-black text-teal-300">
              Türkçe Sesli Anlatım {speakingThis ? '• Okunuyor...' : '• Hazır'}
            </div>
            <p className="text-[11px] text-slate-200 line-clamp-2">{spoken}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => speakGlobalAssistantText(sectionId, spoken)}
            className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{speakingThis ? 'Baştan Oku' : 'Sesli Dinle'}</span>
          </button>
          {speakingThis && (
            <button
              type="button"
              onClick={stopGlobalAssistantSpeech}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Sustur</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 5. MİNYATÜR SGK EKRAN HARİTASI
  if (guideMode === 'sgk_map') {
    if (!sgkMap) {
      return (
        <div className="no-print px-3.5 py-2.5 rounded-2xl border border-slate-700 bg-slate-900 text-white text-[11px] flex items-center gap-2">
          <MapIcon className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{classicText}</span>
        </div>
      );
    }
    return (
      <div className="no-print p-3 rounded-2xl border border-slate-700 bg-slate-900 text-white space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black text-amber-300">
          <MapIcon className="w-4 h-4 shrink-0" />
          <span>{sgkMap.portalTitle}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-[11px]">
          <div className="sm:col-span-5 p-2.5 rounded-xl bg-slate-800 border border-slate-700 space-y-1 font-mono text-[10px]">
            {sgkMap.menuPath.map((step, i) => (
              <div key={step} className="text-slate-400" style={{ paddingLeft: `${i * 8}px` }}>
                ▸ {step}
              </div>
            ))}
            <div className="ml-4 px-2 py-1 rounded bg-rose-600/30 border border-rose-400 text-white font-bold flex items-center justify-between">
              <span>➔ {sgkMap.targetItem}</span>
              <span className="text-amber-300 text-[9px]">BURASI</span>
            </div>
          </div>
          <div className="sm:col-span-7 p-2.5 rounded-xl bg-slate-950/60 border border-slate-700 space-y-1">
            <div className="text-[10px] font-bold text-teal-300">{sgkMap.checkTitle}</div>
            {sgkMap.checkLines.map((line) => (
              <div key={line} className="text-[10px] font-mono text-slate-200 px-2 py-0.5 rounded bg-white/5">
                • {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 6. TEK AKILLI EVRAK KUTUSU (Bölüm İçi Hızlı Aktarım / Dosya Yükleme)
  if (guideMode === 'smart_dropbox') {
    if (smartDropbox) {
      return (
        <div className="no-print p-3 rounded-2xl border-2 border-dashed border-teal-500/50 bg-teal-500/5 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                <span>{smartDropbox.title}</span>
                {smartDropbox.statusBadge && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 font-bold">
                    {smartDropbox.statusBadge}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">{smartDropbox.desc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={smartDropbox.onAction}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold cursor-pointer shrink-0 shadow-xs"
          >
            {smartDropbox.buttonLabel}
          </button>
        </div>
      );
    }
    return (
      <div className="no-print px-3.5 py-2 rounded-xl border border-teal-500/35 bg-teal-500/5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
        <span>{classicText}</span>
      </div>
    );
  }

  // 7. EVET / HAYIR TEK SORU AKIŞI
  if (guideMode === 'yesno_flow') {
    if (yesNoNode) {
      return <div className="no-print">{yesNoNode}</div>;
    }
    return (
      <div className="no-print px-3.5 py-2 rounded-xl border border-indigo-500/35 bg-indigo-500/5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span>{classicText}</span>
        </div>
        {classicActionLabel && onClassicAction && (
          <button
            type="button"
            onClick={onClassicAction}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] cursor-pointer"
          >
            {classicActionLabel}
          </button>
        )}
      </div>
    );
  }

  return null;
};

interface AssistantTooltipPinProps {
  guideMode: GuideDemoMode;
  title: string;
  body: string;
  align?: 'left' | 'right';
}

export const AssistantTooltipPin: React.FC<AssistantTooltipPinProps> = ({
  guideMode,
  title,
  body,
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const pinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (pinRef.current && !pinRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (guideMode !== 'tooltip') return null;

  return (
    <div ref={pinRef} className="relative inline-flex items-center no-print ml-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-4 h-4 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] inline-flex items-center justify-center shadow-xs cursor-pointer transition-transform hover:scale-110"
        title={title}
        aria-label={title}
      >
        ?
      </button>
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-1.5 z-40 w-64 sm:w-72 rounded-xl bg-slate-900 text-white p-3 shadow-2xl border border-amber-400/50 text-left space-y-1 animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1 text-[11px] font-black text-amber-300">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{title}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[10.5px] leading-snug text-slate-200 font-normal">{body}</p>
        </div>
      )}
    </div>
  );
};

export interface SiteSpotlightStop {
  id: string;
  selector: string;
  title: string;
  body: string;
  onBeforeShow?: () => void;
}

interface GlobalSiteAssistantProps {
  guideMode: GuideDemoMode;
  onSelectGuideMode: (mode: GuideDemoMode) => void;
  hasBorc: boolean;
  hasResult: boolean;
  taksitSayisi: number;
  dokumOpen: boolean;
  onOpenDokum: () => void;
  taksitFormuOpen: boolean;
  onOpenTaksitFormu: () => void;
  muvafakatnameOpen: boolean;
  onOpenMuvafakatname: () => void;
  drawerOpen: boolean;
  drawerTab: 'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab';
  adminUnlocked: boolean;
  onScrollToHesaplama: () => void;
  onRunCalculation: () => void;
}

export const GlobalSiteAssistant: React.FC<GlobalSiteAssistantProps> = ({
  guideMode,
  onSelectGuideMode,
  hasBorc,
  hasResult,
  taksitSayisi,
  dokumOpen,
  onOpenDokum,
  taksitFormuOpen,
  onOpenTaksitFormu,
  muvafakatnameOpen,
  onOpenMuvafakatname,
  drawerOpen,
  drawerTab,
  adminUnlocked,
  onScrollToHesaplama,
  onRunCalculation,
}) => {
  const [floatingMinimized, setFloatingMinimized] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const prevModeRef = useRef<GuideDemoMode>(guideMode);

  const spotlightStops: SiteSpotlightStop[] = [
    {
      id: 'dokum',
      selector: '#donem-borc-dokumu-section',
      title: '1 / 4 • SGK Dönem Borç Dökümü Paneli',
      body: 'e-Devlet / MOSİP dökümünüzü yapıştırın veya PDF seçin. Sistem İcra, İşveren ve 7440 dönemlerini otomatik ayırıp Borç Tutarına aktarır.',
    },
    {
      id: 'taksit-form',
      selector: '#taksit-formu-section',
      title: '2 / 4 • Resmî SGK Taksit Formları (Ek-1 & Ek-1/b)',
      body: 'Bu akordeonu açarak resmi Ek-1 Başvuru Formu ve Ek-1/b formunu doğrudan kâğıt üzerinde düzenleyip arkalı önlü yazdırabilirsiniz.',
    },
    {
      id: 'hesaplama',
      selector: '#hesaplama-input-section',
      title: '3 / 4 • Borç ve Tecil Parametreleri',
      body: 'Borç tutarı, taksit sayısı (2026/24 kapsamında 48 aya kadar raporsuz, likidite ≤ 0,50 ise 72 aya kadar) ve 01.02.2027 peşinat tarihini buradan yönetin.',
    },
    ...(hasResult
      ? [
          {
            id: 'sonuc',
            selector: '#sonuc-ozeti-section',
            title: '4 / 4 • Ödeme Planı, Alternatif Vade ve Çıktılar',
            body: 'Hesaplanan taksit tablosunu buradan inceleyebilir, alternatif vade sürelerini tek tıkla kıyaslayabilirsiniz.',
          },
        ]
      : [
          {
            id: 'hesapla-btn',
            selector: '[data-site-spotlight="hesapla-btn"]',
            title: '4 / 4 • Hesapla ve Planı Güncelle',
            body: 'Bilgileri girdikten sonra bu butona tıklayarak aylık ödeme planını, faiz toplamını ve alternatif vade tablosunu oluşturun.',
          },
        ]),
    ...(adminUnlocked
      ? [
          {
            id: 'uygunluk',
            selector: '#tecil-uygunluk-analizi-section',
            title: 'Ek Modül • Mevcut Tecil, Cari Ay ve Yeniden Tecil',
            body: 'Döküm, taksit ödeme planı ve 88 çıkış belgelerini sırayla kontrol ederek mevzuat uygunluk sonucunu otomatik üretir.',
          },
        ]
      : []),
  ];

  // Mod değişiminde başlangıç durumları
  useEffect(() => {
    const prev = prevModeRef.current;
    if (prev !== guideMode) {
      if (prev === 'voice_guide') {
        stopGlobalAssistantSpeech();
      }
      if (guideMode === 'floating') {
        setFloatingMinimized(false);
      } else if (guideMode === 'spotlight') {
        setSpotlightIndex(0);
      } else if (guideMode === 'voice_guide') {
        speakGlobalAssistantText(
          'site-main',
          'Sesli anlatım açıldı. Her bölümün üstündeki Sesli Dinle butonuna basarak o alanın açıklamasını dinleyebilirsiniz.'
        );
      }
      prevModeRef.current = guideMode;
    }
  }, [guideMode]);

  useEffect(() => {
    return () => stopGlobalAssistantSpeech();
  }, []);

  // Spotlight hedef koordinat takibi
  const activeStop = spotlightStops[Math.min(spotlightIndex, spotlightStops.length - 1)];

  useEffect(() => {
    if (guideMode !== 'spotlight' || !activeStop) {
      setSpotlightRect(null);
      return;
    }
    if (activeStop.onBeforeShow) {
      activeStop.onBeforeShow();
    }

    const measure = (scroll: boolean) => {
      const el = document.querySelector(activeStop.selector) as HTMLElement | null;
      if (!el) return;
      if (scroll) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSpotlightRect({
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        });
      }
    };

    const t1 = window.setTimeout(() => measure(true), 120);
    const t2 = window.setTimeout(() => measure(false), 450);
    const onViewport = () => measure(false);
    window.addEventListener('scroll', onViewport, true);
    window.addEventListener('resize', onViewport);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('scroll', onViewport, true);
      window.removeEventListener('resize', onViewport);
    };
  }, [guideMode, spotlightIndex, activeStop?.selector]);

  // Sağ altta yüzen asistan bağlamsal içeriği (Açık modal/drawer veya ana akışa göre dinamik)
  const getFloatingState = (): {
    badge: string;
    title: string;
    body: string;
    ctaLabel: string;
    onCta: () => void;
  } => {
    if (muvafakatnameOpen) {
      return {
        badge: 'Ek-9 Muvafakatname',
        title: 'Doğrudan A4 Belge Düzenleyici',
        body: 'Kâğıt üzerindeki alanlara doğrudan tıklayıp yazabilirsiniz. Üstten şablon değiştirip tek tıkla A4 PDF veya yazıcı çıktısı alın.',
        ctaLabel: 'Hesaplamaya Dön',
        onCta: onScrollToHesaplama,
      };
    }
    if (drawerOpen) {
      const drawerMap: Record<typeof drawerTab, { title: string; body: string }> = {
        maasTab: {
          title: 'Maaş Haczi Hesaplama',
          body: '6183 m.71 ve İİK m.83 oranlarına göre kesinti alt/üst sınırlarını hesaplayıp kesinti yazısı taslağını kopyalayabilirsiniz.',
        },
        bankaTab: {
          title: 'SGK Banka Anlaşmaları & IBAN',
          body: 'Anlaşmalı bankalar listesini arayın ve gişe/internet tahsilat kanallarını tek tıkla görün.',
        },
        tebligatTab: {
          title: 'Tebligat Süre Sayacı',
          body: '7201 s.K. 7/a e-tebligat (5. gün tebliğ) ve fiziki tebliğ tarihine göre son ödeme/itiraz gününü otomatik hesaplayın.',
        },
        bilgiTab: {
          title: 'Mevzuat & 2026/24 Genelgesi',
          body: 'Konu başlığı veya kanun maddesi arayarak 2026/24 (%18), 2024/12 ve 2026/15 kurallarına anında ulaşın.',
        },
      };
      return {
        badge: 'Yardımcı Araç',
        title: drawerMap[drawerTab].title,
        body: drawerMap[drawerTab].body,
        ctaLabel: 'Muvafakatname Aç',
        onCta: onOpenMuvafakatname,
      };
    }
    if (taksitFormuOpen) {
      return {
        badge: 'Ek-1 & Ek-1/b',
        title: 'Resmî Form Düzenleme Aktif',
        body: 'Üstteki kutuya firma bilgisini yapıştırıp "Akıllı Ayrıştır"a basın veya form satırlarını doğrudan düzenleyip alttan arkalı önlü yazdırın.',
        ctaLabel: 'Muvafakatname (Ek-9)',
        onCta: onOpenMuvafakatname,
      };
    }
    if (dokumOpen && !hasBorc) {
      return {
        badge: '1. Dönem Dökümü',
        title: 'Döküm Yapıştırın veya PDF Seçin',
        body: 'SGK metnini yapıştırdığınız anda sistem İCRA/İŞVEREN/7440 ayrımını yapar ve toplamı Borç Tutarına tek tıkla aktarır.',
        ctaLabel: 'Hesaplamaya Geç',
        onCta: onScrollToHesaplama,
      };
    }
    if (!hasBorc) {
      return {
        badge: 'Başlangıç',
        title: 'Borç Tutarını Girin veya Döküm Aktarın',
        body: 'İsterseniz SGK Dönem Borç Dökümü panelini açıp metin/PDF aktarın, isterseniz borç tutarını doğrudan yazın.',
        ctaLabel: 'Dönem Dökümünü Aç',
        onCta: onOpenDokum,
      };
    }
    if (!hasResult) {
      return {
        badge: 'Hesaplama Hazır',
        title: `${taksitSayisi} Ay İçin Planı Oluşturun`,
        body:
          taksitSayisi <= 48
            ? '48 ay ve altında Çok Zor Durum Raporu (Ek-1/a) gerekmez. "Hesapla ve Planı Güncelle" butonuna tıklayın.'
            : '48 ay üzeri için Likidite Rasyosunu (≤ 0,50) kontrol edip planı hesaplayın.',
        ctaLabel: 'Planı Hesapla',
        onCta: onRunCalculation,
      };
    }
    return {
      badge: 'Sonuç Hazır',
      title: 'Ödeme Planı ve Resmî Çıktılar',
      body: 'Alternatif vade sürelerini kıyaslayabilir, Ek-1 Başvuru Formunu veya Ek-9 Muvafakatnameyi hazır verilerle açabilirsiniz.',
      ctaLabel: 'Ek-1 Formunu Aç',
      onCta: onOpenTaksitFormu,
    };
  };

  if (guideMode === 'off') return null;

  return (
    <>
      {/* ODAKLI IŞIKLI TUR (TÜM SİTE) */}
      {guideMode === 'spotlight' &&
        activeStop &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[55] pointer-events-none no-print">
            {spotlightRect ? (
              <>
                <div
                  className="fixed bg-slate-950/70 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
                  style={{ top: 0, left: 0, right: 0, height: Math.max(0, spotlightRect.top - 8) }}
                />
                <div
                  className="fixed bg-slate-950/70 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
                  style={{
                    top: Math.max(0, spotlightRect.top + spotlightRect.height + 8),
                    left: 0,
                    right: 0,
                    bottom: 0,
                  }}
                />
                <div
                  className="fixed bg-slate-950/70 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
                  style={{
                    top: Math.max(0, spotlightRect.top - 8),
                    left: 0,
                    width: Math.max(0, spotlightRect.left - 8),
                    height: spotlightRect.height + 16,
                  }}
                />
                <div
                  className="fixed bg-slate-950/70 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
                  style={{
                    top: Math.max(0, spotlightRect.top - 8),
                    left: spotlightRect.left + spotlightRect.width + 8,
                    right: 0,
                    height: spotlightRect.height + 16,
                  }}
                />
                <div
                  className="fixed rounded-3xl border-2 border-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.55)] pointer-events-none transition-all duration-200 animate-pulse"
                  style={{
                    left: spotlightRect.left - 8,
                    top: spotlightRect.top - 8,
                    width: spotlightRect.width + 16,
                    height: spotlightRect.height + 16,
                  }}
                />
              </>
            ) : (
              <div className="fixed inset-0 bg-slate-950/70 pointer-events-auto" />
            )}

            <div
              className="fixed z-[60] w-[min(370px,calc(100vw-24px))] rounded-2xl bg-slate-900 text-white p-4 shadow-2xl border border-amber-400/60 pointer-events-auto space-y-3"
              style={{
                left: spotlightRect
                  ? Math.max(
                      12,
                      Math.min(window.innerWidth - Math.min(370, window.innerWidth - 24) - 12, spotlightRect.left)
                    )
                  : 16,
                top: spotlightRect
                  ? spotlightRect.top + spotlightRect.height + 200 < window.innerHeight
                    ? spotlightRect.top + spotlightRect.height + 16
                    : Math.max(12, spotlightRect.top - 185)
                  : 88,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{activeStop.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectGuideMode('gps_pulse')}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  title="Turu kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-200 font-medium">{activeStop.body}</p>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700">
                <button
                  type="button"
                  disabled={spotlightIndex === 0}
                  onClick={() => setSpotlightIndex((i) => Math.max(0, i - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 text-[11px] font-bold disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
                >
                  ◀ Önceki
                </button>
                <span className="text-[10px] font-mono text-slate-400">
                  {spotlightIndex + 1} / {spotlightStops.length}
                </span>
                {spotlightIndex < spotlightStops.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setSpotlightIndex((i) => Math.min(spotlightStops.length - 1, i + 1))}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer"
                  >
                    Sonraki ▶
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectGuideMode('gps_pulse')}
                    className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer"
                  >
                    Turu Bitir ✓
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* SAĞ ALTTA YÜZEN AKILLI ASİSTAN (TÜM SİTE) */}
      {guideMode === 'floating' &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const info = getFloatingState();
            return (
              <div className="fixed bottom-5 right-5 z-[60] no-print">
                {floatingMinimized ? (
                  <button
                    type="button"
                    onClick={() => setFloatingMinimized(false)}
                    className="px-4 py-2.5 rounded-full bg-slate-900 dark:bg-teal-600 text-white shadow-2xl border border-teal-400/50 flex items-center gap-2 text-xs font-extrabold cursor-pointer hover:scale-105 transition-transform"
                  >
                    <MessageCircle className="w-4 h-4 text-amber-300" />
                    <span>Yardım Asistanı ({info.badge})</span>
                  </button>
                ) : (
                  <div className="w-80 max-w-[calc(100vw-24px)] rounded-2xl bg-slate-900 text-white p-3.5 shadow-2xl border border-teal-500/50 space-y-2.5 animate-in fade-in slide-in-from-bottom duration-200">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-teal-300">
                        <Compass className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>{info.title}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setFloatingMinimized(true)}
                          className="text-slate-400 hover:text-white text-[10px] font-bold px-1.5 py-0.5 rounded hover:bg-slate-800 cursor-pointer"
                          title="Küçült"
                        >
                          —
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectGuideMode('gps_pulse')}
                          className="text-slate-400 hover:text-white cursor-pointer"
                          title="Kapat"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-200 font-medium">{info.body}</p>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                      <span className="text-[10px] font-mono text-amber-300">{info.badge}</span>
                      <button
                        type="button"
                        onClick={info.onCta}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        {info.ctaLabel}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })(),
          document.body
        )}
    </>
  );
};
