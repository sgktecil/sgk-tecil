import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Scale,
  Building2,
  Send,
  BookOpen,
  Copy,
  Check,
  Search,
  Plus,
  Edit2,
  Trash2,
  Calendar,
  AlertTriangle,
  FileText,
  Save,
  CheckCircle2,
  FileSignature,
  ChevronDown,
  ChevronUp,
  Info,
  SlidersHorizontal,
  History,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { INITIAL_BANKALAR } from '../data/bankalar';
import { KNOWLEDGE_BASE } from '../data/knowledge';
import { ASGARI_UCRET_TARIHCESI, AsgariUcretDonemi } from '../data/asgariUcretTarihcesi';
import { formatTL, formatDateTR } from '../utils/calculator';
import { safeStorage } from '../utils/storage';
import { Banka } from '../types';
import type { GuideDemoMode } from './TecilUygunlukAnalizi';
import { SectionAssistantBanner } from './SectionAssistantBanner';

const TOOL_CONFIG: Record<
  'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab',
  {
    title: string;
    subtitle: string;
    icon: React.ElementType;
    badgeColor: string;
    iconColor: string;
  }
> = {
  maasTab: {
    title: 'Maaş Haczi Hesaplama',
    subtitle: 'İİK Md. 83 & 6183 Md. 71 yasal kesinti hesaplama aracı',
    icon: Scale,
    badgeColor: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-700 dark:text-indigo-300',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  bankaTab: {
    title: 'Banka & MKK Rehberi',
    subtitle: 'Kamu (DETSİS), Özel Banka (KEP/VKN) ve MKK e-tebligat rehberi',
    icon: Building2,
    badgeColor: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  tebligatTab: {
    title: 'Tebligat Süre Hesaplama',
    subtitle: '7201 s.K. 7/a elektronik & fiziki tebligat yasal süre sayacı',
    icon: Send,
    badgeColor: 'bg-sky-500/10 border-sky-500/20 text-sky-700 dark:text-sky-300',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  bilgiTab: {
    title: 'Bilgi Portalı & Mevzuat Notları',
    subtitle: '2026/24 (%18), 2024/12 & 2026/15 Genelgeleri, 6183 & 5510 kanunları',
    icon: BookOpen,
    badgeColor: 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
};

interface ToolsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection: 'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab';
  drawerTitle: string;
  onOpenMuvafakatname?: () => void;
  guideMode?: GuideDemoMode;
  onSelectGuideMode?: (mode: GuideDemoMode) => void;
}

export const ToolsDrawer: React.FC<ToolsDrawerProps> = ({
  isOpen,
  onClose,
  activeSection,
  drawerTitle,
  onOpenMuvafakatname,
  guideMode = 'gps_pulse',
  onSelectGuideMode,
}) => {
  const [currentTab, setCurrentTab] = useState<'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab'>(
    activeSection
  );
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    if (switcherOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [switcherOpen]);

  useEffect(() => {
    setCurrentTab(activeSection);
  }, [activeSection]);

  // Toast message
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // -------------------------------------------------------------
  // 1. MAAŞ HACZİ HESAPLAMA STATE (6183 S.K. Md. 71 & Değişken Asgari Ücret)
  // -------------------------------------------------------------
  const [asgariUcretInput, setAsgariUcretInput] = useState(() => {
    return safeStorage.getItem('sgk_asgari_ucret', '28.000,75');
  });
  const [maasInput, setMaasInput] = useState('');
  const [asgariUstuSecim, setAsgariUstuSecim] = useState<'1/4' | '1/3'>('1/4');
  const [maasCopied, setMaasCopied] = useState(false);
  const [showAsgariSettings, setShowAsgariSettings] = useState(false);
  const [tarihceArama, setTarihceArama] = useState('');
  const [seciliDonemEtiketi, setSeciliDonemEtiketi] = useState<string>('2026 (Yürürlükteki)');

  const maasNum = parseFloat(maasInput.replace(/\./g, '').replace(',', '.')) || 0;
  const asgariUcretNum = parseFloat(asgariUcretInput.replace(/\./g, '').replace(',', '.')) || 28000.75;
  const toplamNetGelir = maasNum;

  // 6183 S.K. Md. 71 değerlendirmesi: Gelir asgari ücret veya altında mı?
  const isAsgariUcretAltiVeyaEsit = toplamNetGelir <= asgariUcretNum;

  // 1/10 Kesintisi (Asgari ücret ve altı için kanuni azami kesinti)
  const kesinti10 = Math.round((toplamNetGelir / 10) * 100) / 100;
  const kalan10 = Math.round((toplamNetGelir - kesinti10) * 100) / 100;

  // 1/4 Kesintisi (Asgari ücret üstü için standart tavsiye edilen kesinti - İİK 83)
  const kesinti4 = Math.round((toplamNetGelir / 4) * 100) / 100;
  const kalan4 = Math.round((toplamNetGelir - kesinti4) * 100) / 100;

  // 1/3 Kesintisi (Asgari ücret üstü için kanuni üst tavan - 6183 Md. 71)
  const kesinti3 = Math.round((toplamNetGelir / 3) * 100) / 100;
  const kalan3 = Math.round((toplamNetGelir - kesinti3) * 100) / 100;

  // Nihai seçilen/uygulanan kesinti ve borçluya kalan maaş
  const aktifKesintiTutari = isAsgariUcretAltiVeyaEsit
    ? kesinti10
    : asgariUstuSecim === '1/3'
    ? kesinti3
    : kesinti4;

  const aktifKalanMaas = Math.round((toplamNetGelir - aktifKesintiTutari) * 100) / 100;

  const handleAsgariUcretChange = (val: string) => {
    setAsgariUcretInput(val);
    safeStorage.setItem('sgk_asgari_ucret', val);
  };

  const handleSelectDonem = (donem: AsgariUcretDonemi) => {
    const formatted = formatTL(donem.netTL);
    handleAsgariUcretChange(formatted);
    setSeciliDonemEtiketi(`${donem.yil} (${donem.donem})`);
  };

  const handleResetToDefault = () => {
    handleAsgariUcretChange('28.000,75');
    setSeciliDonemEtiketi('2026 (Yürürlükteki)');
  };

  const filteredTarihce = ASGARI_UCRET_TARIHCESI.filter((d) => {
    if (!tarihceArama.trim()) return true;
    const query = tarihceArama.toLowerCase().trim();
    return (
      d.yil.toString().includes(query) ||
      d.donem.toLowerCase().includes(query) ||
      d.netFormatli.toLowerCase().includes(query) ||
      (d.eskiTL && d.eskiTL.toLowerCase().includes(query)) ||
      (d.aciklama && d.aciklama.toLowerCase().includes(query))
    );
  });

  const handleCopyMaasSonuc = () => {
    const text = `
6183 SAYILI KANUN MD. 71 & İİK MD. 83 MAAŞ HACZİ KESİNTİ HESAPLAMASI
-----------------------------------------------------------------
• Dikkate Alınan Net Asgari Ücret: ${formatTL(asgariUcretNum)} TL (${seciliDonemEtiketi})
• Borçlunun Aylık Net Maaşı       : ${formatTL(maasNum)} TL
• Hukuki Durum                    : ${isAsgariUcretAltiVeyaEsit ? 'Asgari Ücret ve Altında (Azami 1/10 Kesinti Zorunlu)' : `Asgari Ücretin Üzerinde (${asgariUstuSecim} Kesinti Seçildi)`}
• Haczedilecek Aylık Kesinti Tutarı: ${formatTL(aktifKesintiTutari)} TL (${isAsgariUcretAltiVeyaEsit ? '1/10' : asgariUstuSecim})
• Borçluya Bırakılacak Kalan Maaş : ${formatTL(aktifKalanMaas)} TL
-----------------------------------------------------------------
Yasal Dayanak: 6183 S.K. Md. 71 uyarınca asgari ücreti aşmayan gelir için 1/10'dan az, aşan kısım için 1/3'ten çok haciz yapılamaz.
    `.trim();

    navigator.clipboard.writeText(text);
    setMaasCopied(true);
    setTimeout(() => setMaasCopied(false), 2000);
  };

  // -------------------------------------------------------------
  // 2. BANKA & MKK REHBERİ STATE (Kategori, Arama, Düzenleme, Ekleme, Silme)
  // -------------------------------------------------------------
  type BankCategory = 'kamu' | 'ozel' | 'mkk';
  const getBankCat = (bank: Banka): BankCategory => {
    if (bank.cat === 'kamu' || bank.cat === 'ozel' || bank.cat === 'mkk') return bank.cat;
    const upper = bank.n.toLocaleUpperCase('tr-TR');
    if (upper.startsWith('KAMU:')) return 'kamu';
    if (upper.startsWith('MKK:') || upper.includes('YATIRIM MENKUL')) return 'mkk';
    return 'ozel';
  };

  const BANK_CATEGORY_META: Record<
    BankCategory,
    { label: string; sectionTitle: string; badgeClass: string; activeTabClass: string }
  > = {
    kamu: {
      label: 'Kamu',
      sectionTitle: 'Kamu Bankaları (DETSİS ile e-Tebligat)',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      activeTabClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    },
    ozel: {
      label: 'Özel',
      sectionTitle: 'Özel & Katılım Bankaları (KEP & VKN)',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      activeTabClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    },
    mkk: {
      label: 'MKK',
      sectionTitle: 'MKK Yatırım Kurumları (VKN)',
      badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
      activeTabClass: 'bg-violet-600 text-white border-violet-600 shadow-xs',
    },
  };

  const [bankalar, setBankalar] = useState<Banka[]>(() => {
    try {
      const saved = safeStorage.getItem('sgk_bankalar_v3');
      return saved ? JSON.parse(saved) : INITIAL_BANKALAR;
    } catch {
      return INITIAL_BANKALAR;
    }
  });
  const [bankCategory, setBankCategory] = useState<'all' | BankCategory>('all');
  const [bankSearch, setBankSearch] = useState('');
  const [editingBankIdx, setEditingBankIdx] = useState<number | null>(null);
  const [editingBankForm, setEditingBankForm] = useState<Banka>({
    c: '',
    n: '',
    v: '',
    k: '',
    d: '',
    a: '',
    t: '',
    cat: 'ozel',
  });
  const [isAddingBank, setIsAddingBank] = useState(false);
  const [newBankForm, setNewBankForm] = useState<Banka>({
    c: '',
    n: '',
    v: '',
    k: '',
    d: '',
    a: '',
    t: '',
    cat: 'ozel',
  });
  const [confirmDeleteBankIdx, setConfirmDeleteBankIdx] = useState<number | null>(null);
  const [confirmResetBanks, setConfirmResetBanks] = useState(false);
  const [bankFeedbackMsg, setBankFeedbackMsg] = useState<string | null>(null);

  const showBankFeedback = (msg: string) => {
    setBankFeedbackMsg(msg);
    setTimeout(() => setBankFeedbackMsg(null), 2500);
  };

  const persistBanks = (updated: Banka[]) => {
    setBankalar(updated);
    safeStorage.setItem('sgk_bankalar_v3', JSON.stringify(updated));
  };

  const handleStartEditBank = (originalIdx: number, bank: Banka) => {
    setIsAddingBank(false);
    setConfirmDeleteBankIdx(null);
    setEditingBankIdx(originalIdx);
    setEditingBankForm({ ...bank, cat: getBankCat(bank) });
  };

  const handleSaveEditBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingBankIdx === null) return;
    if (!editingBankForm.n.trim()) return;
    const updated = bankalar.map((item, idx) =>
      idx === editingBankIdx
        ? {
            c: editingBankForm.c.trim(),
            n: editingBankForm.n.trim(),
            v: editingBankForm.v.trim(),
            k: editingBankForm.k.trim(),
            d: editingBankForm.d.trim(),
            a: editingBankForm.a.trim(),
            t: editingBankForm.t.trim(),
            cat: editingBankForm.cat || getBankCat(editingBankForm),
          }
        : item
    );
    persistBanks(updated);
    setEditingBankIdx(null);
    showBankFeedback('Kayıt güncellendi ve tarayıcıya kaydedildi.');
  };

  const handleAddNewBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankForm.n.trim()) return;
    const newItem: Banka = {
      c: newBankForm.c.trim(),
      n: newBankForm.n.trim(),
      v: newBankForm.v.trim(),
      k: newBankForm.k.trim(),
      d: newBankForm.d.trim(),
      a: newBankForm.a.trim(),
      t: newBankForm.t.trim(),
      cat: newBankForm.cat || (bankCategory !== 'all' ? bankCategory : 'ozel'),
    };
    persistBanks([newItem, ...bankalar]);
    setNewBankForm({
      c: '',
      n: '',
      v: '',
      k: '',
      d: '',
      a: '',
      t: '',
      cat: bankCategory !== 'all' ? bankCategory : 'ozel',
    });
    setIsAddingBank(false);
    showBankFeedback('Yeni kayıt rehbere eklendi.');
  };

  const handleDeleteBank = (originalIdx: number) => {
    const updated = bankalar.filter((_, idx) => idx !== originalIdx);
    persistBanks(updated);
    setConfirmDeleteBankIdx(null);
    if (editingBankIdx === originalIdx) setEditingBankIdx(null);
    showBankFeedback('Kayıt silindi.');
  };

  const handleResetBanksToDefault = () => {
    persistBanks(INITIAL_BANKALAR);
    setEditingBankIdx(null);
    setIsAddingBank(false);
    setConfirmDeleteBankIdx(null);
    setConfirmResetBanks(false);
    showBankFeedback('Liste varsayılan kayıtlara sıfırlandı.');
  };

  const bankCategoryCounts = {
    all: bankalar.length,
    kamu: bankalar.filter((b) => getBankCat(b) === 'kamu').length,
    ozel: bankalar.filter((b) => getBankCat(b) === 'ozel').length,
    mkk: bankalar.filter((b) => getBankCat(b) === 'mkk').length,
  };

  const isBankSearching = bankSearch.trim().length > 0;

  const filteredBanksWithIdx = bankalar
    .map((bank, originalIdx) => ({ bank, originalIdx, category: getBankCat(bank) }))
    .filter(({ bank, category }) => {
      // Arama kutusuna yazı yazılınca seçili sekmeden bağımsız TÜM kategorilerde arar
      if (isBankSearching) {
        const q = bankSearch.toLocaleLowerCase('tr-TR').trim();
        const catLabel = BANK_CATEGORY_META[category].label.toLocaleLowerCase('tr-TR');
        return (
          bank.n.toLocaleLowerCase('tr-TR').includes(q) ||
          bank.c.toLocaleLowerCase('tr-TR').includes(q) ||
          bank.v.toLocaleLowerCase('tr-TR').includes(q) ||
          bank.k.toLocaleLowerCase('tr-TR').includes(q) ||
          bank.d.toLocaleLowerCase('tr-TR').includes(q) ||
          (bank.a && bank.a.toLocaleLowerCase('tr-TR').includes(q)) ||
          catLabel.includes(q)
        );
      }
      if (bankCategory === 'all') return true;
      return category === bankCategory;
    });

  const groupedBankSections: { category: BankCategory; items: typeof filteredBanksWithIdx }[] = (
    ['kamu', 'ozel', 'mkk'] as BankCategory[]
  )
    .map((cat) => ({
      category: cat,
      items: filteredBanksWithIdx.filter((item) => item.category === cat),
    }))
    .filter((sec) => sec.items.length > 0);

  // -------------------------------------------------------------
  // 3. TEBLİGAT SÜRE HESAPLAMA STATE
  // -------------------------------------------------------------
  const [tebligatTuru, setTebligatTuru] = useState<'fiziki' | 'elektronik'>('elektronik');
  const [tebligatTarihi, setTebligatTarihi] = useState(() => new Date().toISOString().split('T')[0]);
  const [sureGun, setSureGun] = useState<number>(15);

  const calculateTebligatSonu = () => {
    const base = new Date(tebligatTarihi);
    if (isNaN(base.getTime())) return { tebligTarihi: '', sonGun: '', kalanGun: 0, durum: 'gecersiz' as const, sonGunObj: null as Date | null };

    let tebligEdilmisSayilanTarih = new Date(base);
    if (tebligatTuru === 'elektronik') {
      // 7201 s.K. 7/a maddesi gereğince iletildiği tarihi izleyen 5. günün sonunda tebliğ edilmiş sayılır
      tebligEdilmisSayilanTarih.setDate(base.getDate() + 5);
    }

    const sonGunTarihi = new Date(tebligEdilmisSayilanTarih);
    sonGunTarihi.setDate(tebligEdilmisSayilanTarih.getDate() + sureGun);

    // Günümüz tarihiyle (saat/dakika sıfırlanmış olarak) karşılaştırma
    const bugun = new Date();
    bugun.setHours(0, 0, 0, 0);

    const sonGunSifirli = new Date(sonGunTarihi);
    sonGunSifirli.setHours(0, 0, 0, 0);

    const farkMs = sonGunSifirli.getTime() - bugun.getTime();
    const farkGun = Math.round(farkMs / (1000 * 60 * 60 * 24));

    let durum: 'doldu' | 'bugun_son' | 'devam_ediyor' = 'devam_ediyor';
    if (farkGun < 0) {
      durum = 'doldu';
    } else if (farkGun === 0) {
      durum = 'bugun_son';
    } else {
      durum = 'devam_ediyor';
    }

    return {
      tebligTarihi: formatDateTR(tebligEdilmisSayilanTarih.toISOString().split('T')[0]),
      sonGun: formatDateTR(sonGunTarihi.toISOString().split('T')[0]),
      kalanGun: farkGun,
      durum,
      gecenGun: Math.abs(farkGun),
    };
  };

  const tebligatSonuc = calculateTebligatSonu();

  // -------------------------------------------------------------
  // 4. BİLGİ PORTALI STATE (Yalnızca Mevzuat, Genelge ve Notlar!)
  // -------------------------------------------------------------
  const [bilgiSubTab, setBilgiSubTab] = useState<'2026-24' | 'genelge' | '6183' | '5510' | 'notlar'>('2026-24');
  const [bilgiSearch, setBilgiSearch] = useState('');
  const [kisiselNot, setKisiselNot] = useState(() => safeStorage.getItem('sgk_kisisel_not', ''));
  const [notKaydedildi, setNotKaydedildi] = useState(false);

  const saveNote = (val: string) => {
    setKisiselNot(val);
    safeStorage.setItem('sgk_kisisel_not', val);
    setNotKaydedildi(true);
    setTimeout(() => setNotKaydedildi(false), 2000);
  };

  const trimmedBilgiSearch = bilgiSearch.trim().toLocaleLowerCase('tr-TR');
  const filteredKnowledge = KNOWLEDGE_BASE.filter((k) => {
    if (trimmedBilgiSearch) {
      return (
        k.title.toLocaleLowerCase('tr-TR').includes(trimmedBilgiSearch) ||
        k.summary.toLocaleLowerCase('tr-TR').includes(trimmedBilgiSearch) ||
        k.content.toLocaleLowerCase('tr-TR').includes(trimmedBilgiSearch) ||
        k.tags.some((t) => t.toLocaleLowerCase('tr-TR').includes(trimmedBilgiSearch))
      );
    }
    return k.category === bilgiSubTab;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end">
      <div
        className="w-full max-w-2xl h-full shadow-2xl border-l flex flex-col animate-in slide-in-from-right duration-200"
        style={{
          backgroundColor: 'var(--bg-primary)',
          borderColor: 'var(--border-primary)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Drawer Header: Dedicated to Active Tool (No redundant nested tab bar!) */}
        {(() => {
          const activeTool = TOOL_CONFIG[currentTab];
          const ActiveIcon = activeTool.icon;

          return (
            <div
              className="p-4 sm:px-6 border-b flex items-center justify-between gap-3 shrink-0"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-primary)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`p-2.5 rounded-xl border shrink-0 ${activeTool.badgeColor}`}>
                  <ActiveIcon className={`w-5 h-5 ${activeTool.iconColor}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black tracking-tight truncate text-slate-900 dark:text-white">
                      {activeTool.title}
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 hidden sm:inline-block">
                      Yardımcı Araç
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                    {activeTool.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Fast Switcher Dropdown (Tucked away, doesn't clutter the page) */}
                <div className="relative" ref={switcherRef}>
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen(!switcherOpen)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
                    title="Diğer araçlara geçiş yap"
                  >
                    <span>Diğer Araçlar</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${switcherOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {switcherOpen && (
                    <div
                      className="absolute right-0 mt-2 w-64 rounded-2xl shadow-2xl border p-1.5 text-xs z-50 animate-in fade-in zoom-in-95 duration-150"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-primary)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b mb-1" style={{ borderColor: 'var(--border-primary)' }}>
                        Yardımcı Araç Değiştir
                      </div>

                      {(Object.keys(TOOL_CONFIG) as Array<keyof typeof TOOL_CONFIG>)
                        .filter((key) => key !== currentTab)
                        .map((key) => {
                          const t = TOOL_CONFIG[key];
                          const Icon = t.icon;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setCurrentTab(key);
                                setSwitcherOpen(false);
                              }}
                              className="w-full flex items-center gap-2.5 p-2 rounded-xl transition-colors text-left cursor-pointer hover:bg-slate-500/10 text-slate-700 dark:text-slate-300"
                            >
                              <div className={`p-1.5 rounded-lg border ${t.badgeColor}`}>
                                <Icon className={`w-3.5 h-3.5 ${t.iconColor}`} />
                              </div>
                              <div className="truncate flex-1">
                                <div className="font-semibold text-xs truncate">{t.title}</div>
                              </div>
                            </button>
                          );
                        })}

                      {onOpenMuvafakatname && (
                        <div className="pt-1 mt-1 border-t" style={{ borderColor: 'var(--border-primary)' }}>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenMuvafakatname();
                              onClose();
                            }}
                            className="w-full flex items-center gap-2.5 p-2 rounded-xl transition-colors text-left cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold"
                          >
                            <FileSignature className="w-3.5 h-3.5 text-amber-600" />
                            <span>EK-9 Muvafakatname</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Close Button */}
                <button
                  onClick={onClose}
                  className="p-2 rounded-full hover:bg-slate-500/10 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                  title="Kapat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* Content Area */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {(() => {
            const tabGuides: Record<
              'maasTab' | 'bankaTab' | 'tebligatTab' | 'bilgiTab',
              {
                badge: string;
                classic: string;
                gps: string;
                voice: string;
                frames: [
                  { badge: string; title: string; desc: string },
                  { badge: string; title: string; desc: string },
                  { badge: string; title: string; desc: string },
                ];
              }
            > = {
              maasTab: {
                badge: 'MAAŞ HACZİ YARDIMCISI',
                classic:
                  'Borçlunun aylık net maaşını girin; sistem asgari ücrete göre 1/10 (%10), 1/4 (%25) veya 1/3 (%33,3) yasal kesintiyi ve yazışma metnini otomatik hesaplar.',
                gps: 'Aylık net maaşı yazın (gerekirse dönem asgari ücretini seçin); yasal kesinti ve yazışma metni altta otomatik oluşur.',
                voice:
                  'Maaş Haczi Hesaplama aracındasınız. Borçlunun aylık net maaşını yazarak 6183 sayılı Kanun 71. maddeye göre yasal kesinti tutarını otomatik hesaplayabilirsiniz.',
                frames: [
                  { badge: '1. KARE', title: 'Asgari Ücret & Net Maaş', desc: 'Dönem asgari ücretini kontrol edip net ücreti yazın.' },
                  { badge: '2. KARE', title: '6183 / İİK Seçimi', desc: 'SGK/Vergi (6183) veya icra (İİK m.83) kuralını seçin.' },
                  { badge: '3. KARE', title: 'Kesinti Yazısını Kopyala', desc: 'Oluşan resmi işveren cevabı metnini tek tıkla kopyalayın.' },
                ],
              },
              bankaTab: {
                badge: 'BANKA & ÖDEME KANALI',
                classic:
                  'SGK anlaşmalı bankaları isimle arayın, internet bankacılığı veya gişeden prim/tecil tahsilat seçeneklerini kontrol edin.',
                gps: 'Arama kutusuna banka adını yazarak 6183 tecil tahsilat kanalını görüntüleyin.',
                voice:
                  'SGK Banka Hesapları ve Tahsilat kanalları ekranındasınız. Anlaşmalı bankaları arayarak ödeme yöntemlerini görebilirsiniz.',
                frames: [
                  { badge: '1. KARE', title: 'Banka Ara', desc: 'Ödeme yapacağınız bankayı arama kutusundan filtreleyin.' },
                  { badge: '2. KARE', title: 'Tahsilat Kanalını Gör', desc: 'MOSİP / internet / gişe ödeme türünü kontrol edin.' },
                  { badge: '3. KARE', title: 'Yeni Banka Ekle/Düzenle', desc: 'Gerektiğinde özel şube/IBAN notu kaydedin.' },
                ],
              },
              tebligatTab: {
                badge: 'TEBLİGAT SÜRE SAYACI',
                classic:
                  '7201 s.K. 7/a e-Tebligat (5. gün sonunda tebliğ) veya fiziki tebliğ tarihini girerek ödeme emri / itiraz / dava son gününü net görün.',
                gps: 'Tebligat türü ve tebliğ/ulaşma tarihini seçip son yasal işlem gününü hesaplayın.',
                voice:
                  'Tebligat Süre Hesaplama aracındasınız. Elektronik veya fiziki tebliğ tarihine göre 15 gün ödeme emri veya 30 gün dava süresini öğrenebilirsiniz.',
                frames: [
                  { badge: '1. KARE', title: 'Tebliğ Türünü Seç', desc: 'e-Tebligat (5. gün kuralı) veya fiziki tebliğ seçin.' },
                  { badge: '2. KARE', title: 'Tarih & Süre Gir', desc: 'Ödeme emri (15 gün), itiraz veya dava gününü belirleyin.' },
                  { badge: '3. KARE', title: 'Resmî Tatil Kontrolü', desc: 'Hafta sonu/tatil uzaması dahil son günü okuyun.' },
                ],
              },
              bilgiTab: {
                badge: 'MEVZUAT & GENELGE NOTLARI',
                classic:
                  'Arama kutusundan "2026/24", "72 ay", "likidite" veya "icra" yazarak güncel SGK genelge maddelerine ve 6183 kanun notlarına ulaşın.',
                gps: 'Arama kutusuna anahtar kelime yazın veya kategori sekmelerinden ilgili genelgeyi açın.',
                voice:
                  'Bilgi Portalı ve Mevzuat Notları bölümündesiniz. 2026 taksim 24 genelgesi yüzde on sekiz faiz ve altmış bir seksen üç esaslarını buradan inceleyebilirsiniz.',
                frames: [
                  { badge: '1. KARE', title: 'Genelge veya Anahtar Ara', desc: 'Örneğin 2026/24, 48 ay veya %18 yazıp filtreleyin.' },
                  { badge: '2. KARE', title: 'Madde Özeti Oku', desc: 'Sadeleştirilmiş uygulama maddelerini inceleyin.' },
                  { badge: '3. KARE', title: 'Hesaplamaya Uygula', desc: 'Öğrendiğiniz kuralı doğrudan ana tecil ekranında uygulayın.' },
                ],
              },
            };
            const g = tabGuides[currentTab];
            return (
              <SectionAssistantBanner
                sectionId={`tools_${currentTab}`}
                guideMode={guideMode}
                onSelectGuideMode={onSelectGuideMode}
                compact={true}
                classicBadge={g.badge}
                classicText={g.classic}
                gpsText={g.gps}
                gpsBadge={TOOL_CONFIG[currentTab].title}
                voiceText={g.voice}
                stripTitle={`3 Karede ${TOOL_CONFIG[currentTab].title}`}
                stripFrames={g.frames}
              />
            );
          })()}

          {/* ============================================================== */}
          {/* 1. MAAŞ HACZİ                                                  */}
          {/* ============================================================== */}
          {currentTab === 'maasTab' && (
            <div className="space-y-4">
              {/* Main Inputs Card */}
              <div
                className="p-4 sm:p-5 rounded-2xl border space-y-4 shadow-xs"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-primary)' }}
              >
                <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-primary)' }}>
                  <div className="font-bold text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
                    <Scale className="w-4 h-4" />
                    <span>6183 S.K. Md. 71 &amp; İİK Md. 83 Maaş Haczi Hesaplama</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                    Otomatik Yasal Kural
                  </span>
                </div>

                {/* 1. ASGARİ ÜCRET REFERANS VE YASAL AYARLAR / TARİHÇE AKORDİYONU */}
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 dark:bg-amber-500/10 overflow-hidden transition-all">
                  {/* Kompakt Başlık Satırı */}
                  <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                        <span>📌 Dikkate Alınan Net Asgari Ücret:</span>
                      </span>
                      <span className="font-mono font-bold text-xs text-amber-950 dark:text-amber-100 bg-amber-500/20 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                        {formatTL(asgariUcretNum)} ₺
                      </span>
                      {seciliDonemEtiketi && (
                        <span className="text-[10px] font-medium text-amber-800 dark:text-amber-300">
                          • {seciliDonemEtiketi}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAsgariSettings(!showAsgariSettings)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-amber-950 dark:text-amber-100 bg-white dark:bg-stone-900 hover:bg-amber-100/60 dark:hover:bg-amber-950/40 border border-amber-400/50 cursor-pointer shadow-2xs transition-all"
                    >
                      <History className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                      <span>{showAsgariSettings ? 'Ayarları Kapat' : 'Asgari Ücreti Değiştir & Tarihçe (2000-2026)'}</span>
                      {showAsgariSettings ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Akordiyon Açıldığında Görünen Bölüm */}
                  {showAsgariSettings && (
                    <div className="p-3.5 sm:p-4 border-t border-amber-500/20 bg-white/70 dark:bg-stone-950/70 space-y-4">
                      {/* 1.1 Doğrudan Yeni Tutar Girişi */}
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">
                            Yürürlükteki Asgari Ücreti Güncelle (Yeni Yıl / Manuel Giriş):
                          </label>
                          <button
                            type="button"
                            onClick={handleResetToDefault}
                            className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 underline cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>2026 Varsayılanına Sıfırla (28.000,75 ₺)</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              value={asgariUcretInput}
                              onChange={(e) => {
                                handleAsgariUcretChange(e.target.value);
                                setSeciliDonemEtiketi('Özel Belirlenen Tutar');
                              }}
                              onBlur={() => {
                                const num = parseFloat(asgariUcretInput.replace(/\./g, '').replace(',', '.')) || 0;
                                if (num > 0) handleAsgariUcretChange(formatTL(num));
                              }}
                              placeholder="28.000,75"
                              className="form-control-custom font-mono font-bold text-amber-900 dark:text-amber-100 bg-white dark:bg-stone-900 pr-8"
                            />
                            <span className="absolute right-3 top-2.5 text-stone-400 font-bold text-xs pointer-events-none">₺</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const num = parseFloat(asgariUcretInput.replace(/\./g, '').replace(',', '.')) || 0;
                              if (num > 0) handleAsgariUcretChange(formatTL(num));
                              setShowAsgariSettings(false);
                            }}
                            className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer shadow-xs transition-colors shrink-0"
                          >
                            Kaydet & Kapat
                          </button>
                        </div>
                        <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
                          💡 Asgari ücret yenilendiğinde yeni net rakamı buraya yazmanız yeterlidir. Yazdığınız tutar tarayıcınıza otomatik kaydedilir ve her açılışta kalıcı olarak korunur.
                        </p>
                      </div>

                      {/* 1.2 Geriye Dönük Asgari Ücret Kayıtları (2000 - 2026) */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-bold text-[11px] text-stone-800 dark:text-stone-200">
                            <History className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>📜 Geriye Dönük Asgari Ücret Arşivi (2000 - 2026):</span>
                          </div>
                          <span className="text-[10px] text-stone-500">
                            Geçmiş dönem dosyası hesaplarken ilgili dönemi seçebilirsiniz.
                          </span>
                        </div>

                        {/* Arama ve Hızlı Butonlar */}
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400 pointer-events-none" />
                            <input
                              type="text"
                              value={tarihceArama}
                              onChange={(e) => setTarihceArama(e.target.value)}
                              placeholder="Yıl veya dönem ara (örn: 2000, 2015, 2023)..."
                              className="form-control-custom pl-8 py-1.5 text-xs bg-white dark:bg-stone-900"
                            />
                          </div>
                          <div className="flex items-center gap-1 shrink-0 flex-wrap">
                            {['2000', '2005', '2015', '2023', '2026'].map((yil) => (
                              <button
                                key={yil}
                                type="button"
                                onClick={() => setTarihceArama(yil)}
                                className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                                  tarihceArama === yil
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                                }`}
                              >
                                {yil}
                              </button>
                            ))}
                            {tarihceArama && (
                              <button
                                type="button"
                                onClick={() => setTarihceArama('')}
                                className="px-1.5 py-1 text-[10px] text-stone-500 hover:text-stone-700 underline cursor-pointer"
                              >
                                Temizle
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Tablo */}
                        <div className="max-h-56 overflow-y-auto border rounded-xl overflow-hidden bg-white dark:bg-stone-900 text-[11px]" style={{ borderColor: 'var(--border-primary)' }}>
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-stone-100 dark:bg-stone-800/80 text-[10px] text-stone-600 dark:text-stone-400 sticky top-0 border-b" style={{ borderColor: 'var(--border-primary)' }}>
                              <tr>
                                <th className="py-2 px-2.5 font-bold">Dönem / Yıl</th>
                                <th className="py-2 px-2.5 font-bold">Net Asgari Ücret</th>
                                <th className="py-2 px-2.5 font-bold">Brüt Tutar</th>
                                <th className="py-2 px-2.5 font-bold">Tarihsel Not / Eski TL</th>
                                <th className="py-2 px-2.5 text-right font-bold">İşlem</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y" style={{ borderColor: 'var(--border-primary)' }}>
                              {filteredTarihce.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="py-4 text-center text-stone-400">
                                    Aramanıza uygun asgari ücret dönemi bulunamadı.
                                  </td>
                                </tr>
                              ) : (
                                filteredTarihce.map((d) => {
                                  const isCurrentSelected = Math.abs(d.netTL - asgariUcretNum) < 0.05;
                                  return (
                                    <tr
                                      key={d.id}
                                      className={`hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors ${
                                        isCurrentSelected ? 'bg-amber-500/10 dark:bg-amber-500/15 font-semibold' : ''
                                      }`}
                                    >
                                      <td className="py-2 px-2.5">
                                        <span className="font-bold text-stone-900 dark:text-white mr-1.5">{d.yil}</span>
                                        <span className="text-[10px] text-stone-500">{d.donem}</span>
                                      </td>
                                      <td className="py-2 px-2.5 font-mono font-bold text-amber-700 dark:text-amber-300">
                                        {d.netFormatli}
                                      </td>
                                      <td className="py-2 px-2.5 font-mono text-stone-600 dark:text-stone-400">
                                        {d.brutFormatli}
                                      </td>
                                      <td className="py-2 px-2.5 text-[10px] text-stone-500 dark:text-stone-400">
                                        {d.eskiTL ? (
                                          <div className="font-mono text-purple-700 dark:text-purple-300 font-medium">
                                            {d.eskiTL}
                                          </div>
                                        ) : (
                                          d.aciklama || '—'
                                        )}
                                      </td>
                                      <td className="py-2 px-2.5 text-right">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleSelectDonem(d);
                                            setShowAsgariSettings(false);
                                          }}
                                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                            isCurrentSelected
                                              ? 'bg-emerald-600 text-white'
                                              : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200 dark:border-indigo-800'
                                          }`}
                                        >
                                          {isCurrentSelected ? '✓ Seçili' : 'Bu Tutarı Kullan'}
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* 2005 Para Reformu Dipnotu */}
                        <div className="p-2.5 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-[10px] text-indigo-900/80 dark:text-indigo-300/80 flex items-start gap-1.5 leading-relaxed">
                          <Info className="w-3.5 h-3.5 shrink-0 text-indigo-600 mt-0.5" />
                          <span>
                            <strong>Para Reformu Hatırlatması (2005):</strong> 01.01.2005 tarihinde 5083 sayılı Kanun uyarınca Türk Lirasından 6 sıfır atılmıştır (1 YTL = 1.000.000 Eski TL). Örneğin <strong>2000 yılında</strong> net asgari ücret 1. dönemde <strong>80.598.000 TL</strong> (günümüz parasıyla 80,60 TL), 2. dönemde <strong>86.922.000 TL</strong> (günümüz parasıyla 86,92 TL) olarak uygulanmıştır.
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. MAAŞ VE EK GELİR GİRİŞLERİ */}
                {/* 2. MAAŞ GİRİŞİ */}
                <div>
                  <label className="text-[11px] font-bold block mb-1">Borçlunun Aylık Net Maaşı (TL) *</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={maasInput}
                      onChange={(e) => setMaasInput(e.target.value)}
                      onBlur={() => {
                        const num = parseFloat(maasInput.replace(/\./g, '').replace(',', '.')) || 0;
                        if (num > 0) setMaasInput(formatTL(num));
                      }}
                      placeholder="0,00"
                      className={`form-control-custom font-mono font-bold text-sm pr-8 ${
                        guideMode === 'gps_pulse' && toplamNetGelir <= 0
                          ? 'gps-pulse-ring ring-2 ring-amber-400 border-amber-400'
                          : ''
                      }`}
                    />
                    <span className="absolute right-3 top-2.5 text-stone-400 font-bold text-xs pointer-events-none">₺</span>
                  </div>
                </div>

                {/* 3. DİNAMİK SONUÇ KARTLARI (Html dosyasındaki gibi akıllı tespit) */}
                {toplamNetGelir > 0 && (
                  <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-primary)' }}>
                    {isAsgariUcretAltiVeyaEsit ? (
                      /* DURUM 1: Maaş <= Asgari Ücret -> 1/10 Kuralı Zorunlu */
                      <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-500/60 text-emerald-950 dark:text-emerald-100 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-extrabold text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>✅ 1/10 Kuralı Uygulanır (Asgari Ücret ve Altı)</span>
                          </div>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200">
                            6183 S.K. Md. 71
                          </span>
                        </div>

                        <p className="text-xs text-emerald-900/90 dark:text-emerald-200 leading-relaxed">
                          Toplam aylık net gelir (<strong>{formatTL(toplamNetGelir)} TL</strong>), belirlenen asgari ücretin (<strong>{formatTL(asgariUcretNum)} TL</strong>) altında veya eşit olduğundan kanunen azami kesinti oranı <strong>1/10 (%10)</strong> ile sınırlandırılmıştır.
                        </p>

                        <div className="pt-2 border-t border-emerald-300/60 dark:border-emerald-800/60 flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                            Maksimum Yasal Kesinti (1/10):
                          </span>
                          <span className="font-mono font-black text-xl text-emerald-700 dark:text-emerald-300">
                            {formatTL(kesinti10)} TL
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-[11px] text-emerald-800/80 dark:text-emerald-300/80 pt-0.5">
                          <span>Borçluya Bırakılacak Kalan Maaş:</span>
                          <span className="font-mono font-bold text-xs">{formatTL(kalan10)} TL</span>
                        </div>
                      </div>
                    ) : (
                      /* DURUM 2: Maaş > Asgari Ücret -> 1/4 Standart & 1/3 Azami Sınır */
                      <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border-2 border-blue-500/50 text-blue-950 dark:text-blue-100 space-y-3 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-extrabold text-sm text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                            <Info className="w-4 h-4 text-blue-600" />
                            <span>ℹ️ Asgari Ücret Üstü Gelir</span>
                          </div>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-200/80 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200">
                            İİK 83 &amp; 6183 Md. 71
                          </span>
                        </div>

                        <p className="text-xs text-blue-900/90 dark:text-blue-200 leading-relaxed">
                          Toplam aylık net gelir (<strong>{formatTL(toplamNetGelir)} TL</strong>), asgari ücretin (<strong>{formatTL(asgariUcretNum)} TL</strong>) üzerindedir. Kanunen standart tavsiye edilen kesinti <strong>1/4 (%25)</strong>, yasal azami üst tavan ise <strong>1/3 (%33.33)</strong>'tür.
                        </p>

                        {/* Seçim Butonları */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setAsgariUstuSecim('1/4')}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              asgariUstuSecim === '1/4'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-stone-900 border-blue-200 dark:border-blue-800 hover:bg-blue-100/50 text-stone-800 dark:text-stone-200'
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase opacity-80">Standart Öneri</div>
                            <div className="text-xs font-extrabold">1/4 Kesinti (%25)</div>
                            <div className="font-mono font-black text-sm mt-0.5">{formatTL(kesinti4)} ₺</div>
                            <div className="text-[10px] opacity-75 mt-0.5">Kalan: {formatTL(kalan4)} ₺</div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setAsgariUstuSecim('1/3')}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              asgariUstuSecim === '1/3'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-stone-900 border-blue-200 dark:border-blue-800 hover:bg-blue-100/50 text-stone-800 dark:text-stone-200'
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase opacity-80">Yasal Üst Tavan</div>
                            <div className="text-xs font-extrabold">1/3 Kesinti (%33.3)</div>
                            <div className="font-mono font-black text-sm mt-0.5">{formatTL(kesinti3)} ₺</div>
                            <div className="text-[10px] opacity-75 mt-0.5">Kalan: {formatTL(kalan3)} ₺</div>
                          </button>
                        </div>

                        <div className="pt-2 border-t border-blue-200 dark:border-blue-800 flex justify-between items-baseline">
                          <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                            Uygulanacak Kesinti ({asgariUstuSecim}):
                          </span>
                          <span className="font-mono font-black text-xl text-blue-700 dark:text-blue-300">
                            {formatTL(aktifKesintiTutari)} TL
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-[11px] text-blue-800/80 dark:text-blue-300/80">
                          <span>Borçluya Kalan Tutar:</span>
                          <span className="font-mono font-bold text-xs">{formatTL(aktifKalanMaas)} TL</span>
                        </div>
                      </div>
                    )}

                    {/* Kopyala Butonu */}
                    <button
                      type="button"
                      onClick={handleCopyMaasSonuc}
                      className="w-full py-2.5 px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-750 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs"
                    >
                      {maasCopied ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span className="text-emerald-700 font-bold">Maaş Haczi Bilgisi Kopyalandı!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-stone-500" />
                          <span>Haciz Hesap Sonucunu Kopyala</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* 4. YASAL MEVZUAT BİLGİLENDİRME NOTU (Html dosyasındaki gibi) */}
                <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/60 space-y-1 text-[11px] text-stone-600 dark:text-stone-300">
                  <div className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    <span>📚 6183 S.K. Md. 71 &amp; İİK Md. 83 Yasal Dayanak:</span>
                  </div>
                  <p className="leading-relaxed">
                    6183 sayılı Kanun m. 71 uyarınca borçlunun maaş ve ücretleri kısmen haczedilebilir. Ancak haczolunacak miktar <strong>asgari ücreti aşmayan kısım için 1/10'dan az olamaz</strong>. Gelir asgari ücreti aştığında ise İİK Md. 83 uyarınca <strong>1/4 standart</strong>, 6183 Md. 71 uyarınca <strong>1/3 yasal üst sınır</strong> kabul edilir.
                  </p>
                  <div className="pt-1 text-[10px] text-stone-500 dark:text-stone-400 font-medium">
                    Aktif dikkate alınan asgari ücret: <span className="font-mono font-bold text-stone-700 dark:text-stone-300">{formatTL(asgariUcretNum)} TL</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 2. BANKA & MKK REHBERİ                                         */}
          {/* ============================================================== */}
          {currentTab === 'bankaTab' && (
            <div className="space-y-4">
              {/* Üst Kategori Sekmeleri (Tümü / Kamu / Özel / MKK) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBankCategory('all');
                    setBankSearch('');
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                    !isBankSearching && bankCategory === 'all'
                      ? 'bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-800 dark:border-slate-100 shadow-xs'
                      : 'hover:bg-slate-500/10'
                  }`}
                  style={
                    isBankSearching || bankCategory !== 'all'
                      ? { borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }
                      : undefined
                  }
                >
                  <span>Tümü</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/15 font-mono">
                    {bankCategoryCounts.all}
                  </span>
                </button>

                {(['kamu', 'ozel', 'mkk'] as BankCategory[]).map((catKey) => {
                  const meta = BANK_CATEGORY_META[catKey];
                  const isActive = !isBankSearching && bankCategory === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => {
                        setBankCategory(catKey);
                        setBankSearch('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                        isActive ? meta.activeTabClass : 'hover:bg-slate-500/10'
                      }`}
                      style={
                        !isActive
                          ? { borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }
                          : undefined
                      }
                    >
                      <span>{meta.label}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/15 font-mono">
                        {bankCategoryCounts[catKey]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Arama ve Yönetim Araç Çubuğu */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Tüm kategorilerde ara (banka, MKK, VKN, DETSİS, KEP)..."
                    className="form-control-custom pl-9 pr-8"
                  />
                  {isBankSearching && (
                    <button
                      type="button"
                      onClick={() => setBankSearch('')}
                      className="absolute right-2.5 top-2.5 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      title="Aramayı temizle"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingBankIdx(null);
                    setConfirmDeleteBankIdx(null);
                    setConfirmResetBanks(false);
                    if (!isAddingBank) {
                      setNewBankForm((prev) => ({
                        ...prev,
                        cat: bankCategory !== 'all' ? bankCategory : 'ozel',
                      }));
                    }
                    setIsAddingBank(!isAddingBank);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Yeni Ekle</span>
                </button>

                {!confirmResetBanks ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetBanks(true)}
                    className="px-3 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-slate-500/10 transition-colors shrink-0"
                    style={{ borderColor: 'var(--border-primary)', color: 'var(--text-secondary)' }}
                    title="Varsayılan listeye geri dön"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Varsayılana Sıfırla</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200">
                    <span className="text-[11px] font-bold">Sıfırlansın mı?</span>
                    <button
                      type="button"
                      onClick={handleResetBanksToDefault}
                      className="px-2 py-1 rounded-lg bg-amber-600 text-white font-bold text-[10px] hover:bg-amber-700 cursor-pointer"
                    >
                      Evet
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetBanks(false)}
                      className="px-2 py-1 rounded-lg bg-slate-500/20 font-bold text-[10px] hover:bg-slate-500/30 cursor-pointer"
                    >
                      Vazgeç
                    </button>
                  </div>
                )}
              </div>

              {/* Global Arama Bilgi Şeridi */}
              {isBankSearching && (
                <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-800 dark:text-sky-200 text-[11px] font-semibold flex items-center justify-between gap-2">
                  <span>
                    Arama <strong>tüm kategorilerde</strong> (Kamu, Özel ve MKK) yapılıyor —{' '}
                    <strong>{filteredBanksWithIdx.length}</strong> kayıt bulundu
                  </span>
                  <button
                    type="button"
                    onClick={() => setBankSearch('')}
                    className="text-[10px] font-bold underline cursor-pointer shrink-0"
                  >
                    Temizle
                  </button>
                </div>
              )}

              {/* Kaydetme Bildirimi */}
              {bankFeedbackMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in duration-150">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{bankFeedbackMsg}</span>
                </div>
              )}

              {/* Yeni Kayıt Ekleme Formu */}
              {isAddingBank && (
                <form
                  onSubmit={handleAddNewBank}
                  className="p-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/5 space-y-3 animate-in fade-in duration-150"
                >
                  <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
                    <span className="font-bold text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>Yeni Banka / MKK Kaydı Oluştur</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingBank(false)}
                      className="p-1 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Kategori *</label>
                      <select
                        value={newBankForm.cat || 'ozel'}
                        onChange={(e) =>
                          setNewBankForm({ ...newBankForm, cat: e.target.value as BankCategory })
                        }
                        className="form-control-custom text-xs font-bold"
                      >
                        <option value="kamu">Kamu Bankası</option>
                        <option value="ozel">Özel / Katılım</option>
                        <option value="mkk">MKK Kurumu</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Kurum / Banka Adı *</label>
                      <input
                        type="text"
                        required
                        value={newBankForm.n}
                        onChange={(e) => setNewBankForm({ ...newBankForm, n: e.target.value })}
                        placeholder="Banka veya MKK tam ünvanı"
                        className="form-control-custom text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">EFT / Kod</label>
                      <input
                        type="text"
                        value={newBankForm.c}
                        onChange={(e) => setNewBankForm({ ...newBankForm, c: e.target.value })}
                        placeholder="0000"
                        className="form-control-custom text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">VKN</label>
                      <input
                        type="text"
                        value={newBankForm.v}
                        onChange={(e) => setNewBankForm({ ...newBankForm, v: e.target.value })}
                        placeholder="Vergi Kimlik No"
                        className="form-control-custom text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">DETSİS Kodu</label>
                      <input
                        type="text"
                        value={newBankForm.d}
                        onChange={(e) => setNewBankForm({ ...newBankForm, d: e.target.value })}
                        placeholder="DETSİS No"
                        className="form-control-custom text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Telefon</label>
                      <input
                        type="text"
                        value={newBankForm.t}
                        onChange={(e) => setNewBankForm({ ...newBankForm, t: e.target.value })}
                        placeholder="0850 / 0212..."
                        className="form-control-custom text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">KEP Adresi</label>
                      <input
                        type="text"
                        value={newBankForm.k}
                        onChange={(e) => setNewBankForm({ ...newBankForm, k: e.target.value })}
                        placeholder="...@hs03.kep.tr"
                        className="form-control-custom text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Açıklama / Adres</label>
                      <input
                        type="text"
                        value={newBankForm.a}
                        onChange={(e) => setNewBankForm({ ...newBankForm, a: e.target.value })}
                        placeholder="Şehir / adres / not"
                        className="form-control-custom text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingBank(false)}
                      className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-500/10"
                      style={{ borderColor: 'var(--border-primary)' }}
                    >
                      İptal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Rehbere Kaydet</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Gruplanmış Banka & MKK Kartları Listesi */}
              <div className="space-y-4">
                {filteredBanksWithIdx.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl border text-slate-500 text-xs" style={{ borderColor: 'var(--border-primary)' }}>
                    Aramanızla eşleşen kayıt bulunamadı.
                  </div>
                ) : (
                  groupedBankSections.map((section) => {
                    const secMeta = BANK_CATEGORY_META[section.category];
                    return (
                      <div key={section.category} className="space-y-2.5">
                        {/* Grup Başlığı */}
                        <div className="flex items-center justify-between px-1 pt-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${secMeta.badgeClass}`}
                            >
                              {secMeta.label}
                            </span>
                            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                              {secMeta.sectionTitle}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-slate-400">
                            {section.items.length} kayıt
                          </span>
                        </div>

                        {section.items.map(({ bank: b, originalIdx, category }) => {
                          const isEditingThis = editingBankIdx === originalIdx;
                          const itemMeta = BANK_CATEGORY_META[category];

                          if (isEditingThis) {
                            return (
                              <form
                                key={`edit-${originalIdx}`}
                                onSubmit={handleSaveEditBank}
                                className="p-4 rounded-2xl border-2 border-indigo-500/50 space-y-3 animate-in fade-in duration-150"
                                style={{ backgroundColor: 'var(--bg-elevated)' }}
                              >
                                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-primary)' }}>
                                  <span className="font-bold text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                                    <Edit2 className="w-3.5 h-3.5" />
                                    <span>Kayıt Bilgilerini Düzenle</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingBankIdx(null)}
                                    className="p-1 rounded-lg hover:bg-slate-500/10 text-slate-400 cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Kategori</label>
                                    <select
                                      value={editingBankForm.cat || category}
                                      onChange={(e) =>
                                        setEditingBankForm({
                                          ...editingBankForm,
                                          cat: e.target.value as BankCategory,
                                        })
                                      }
                                      className="form-control-custom text-xs font-bold"
                                    >
                                      <option value="kamu">Kamu Bankası</option>
                                      <option value="ozel">Özel / Katılım</option>
                                      <option value="mkk">MKK Kurumu</option>
                                    </select>
                                  </div>
                                  <div className="sm:col-span-2">
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Kurum / Banka Adı *</label>
                                    <input
                                      type="text"
                                      required
                                      value={editingBankForm.n}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, n: e.target.value })}
                                      className="form-control-custom text-xs font-bold"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Banka Kodu</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.c}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, c: e.target.value })}
                                      className="form-control-custom text-xs font-mono"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">VKN</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.v}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, v: e.target.value })}
                                      className="form-control-custom text-xs font-mono"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">DETSİS</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.d}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, d: e.target.value })}
                                      className="form-control-custom text-xs font-mono"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Telefon</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.t}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, t: e.target.value })}
                                      className="form-control-custom text-xs font-mono"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">KEP Adresi</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.k}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, k: e.target.value })}
                                      className="form-control-custom text-xs font-mono"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Açıklama / Adres</label>
                                    <input
                                      type="text"
                                      value={editingBankForm.a}
                                      onChange={(e) => setEditingBankForm({ ...editingBankForm, a: e.target.value })}
                                      className="form-control-custom text-xs"
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingBankIdx(null)}
                                    className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-500/10"
                                    style={{ borderColor: 'var(--border-primary)' }}
                                  >
                                    Vazgeç
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    <span>Değişiklikleri Kaydet</span>
                                  </button>
                                </div>
                              </form>
                            );
                          }

                          return (
                            <div
                              key={`${b.c}-${originalIdx}`}
                              className="p-3.5 rounded-2xl border transition-all"
                              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-primary)' }}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${itemMeta.badgeClass}`}
                                  >
                                    {itemMeta.label}
                                  </span>
                                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                    {b.n}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {b.c && (
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-500/10 font-mono font-bold">
                                      Kod: {b.c}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditBank(originalIdx, b)}
                                    className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
                                    title="Bu kaydı düzenle"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  {confirmDeleteBankIdx === originalIdx ? (
                                    <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/30 rounded-lg px-1.5 py-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteBank(originalIdx)}
                                        className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer px-1"
                                      >
                                        Sil
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteBankIdx(null)}
                                        className="text-[10px] text-slate-500 hover:underline cursor-pointer px-1"
                                      >
                                        İptal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteBankIdx(originalIdx)}
                                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                                      title="Bu kaydı sil"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5 text-[11px]">
                                <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-500/5">
                                  <span className="text-slate-500">VKN:</span>
                                  <div className="flex items-center gap-1 font-mono font-bold">
                                    <span>{b.v || '—'}</span>
                                    {b.v && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(b.v, `vkn-${originalIdx}`)}
                                        className="p-1 hover:text-emerald-600 cursor-pointer"
                                        title="Kopyala"
                                      >
                                        {copiedKey === `vkn-${originalIdx}` ? (
                                          <Check className="w-3 h-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-500/5">
                                  <span className="text-slate-500">DETSİS:</span>
                                  <div className="flex items-center gap-1 font-mono font-bold">
                                    <span>{b.d || '—'}</span>
                                    {b.d && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(b.d, `detsis-${originalIdx}`)}
                                        className="p-1 hover:text-emerald-600 cursor-pointer"
                                        title="Kopyala"
                                      >
                                        {copiedKey === `detsis-${originalIdx}` ? (
                                          <Check className="w-3 h-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="mt-2 p-1.5 rounded-lg bg-slate-500/5 flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 shrink-0 mr-2">KEP Adresi:</span>
                                <div className="flex items-center gap-1 font-mono font-semibold truncate">
                                  <span className="truncate">{b.k || '—'}</span>
                                  {b.k && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(b.k, `kep-${originalIdx}`)}
                                      className="p-1 hover:text-emerald-600 cursor-pointer shrink-0"
                                      title="Kopyala"
                                    >
                                      {copiedKey === `kep-${originalIdx}` ? (
                                        <Check className="w-3 h-3 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {(b.t || b.a) && (
                                <div className="mt-2 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500" style={{ borderColor: 'var(--border-primary)' }}>
                                  {b.a && <span className="truncate max-w-full sm:max-w-[70%]" title={b.a}>📍 {b.a}</span>}
                                  {b.t && <span className="font-mono font-semibold shrink-0">📞 {b.t}</span>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 3. TEBLİGAT SÜRE HESAPLAMA                                      */}
          {/* ============================================================== */}
          {currentTab === 'tebligatTab' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border space-y-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-primary)' }}>
                <div className="font-bold text-sm text-sky-700 dark:text-sky-400 flex items-center gap-2">
                  <Send className="w-4 h-4" />
                  <span>Tebligat ve Yasal Süre Takibi (7201 s.K. 7/a &amp; 6183)</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTebligatTuru('elektronik')}
                    className={`p-2.5 rounded-xl border font-bold text-center transition-all ${
                      tebligatTuru === 'elektronik' ? 'bg-sky-600 text-white border-sky-600' : 'hover:bg-slate-500/10'
                    }`}
                  >
                    Elektronik Tebligat (UETS)
                    <span className="block text-[10px] font-normal opacity-80">+5 Gün Sonunda Tebliğ Sayılır</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTebligatTuru('fiziki')}
                    className={`p-2.5 rounded-xl border font-bold text-center transition-all ${
                      tebligatTuru === 'fiziki' ? 'bg-sky-600 text-white border-sky-600' : 'hover:bg-slate-500/10'
                    }`}
                  >
                    Fiziki Tebligat (Posta/Elden)
                    <span className="block text-[10px] font-normal opacity-80">Teslim Günü Tebliğ Sayılır</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold block mb-1">
                      {tebligatTuru === 'elektronik' ? 'UETS İleti Tarihi:' : 'Tebliğ / Teslim Tarihi:'}
                    </label>
                    <input
                      type="date"
                      value={tebligatTarihi}
                      onChange={(e) => setTebligatTarihi(e.target.value)}
                      className="form-control-custom font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold block mb-1">Yasal İtiraz / Ödeme Süresi (Gün):</label>
                    <select
                      value={sureGun}
                      onChange={(e) => setSureGun(Number(e.target.value))}
                      className="form-control-custom font-bold"
                    >
                      <option value={7}>7 Gün (Ödeme Emri İtiraz / Mal Bildirimi)</option>
                      <option value={15}>15 Gün (Standart İtiraz / Dava Açma)</option>
                      <option value={30}>30 Gün (Genel Başvuru / Uzlaşma)</option>
                      <option value={60}>60 Gün (İdari Yargı Dava Açma Süresi)</option>
                    </select>
                  </div>
                </div>

                {/* Sonuç Özeti ve Yasal Durum Uyarısı */}
                <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/50 space-y-3">
                  <div className="flex justify-between items-center text-sky-900 dark:text-sky-200 text-xs">
                    <span>Hukuken Tebliğ Edilmiş Sayılan Tarih:</span>
                    <span className="font-bold font-mono">{tebligatSonuc.tebligTarihi}</span>
                  </div>

                  <div className="flex justify-between items-center text-sky-900 dark:text-sky-200 border-t border-sky-200 dark:border-sky-900/50 pt-2 text-xs">
                    <span className="font-bold text-sm">Süre Sonu (Son İşlem Günü):</span>
                    <span className="font-mono font-black text-base text-sky-600 dark:text-sky-400">
                      {tebligatSonuc.sonGun}
                    </span>
                  </div>

                  {/* Süre Durumu ve Hukuki İşlem Yapılabilirlik Kartı */}
                  {tebligatSonuc.durum === 'doldu' && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-500/60 text-emerald-950 dark:text-emerald-100 space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <span>✅ SÜRE DOLDU — İŞLEM YAPILABİLİR!</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200">
                          {tebligatSonuc.gecenGun} Gün Önce Doldu
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-900/90 dark:text-emerald-200 leading-relaxed font-medium">
                        Tebliğ edilen belgenin kanuni bekleme ve itiraz süresi <strong>{tebligatSonuc.sonGun}</strong> mesai bitimi itibarıyla tamamlanmıştır. Haciz, icra takibi, tahsilat veya kesinleşme işlemlerine hukuken doğrudan başlanabilir.
                      </p>
                    </div>
                  )}

                  {tebligatSonuc.durum === 'bugun_son' && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500/60 text-amber-950 dark:text-amber-100 space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                          <span>⚠️ DİKKAT: BUGÜN SÜRENİN SON GÜNÜDÜR</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                          Bugün Son Gün
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900/90 dark:text-amber-200 leading-relaxed font-medium">
                        Borçlunun yasal süre hakkı bugün saat 23:59'a kadar (veya mesai sonuna kadar) devam etmektedir. Süre dolumu sonrası kesinleşme işlemleri <strong>yarından itibaren</strong> yapılabilir.
                      </p>
                    </div>
                  )}

                  {tebligatSonuc.durum === 'devam_ediyor' && (
                    <div className="p-3 rounded-lg bg-sky-100/70 dark:bg-sky-900/30 border border-sky-300 dark:border-sky-800 text-sky-950 dark:text-sky-200 space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                          <span>⏳ Yasal Süre Devam Ediyor</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-200 dark:bg-sky-800/80 text-sky-900 dark:text-sky-200">
                          {tebligatSonuc.kalanGun} Gün Kaldı
                        </span>
                      </div>
                      <p className="text-[11px] text-sky-900/90 dark:text-sky-200 leading-relaxed">
                        Yasal itiraz ve ödeme süresinin dolmasına henüz <strong>{tebligatSonuc.kalanGun} gün</strong> vardır. Süre <strong>{tebligatSonuc.sonGun}</strong> günü dolacaktır; bu tarihten önce işlem yapılamaz.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. BİLGİ PORTALI (YALNIZCA MEVZUAT, GENELGELER VE NOTLAR!)       */}
          {/* ============================================================== */}
          {currentTab === 'bilgiTab' && (
            <div className="space-y-4">
              {/* Bilgi Portalı Alt Sekmeleri */}
              <div className="flex items-center gap-1.5 flex-wrap border-b pb-2">
                <button
                  type="button"
                  onClick={() => setBilgiSubTab('2026-24')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                    bilgiSubTab === '2026-24' ? 'bg-teal-600 text-white shadow-xs' : 'bg-teal-500/10 text-teal-700 dark:text-teal-300'
                  }`}
                >
                  2026/24 Genelgesi (%18)
                </button>
                <button
                  type="button"
                  onClick={() => setBilgiSubTab('genelge')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                    bilgiSubTab === 'genelge' ? 'bg-amber-600 text-white' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  2024/12 &amp; 2026/15 Genelgeler
                </button>
                <button
                  type="button"
                  onClick={() => setBilgiSubTab('6183')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                    bilgiSubTab === '6183' ? 'bg-amber-600 text-white' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  6183 Sayılı Kanun
                </button>
                <button
                  type="button"
                  onClick={() => setBilgiSubTab('5510')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                    bilgiSubTab === '5510' ? 'bg-amber-600 text-white' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  5510 Sayılı Kanun
                </button>
                <button
                  type="button"
                  onClick={() => setBilgiSubTab('notlar')}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                    bilgiSubTab === 'notlar' ? 'bg-amber-600 text-white' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  📝 Kişisel Notlarım
                </button>
              </div>

              {bilgiSubTab !== 'notlar' ? (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      value={bilgiSearch}
                      onChange={(e) => setBilgiSearch(e.target.value)}
                      placeholder="Genelge 2026/24, %18 faiz, 48 ay, 18M/15M/13M yetki, haciz veya kanun maddesi ara..."
                      className="form-control-custom pl-9"
                    />
                  </div>

                  {bilgiSubTab === '2026-24' && !trimmedBilgiSearch && (
                    <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/30 text-xs space-y-1.5">
                      <div className="font-extrabold text-teal-900 dark:text-teal-200 flex items-center justify-between gap-2 flex-wrap">
                        <span>📢 SGK Genelge 2026/24 — %18 Tecil Faizi Uygulaması (03.12.2026)</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              document
                                .getElementById('knowledge-examples-section')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-2xs transition-colors cursor-pointer"
                          >
                            💡 Örneklere Git
                          </button>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-600 text-white font-bold">
                            Son Başvuru &amp; Peşinat: 01.02.2027
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-teal-500/20">
                          <span className="text-slate-500 block text-[10px]">Tecil Faizi</span>
                          <strong className="text-teal-700 dark:text-teal-300">Yıllık %18</strong>
                        </div>
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-teal-500/20">
                          <span className="text-slate-500 block text-[10px]">Belgesiz Azami</span>
                          <strong className="text-slate-800 dark:text-slate-100">48 Eşit Taksit</strong>
                        </div>
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-teal-500/20">
                          <span className="text-slate-500 block text-[10px]">Likidite ≤ 0,50</span>
                          <strong className="text-slate-800 dark:text-slate-100">Azami 72 Taksit</strong>
                        </div>
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-teal-500/20">
                          <span className="text-slate-500 block text-[10px]">Önceki Tecil</span>
                          <strong className="text-slate-800 dark:text-slate-100">+12 Ay / Oto %18</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {trimmedBilgiSearch && (
                    <div className="text-[11px] font-semibold text-slate-500 px-1">
                      Tüm mevzuat sekmelerinde <strong>{filteredKnowledge.length}</strong> sonuç bulundu:
                    </div>
                  )}

                  <div className="space-y-3">
                    {filteredKnowledge.length === 0 ? (
                      <div className="p-6 rounded-2xl border text-center text-xs text-slate-500" style={{ borderColor: 'var(--border-primary)' }}>
                        Aramanızla eşleşen mevzuat kaydı bulunamadı.
                      </div>
                    ) : (
                      filteredKnowledge.map((item) => {
                        const isExampleCard = item.id.includes('ornek');
                        const isFirstExampleCard = item.id === '2026-24-ikinci-bolum-ornekler';
                        return (
                          <React.Fragment key={item.id}>
                            {isFirstExampleCard && (
                              <div
                                id="knowledge-examples-section"
                                className="mt-6 mb-1 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-500/40 flex items-center justify-between gap-3 flex-wrap shadow-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="text-sm sm:text-base font-black tracking-tight text-amber-900 dark:text-amber-200 flex items-center gap-2">
                                    <span>📌 2026/24 GENELGESİ — UYGULAMA ÖRNEKLERİ</span>
                                  </div>
                                  <p className="text-[11px] font-medium text-amber-800/90 dark:text-amber-300/90">
                                    Karışıklığı önlemek için tüm senaryolar aşağıda 3 ayrı başlık altında toplanmıştır.
                                  </p>
                                </div>
                                <span className="text-[10px] px-2.5 py-1 rounded-full bg-amber-600 text-white font-extrabold tracking-wide shadow-2xs">
                                  3 Ayrı Örnek Seti
                                </span>
                              </div>
                            )}

                            <div
                              id={`knowledge-item-${item.id}`}
                              className={`p-4 rounded-2xl border space-y-2.5 ${
                                isExampleCard
                                  ? 'border-l-4 border-l-amber-500 border-amber-500/30 bg-amber-500/[0.04]'
                                  : ''
                              }`}
                              style={
                                isExampleCard
                                  ? undefined
                                  : { backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-primary)' }
                              }
                            >
                              <div className="flex items-start justify-between gap-2">
                                <h3
                                  className={`font-extrabold flex items-center gap-1.5 ${
                                    isExampleCard
                                      ? 'text-sm sm:text-[15px] text-amber-900 dark:text-amber-200'
                                      : 'text-sm text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  <span>{item.title}</span>
                                </h3>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 border ${
                                    isExampleCard
                                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35'
                                      : item.category === '2026-24'
                                        ? 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/25'
                                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                  }`}
                                >
                                  {isExampleCard
                                    ? '2026/24 Örnek'
                                    : item.category === '2026-24'
                                      ? '2026/24'
                                      : item.category === 'genelge'
                                        ? '2024/12 & 2026/15'
                                        : item.category === '6183'
                                          ? '6183 s.K.'
                                          : '5510 s.K.'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.summary}</p>
                              <div
                                className={`p-3.5 rounded-xl whitespace-pre-line border leading-relaxed ${
                                  isExampleCard
                                    ? 'bg-white/80 dark:bg-slate-900/70 font-sans text-xs border-amber-500/20 text-slate-800 dark:text-slate-200 leading-6'
                                    : 'bg-slate-500/5 font-mono text-[11px] border-slate-500/10 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {item.content}
                              </div>
                              <div className="flex flex-wrap gap-1 pt-1">
                                {item.tags.map((tag) => (
                                  <span key={tag} className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 font-medium">
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 dark:text-slate-200">
                      Kişisel Çalışma ve Mevzuat Notlarınız:
                    </label>
                    {notKaydedildi && (
                      <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Kaydedildi
                      </span>
                    )}
                  </div>
                  <textarea
                    value={kisiselNot}
                    onChange={(e) => saveNote(e.target.value)}
                    rows={12}
                    placeholder="Dosya numaraları, tecil notları, kurum içi uygulamalar ve hatırlatıcılarınızı buraya yazın. Tarayıcınızda otomatik ve güvenle saklanır..."
                    className="w-full p-3.5 rounded-2xl border font-sans text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-primary)' }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
