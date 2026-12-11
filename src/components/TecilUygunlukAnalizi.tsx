import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Layers,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ClipboardPaste,
  Calendar,
  FileCheck2,
  Sparkles,
  RotateCcw,
  FileUp,
  ArrowRight,
  Check,
  Compass,
  MessageCircle,
  X,
  HelpCircle,
  Play,
  Pause,
  AlertOctagon,
  Lightbulb,
  Film,
  Search,
  Volume2,
  VolumeX,
  Map as MapIcon,
  Navigation,
  UploadCloud,
  CheckSquare,
  Settings,
} from 'lucide-react';
import { formatTL } from '../utils/calculator';
import { extractTextFromPdf } from '../utils/pdfExtractor';
import { safeStorage } from '../utils/storage';

export interface DonemOzetItem {
  donem: string;
  genelToplam: number;
  primAsil: number;
  isIcra: boolean;
  isCariDonem: boolean;
  is7440?: boolean;
}

export interface GecmisTecilKaydi {
  id: string;
  tarih: string; // YYYY-MM-DD
  durum: 'devam' | 'kapandi' | 'bozuldu';
  borcOdendi: boolean;
  kaynakDosya?: string;
  detayNot?: string;
  sicilNo?: string;
  manuelKilit?: boolean;
}

export interface SicilDokumOzet {
  id: string;
  sicilNo: string;
  unvan: string;
  donemler: DonemOzetItem[];
  sourceName?: string;
  has7440?: boolean;
}

interface YuklenenPlanItem {
  id: string;
  fileName: string;
  rawText: string;
  parsed: ParsedTaksitAnalizi | null;
  durum: 'devam' | 'kapandi' | 'bozuldu';
  tarihISO: string;
  sicilNo?: string;
}

interface ParsedTaksitAnalizi {
  toplamTaksit: number;
  odenenTaksit: number;
  odenmemisTaksit: number;
  kalanVadesiGelmemis: number;
  ilkTarihISO: string | null;
  isPre20261203: boolean | null;
  parsedRowsCount: number;
  ayiriciYontemi?: 'bos_satir' | 'kismi_odeme' | 'durum_kelimesi' | 'tarih';
}

interface TecilUygunlukAnaliziProps {
  dokumDonemleri?: DonemOzetItem[];
  dokumSicilleri?: SicilDokumOzet[];
  guideMode?: GuideDemoMode;
  onSelectGuideMode?: (mode: GuideDemoMode) => void;
  useGlobalOverlays?: boolean;
}

type WizardStep = 1 | 2 | 3 | 4;

const normalizeDonemText = (raw: string): string | null => {
  const clean = raw.trim();
  const m1 = clean.match(/\b(19\d{2}|20\d{2})[\/\-.](0?[1-9]|1[0-2])\b/);
  if (m1) return `${m1[1]}/${m1[2].padStart(2, '0')}`;
  const m2 = clean.match(/\b(0?[1-9]|1[0-2])[\/\-.](19\d{2}|20\d{2})\b/);
  if (m2) return `${m2[2]}/${m2[1].padStart(2, '0')}`;
  return null;
};

const donemToSortNum = (donem: string): number => {
  const m = donem.match(/^(\d{4})\/(\d{2})$/);
  if (!m) return 0;
  return parseInt(m[1], 10) * 100 + parseInt(m[2], 10);
};

// 2026/12 priminin son ödeme günü 31.01.2027 -> tatil nedeniyle 01.02.2027 (2027 yılı kotası)
const getCariAyTakvimYili = (donem: string): number => {
  const m = donem.match(/^(\d{4})\/(\d{2})$/);
  if (!m) return new Date().getFullYear();
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  return mo === 12 ? y + 1 : y;
};

// Tecil / ödeme tarihinde vadesi geçmiş olabilecek en son prim dönemi (örn. 03.03.2026 -> 2026/01)
const getTecilOncesiMaxDonemNum = (tarihISO: string): number => {
  const m = tarihISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  let y = parseInt(m[1], 10);
  let mo = parseInt(m[2], 10) - 2;
  if (mo <= 0) {
    y -= 1;
    mo += 12;
  }
  return y * 100 + mo;
};

const formatSortNumToDonem = (num: number): string => {
  if (!num) return '';
  const y = Math.floor(num / 100);
  const m = num % 100;
  return `${y}/${String(m).padStart(2, '0')}`;
};

const parseTurkishDateISO = (raw: string): string | null => {
  const m = raw.match(/\b(0?[1-9]|[12]\d|3[01])[./-](0?[1-9]|1[0-2])[./-](20\d{2})\b/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

const extractFirstContentDateISO = (raw: string): string | null => {
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (/^(tarih\s*:|saat\s*:)/i.test(line)) continue;
    const d = parseTurkishDateISO(line);
    if (d) return d;
  }
  return null;
};

const parseTurkishMoney = (raw: string): number => {
  const cleaned = raw.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const val = parseFloat(cleaned);
  return isNaN(val) ? 0 : val;
};

// Sicil no / adres içindeki rakamlarla karışmadan dökümde 7440 yapılandırma / af yazısını algılar
const has7440YapilandirmaKeyword = (raw: string): boolean => {
  if (!raw) return false;
  const cleaned = raw
    .replace(/(?:İşyeri\s+)?Sicil\s*(?:No|Numarası|Sicili)?[^\n]*/gi, '')
    .replace(/Adres[^\n]*/gi, '');
  return (
    /(?:7440\s*(?:say[ıi]l[ıi]|sk|s\.?k\.?|kanun|yap[ıi]land[ıi]rma|tecil|taksit|af)|yap[ıi]land[ıi]rma\s*[:\-]?\s*7440|\b7440\b(?=\s*(?:\n|$|\t|yap|say|sk|kan|af)))/i.test(
      cleaned
    ) ||
    /\b(?:19\d{2}|20\d{2})[\/\-.](?:0?[1-9]|1[0-2])\b[^\n]*\b7440\b/i.test(cleaned)
  );
};

const extractPeriodsQuickFromText = (raw: string, force7440: boolean = false): DonemOzetItem[] => {
  if (!raw.trim()) return [];
  const has7440Block = force7440 || has7440YapilandirmaKeyword(raw);
  const lines = raw.split('\n');
  const map = new Map<string, DonemOzetItem>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const donemMatches = trimmed.match(/\b(?:19\d{2}|20\d{2})[\/\-.](?:0?[1-9]|1[0-2])\b/g);
    if (!donemMatches) continue;

    // Satırdaki para tutarları (son sütun genelde Genel Toplam, ilk pozitif tutar genelde Prim Aslı)
    const moneyTokens = trimmed.match(/\d{1,3}(?:\.\d{3})*,\d{2}/g) || [];
    const nums = moneyTokens.map(parseTurkishMoney);
    const genelToplam = nums.length > 0 ? nums[nums.length - 1] : 0;
    const primAsil = nums.length > 0 ? nums[0] : 0;
    const rowHas7440 = /\b7440\b/i.test(trimmed);

    for (const rawD of donemMatches) {
      const norm = normalizeDonemText(rawD);
      if (!norm) continue;
      const sortNum = donemToSortNum(norm);
      const is7440 = rowHas7440 || (has7440Block && sortNum > 0 && sortNum <= 202212);
      const prev = map.get(norm);
      if (prev) {
        prev.genelToplam = Math.round((prev.genelToplam + genelToplam) * 100) / 100;
        prev.primAsil = Math.round((prev.primAsil + primAsil) * 100) / 100;
        prev.is7440 = Boolean(prev.is7440 || is7440);
      } else {
        map.set(norm, {
          donem: norm,
          genelToplam: Math.round(genelToplam * 100) / 100,
          primAsil: Math.round(primAsil * 100) / 100,
          isIcra: false,
          isCariDonem: sortNum >= 202612,
          is7440,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => donemToSortNum(a.donem) - donemToSortNum(b.donem));
};

const extractSicilNoQuick = (raw: string): string => {
  const labeled = raw.match(/(?:İşyeri\s+)?Sicil\s*(?:No|Numarası|Sicili)?\s*[:\t-]?\s*([0-9\s-]{12,35})/i);
  if (labeled && labeled[1]) {
    const digits = labeled[1].replace(/\D/g, '');
    if (digits.length >= 10) return digits.slice(0, 29);
  }
  const fullMatch = raw.match(/(?:[1-4]\s+\d{4}\s+\d{2}\s+\d{2}\s+\d{6,8}\s+\d{3}\s+[\d-]{5}\s+\d{3}\s+\d{3}|\b\d{23,29}\b)/);
  if (fullMatch) {
    return fullMatch[0].replace(/\D/g, '').slice(0, 29);
  }
  return '';
};

const extractUnvanQuick = (raw: string): string => {
  const m = raw.match(/(?:^|\n)\s*(?:İşyeri\s+)?(?:Ünvan[ı]?|Unvan[ı]?|İşveren|Adı\s+Soyadı)\s*[:\t-]?\s*([^\n\r]+)/i);
  if (m && m[1]) {
    return m[1].replace(/sicilno\s*kopyala/gi, '').replace(/\s+/g, ' ').trim();
  }
  return '';
};

const formatSicilShort = (sicilNo: string): string => {
  const d = sicilNo.replace(/\D/g, '');
  if (!d) return '';
  if (d.length >= 20) {
    return `${d.slice(0, 1)}.${d.slice(1, 5)}…${d.slice(-6)}`;
  }
  return d;
};

const extractSicillerFromText = (raw: string, fileName?: string): SicilDokumOzet[] => {
  if (!raw.trim()) return [];
  const sanitized = raw
    .replace(/sicilno\s*kopyala/gi, '')
    .replace(/6183\s*[\/.]\s*48(?:\s*\.?\s*madde)?(?:\s+İCRADA)?/gi, '');

  const blocks = sanitized
    .split(/(?=(?:^|\n)\s*(?:(?:İşyeri\s+)?Sicil\s*(?:No|Numarası|Sicili)?\s*[:\t\n]|---+\s*(?:\d+\.\s*)?İŞYERİ))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 5);

  const list: SicilDokumOzet[] = [];
  blocks.forEach((block, idx) => {
    const blockHas7440 = has7440YapilandirmaKeyword(block);
    const donemler = extractPeriodsQuickFromText(block, blockHas7440);
    if (donemler.length === 0) return;
    const sicilNo = extractSicilNoQuick(block);
    const unvan = extractUnvanQuick(block);
    list.push({
      id: `sicil-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      sicilNo,
      unvan,
      donemler,
      sourceName: fileName,
      has7440: blockHas7440 || donemler.some((d) => d.is7440),
    });
  });

  if (list.length === 0) {
    const blockHas7440 = has7440YapilandirmaKeyword(sanitized);
    const donemler = extractPeriodsQuickFromText(sanitized, blockHas7440);
    if (donemler.length > 0) {
      list.push({
        id: `sicil-${Date.now()}-0-${Math.random().toString(36).slice(2, 6)}`,
        sicilNo: extractSicilNoQuick(sanitized),
        unvan: extractUnvanQuick(sanitized),
        donemler,
        sourceName: fileName,
        has7440: blockHas7440 || donemler.some((d) => d.is7440),
      });
    }
  }
  return list;
};

const parseTaksitPlaniText = (raw: string): ParsedTaksitAnalizi | null => {
  if (!raw.trim()) return null;
  const rawLines = raw.split('\n').map((l) => l.trim());
  const todayISO = new Date().toISOString().slice(0, 10);

  interface ParsedRowTemp {
    dateISO: string | null;
    lower: string;
    hasStatusWord: boolean;
    afterBlank: boolean;
    firstMoney: number;
  }

  const parsedRows: ParsedRowTemp[] = [];
  let blankSeenAfterRows = false;
  let splitDetectedByBlank = false;
  let splitIndexByBlank = -1;
  let earliestDate: string | null = null;
  let hesapTarihiISO: string | null = null;

  for (const line of rawLines) {
    // Boş satır (SGK Ödeme Planı'nda ödenmişler ile ödenmemişler arasındaki ayraç)
    if (!line || /^[-–—_\s\t|]+$/.test(line)) {
      if (parsedRows.length > 0 && !splitDetectedByBlank) {
        blankSeenAfterRows = true;
      }
      continue;
    }

    const lower = line.toLocaleLowerCase('tr-TR');

    // Hesap tarihi üst bilgisini yakala ama taksit satırı sanma: "(28/08/2026 Tarihi itibarıyla hesap edilmiştir.)"
    if (/itibarıyla\s*hesap\s*edilmiştir/i.test(lower)) {
      const d = parseTurkishDateISO(line);
      if (d) hesapTarihiISO = d;
      continue;
    }

    // Yazdırma üst bilgisi, tablo başlıkları ve sicil satırlarını atla
    if (
      /^(tarih\s*:|saat\s*:|ödeme\s*ay\b|ödeme\s*planına|sayfa\s*:|toplam\s*:)/i.test(lower) ||
      /taksit\s*tutar[ıi]|tecil\s*faiz[iı]|ödeme\s*günü/i.test(lower)
    ) {
      continue;
    }

    const dateISO = parseTurkishDateISO(line);
    const moneyTokens = line.match(/\d{1,3}(?:\.\d{3})*,\d{2}/g) || [];
    const hasAmount = moneyTokens.length > 0;
    const hasStatusWord =
      /(ödendi|tahsil\s*edildi|kapatıldı|ödenmedi|ödenmemiş|gecik|vadesi\s*geç|bekliyor|vadesi\s*gelmedi|açık|kısmen)/i.test(
        lower
      );

    // Gerçek taksit satırı: (Tarih + Tutar) veya (Durum kelimesi + (Tutar veya Tarih)) içermeli
    if (!((dateISO && hasAmount) || (hasStatusWord && (hasAmount || dateISO)))) {
      continue;
    }

    if (blankSeenAfterRows && !splitDetectedByBlank) {
      splitDetectedByBlank = true;
      splitIndexByBlank = parsedRows.length - 1;
    }

    if (dateISO && (!earliestDate || dateISO < earliestDate)) {
      earliestDate = dateISO;
    }

    parsedRows.push({
      dateISO,
      lower,
      hasStatusWord,
      afterBlank: splitDetectedByBlank,
      firstMoney: moneyTokens[0] ? parseTurkishMoney(moneyTokens[0]) : 0,
    });
  }

  if (parsedRows.length === 0) return null;

  const anyStatusWord = parsedRows.some((r) => r.hasStatusWord);

  // Eğer kopyala-yapıştır nedeniyle boş satır kaybolduysa ama ardışık 2 satırın asıl tutarları toplamı
  // planın normal aylık taksit aslına eşitse (kısmi ödeme bölünmesi: örn. 41.487,26 + 824.571,68 = 866.058,94),
  // SGK ödeme planında ödenen/ödenmeyen sınırını buradan yakala.
  let splitIndexByPartial = -1;
  if (!splitDetectedByBlank && !anyStatusWord && parsedRows.length >= 4) {
    const freqMap = new Map<number, number>();
    parsedRows.forEach((r) => {
      if (r.firstMoney > 0) {
        const rounded = Math.round(r.firstMoney * 100);
        freqMap.set(rounded, (freqMap.get(rounded) || 0) + 1);
      }
    });
    let recurringAsilCents = 0;
    let maxCount = 0;
    freqMap.forEach((cnt, cents) => {
      if (cnt >= 2 && cnt > maxCount) {
        maxCount = cnt;
        recurringAsilCents = cents;
      }
    });
    const recurringAsil = recurringAsilCents / 100;
    if (recurringAsil > 0) {
      for (let i = 0; i < parsedRows.length - 1; i++) {
        const a = parsedRows[i].firstMoney;
        const b = parsedRows[i + 1].firstMoney;
        if (
          a > 0 &&
          b > 0 &&
          Math.abs(a - recurringAsil) > 1 &&
          Math.abs(b - recurringAsil) > 1 &&
          Math.abs(a + b - recurringAsil) <= 1.5
        ) {
          splitIndexByPartial = i;
          break;
        }
      }
    }
  }

  const effectiveSplitIndex = splitDetectedByBlank ? splitIndexByBlank : splitIndexByPartial;
  let odenenTaksit = 0;
  let odenmemisTaksit = 0;
  let vadesiGelmemis = 0;

  parsedRows.forEach((r, idx) => {
    if (r.hasStatusWord) {
      if (/(ödenmedi|ödenmemiş|gecik|vadesi\s*geç|kısmen)/i.test(r.lower)) {
        odenmemisTaksit++;
      } else if (/(ödendi|tahsil\s*edildi|kapatıldı)/i.test(r.lower)) {
        odenenTaksit++;
      } else {
        vadesiGelmemis++;
      }
      return;
    }

    if (effectiveSplitIndex >= 0) {
      if (idx <= effectiveSplitIndex) {
        // SGK Ödeme Planı'nda boş satırın üstündekiler ÖDENDİ
        odenenTaksit++;
      } else if (r.dateISO && r.dateISO < todayISO) {
        // Boş satırın altında olup vadesi geçmişler ÖDENMEMİŞ
        odenmemisTaksit++;
      } else {
        vadesiGelmemis++;
      }
      return;
    }

    // Ne boş satır ne de durum kelimesi varsa vade tarihini bugünle karşılaştır
    if (r.dateISO) {
      if (r.dateISO < todayISO) {
        odenmemisTaksit++;
      } else {
        vadesiGelmemis++;
      }
    }
  });

  const planBaslangic = earliestDate || hesapTarihiISO;
  const ayiriciYontemi: ParsedTaksitAnalizi['ayiriciYontemi'] = anyStatusWord
    ? 'durum_kelimesi'
    : splitDetectedByBlank
    ? 'bos_satir'
    : splitIndexByPartial >= 0
    ? 'kismi_odeme'
    : 'tarih';

  return {
    toplamTaksit: parsedRows.length,
    odenenTaksit,
    odenmemisTaksit,
    kalanVadesiGelmemis: vadesiGelmemis + odenmemisTaksit,
    ilkTarihISO: planBaslangic,
    isPre20261203: planBaslangic ? planBaslangic < '2026-12-03' : null,
    parsedRowsCount: parsedRows.length,
    ayiriciYontemi,
  };
};

interface ParsedGecmisPdfSonucu {
  belgeTuru: '88_cikis' | 'taksit_plani' | 'genel';
  tarihISO: string;
  durum: 'devam' | 'kapandi' | 'bozuldu';
  borcOdendi: boolean;
  makbuzSayisi: number;
  toplamTahsilat: number;
  detayNot: string;
  uyariNotu: string;
}

const parseGecmisPdfBelgesi = (raw: string, fileName: string): ParsedGecmisPdfSonucu | null => {
  if (!raw.trim()) return null;
  const lowerText = raw.toLocaleLowerCase('tr-TR');
  const lowerName = fileName.toLocaleLowerCase('tr-TR');
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1) "Bozulan Takside Ait Tahsilatların 88 Çıkış İşlemi" (Makbuz Bilgileri | Ödeme Tarihi | Tutar)
  const is88Cikis =
    /(makbuz\s*bilgileri|88\s*[çc]ık[ıi][şs]|bozulan\s*takside\s*ait|tahsilatlar[ıi]n)/i.test(
      `${lowerText} ${lowerName}`
    );

  if (is88Cikis) {
    const odemeTarihleri: string[] = [];
    let toplamTahsilat = 0;
    let makbuzSayisi = 0;

    for (const line of lines) {
      // Yazdırma üst bilgisini (Tarih: 07.12.2026 / Saat: 16:48:18) kesinlikle makbuz sanma
      if (/^(tarih\s*:|saat\s*:|makbuz\s+bilgileri)/i.test(line)) continue;
      const moneyMatches = line.match(/\d{1,3}(?:\.\d{3})*,\d{2}/g);
      const dateMatches = line.match(/\b(0?[1-9]|[12]\d|3[01])[./-](0?[1-9]|1[0-2])[./-](20\d{2})\b/g);
      if (moneyMatches && moneyMatches.length > 0 && dateMatches && dateMatches.length > 0) {
        makbuzSayisi++;
        const sonTutar = parseTurkishMoney(moneyMatches[moneyMatches.length - 1]);
        toplamTahsilat = Math.round((toplamTahsilat + sonTutar) * 100) / 100;
        const iso = parseTurkishDateISO(dateMatches[dateMatches.length - 1]);
        if (iso) odemeTarihleri.push(iso);
      }
    }

    odemeTarihleri.sort();
    const tarihISO = odemeTarihleri[0] || new Date().toISOString().slice(0, 10);
    const [yy, mm, dd] = tarihISO.split('-');
    const trTarih = yy ? `${dd}.${mm}.${yy}` : tarihISO;

    return {
      belgeTuru: '88_cikis',
      tarihISO,
      durum: 'bozuldu',
      borcOdendi: false,
      makbuzSayisi,
      toplamTahsilat,
      detayNot:
        makbuzSayisi > 0
          ? `88 Çıkış • ${makbuzSayisi} makbuz (1 başvuru) • ${formatTL(toplamTahsilat)} ₺`
          : 'Bozulan Taksit (88 Çıkış)',
      uyariNotu:
        makbuzSayisi > 0
          ? `📄 "${fileName}" okundu: ${trTarih} tarihli ${makbuzSayisi} makbuz (${formatTL(toplamTahsilat)} ₺). Aynı tarihteki Prim/İSP/İPC kayıtları tek tecil başvurusu (1 adet) olarak sayılır ve 1. Adımdaki dökümle otomatik çapraz kontrol edilir.`
          : `📄 "${fileName}" bozulan taksit belgesi olarak eklendi; lütfen tarihi ve "Borç Ödendi mi?" bilgisini kontrol edin.`,
    };
  }

  // 2) Taksit Ödeme Planı veya Genel Tecil Çıktısı
  const parsedPlan = parseTaksitPlaniText(raw);
  const explicitBroken = /(bozuldu|bozulmuş|iptal|feshed|ihlal|88\s*[çc]ık)/i.test(
    `${lowerText} ${lowerName}`
  );
  const explicitClosed = /(tamamlandı|kapandı|borcu\s*yoktur)/i.test(lowerText);

  let durum: 'devam' | 'kapandi' | 'bozuldu' = 'bozuldu';
  if (explicitBroken || (parsedPlan && parsedPlan.odenmemisTaksit >= 4)) {
    durum = 'bozuldu';
  } else if (
    explicitClosed ||
    (parsedPlan &&
      parsedPlan.kalanVadesiGelmemis === 0 &&
      parsedPlan.odenmemisTaksit === 0 &&
      parsedPlan.odenenTaksit > 0)
  ) {
    durum = 'kapandi';
  } else if (parsedPlan && parsedPlan.odenmemisTaksit < 4) {
    durum = 'devam';
  }

  // Yazdırma tarihi dışındaki ilk tarih
  const firstContentDate = parsedPlan?.ilkTarihISO || extractFirstContentDateISO(raw);

  const tarihISO = firstContentDate || new Date().toISOString().slice(0, 10);
  return {
    belgeTuru: parsedPlan ? 'taksit_plani' : 'genel',
    tarihISO,
    durum,
    borcOdendi: durum === 'kapandi',
    makbuzSayisi: parsedPlan?.parsedRowsCount || 0,
    toplamTahsilat: 0,
    detayNot: parsedPlan ? `${parsedPlan.parsedRowsCount} taksit satırı` : 'PDF Kaydı',
    uyariNotu: `📄 "${fileName}" okundu ve geçmiş tecil listesine eklendi. Lütfen "Borç Ödendi mi?" ve tarih alanını kontrol edin.`,
  };
};

export type GuideDemoMode =
  | 'off'
  | 'classic'
  | 'spotlight'
  | 'floating'
  | 'mismatch'
  | 'tooltip'
  | 'animated_strip'
  | 'smart_dropbox'
  | 'yesno_flow'
  | 'sgk_map'
  | 'gps_pulse'
  | 'voice_guide';

export const GUIDE_MODE_OPTIONS: {
  id: GuideDemoMode;
  shortLabel: string;
  title: string;
  desc: string;
}[] = [
  {
    id: 'gps_pulse',
    shortLabel: 'GPS + Parlama',
    title: 'GPS Satırı + Buton Parlaması',
    desc: 'Üstte tek satır ve sıradaki gerçek butonu parlatır',
  },
  {
    id: 'off',
    shortLabel: 'Kapalı',
    title: 'Asistanı Kapat (Sade Mod)',
    desc: 'Yalnızca ana formları sade şekilde gösterir',
  },
];

type DetectedDocumentKind = 'donem_dokumu' | 'odeme_plani' | '88_cikis' | 'unknown';

interface DocMismatchWarning {
  fileName: string;
  uploadedInStep: WizardStep;
  detectedKind: DetectedDocumentKind;
  targetStep: WizardStep;
  title: string;
  message: string;
  isDemo?: boolean;
}

const detectDocumentKind = (rawText: string, fileName: string): DetectedDocumentKind => {
  const lower = rawText.toLocaleLowerCase('tr-TR');
  const fLower = fileName.toLocaleLowerCase('tr-TR');

  const is88Cikis =
    /(88\s*[çc]ıkı[şs]|bozulan\s*takside\s*ait|tahsilatların\s*88|mahsup\s*listesi)/i.test(lower) ||
    /(88|bozul)/i.test(fLower);

  const parsedPlan = parseTaksitPlaniText(rawText);
  const hasPlanKeywords =
    /(ödeme\s*planı|taksit\s*ödeme\s*plan|taksit\s*planı|taksit\s*no|vade\s*tarihi|peşinat|kalan\s*taksit)/i.test(
      lower
    ) || /(plan|taksit|odeme)/i.test(fLower);

  const parsedPeriods = extractPeriodsQuickFromText(rawText);
  const hasDokumKeywords =
    /(dönem\s*borç\s*döküm|işveren\s*borç\s*döküm|borç\s*dökümü|prim\s*aslı|gecikme\s*zam|işsizlik\s*sigortas)/i.test(
      lower
    ) || /(döküm|dokum|borc|borç)/i.test(fLower);

  if (is88Cikis) return '88_cikis';
  if (parsedPlan && parsedPlan.parsedRowsCount >= 2 && (hasPlanKeywords || parsedPeriods.length < 3)) {
    return 'odeme_plani';
  }
  if (hasPlanKeywords && parsedPeriods.length < 2) return 'odeme_plani';
  if (parsedPeriods.length >= 2 || hasDokumKeywords) return 'donem_dokumu';
  return 'unknown';
};

interface SpotlightStop {
  step: WizardStep;
  targetId: string;
  title: string;
  body: string;
}

const SPOTLIGHT_STOPS: SpotlightStop[] = [
  {
    step: 1,
    targetId: 'step1-upload',
    title: '1 / 4 • Dönem Borç Dökümünü Seçin',
    body: 'İşyerinize ait 1 veya birden fazla Dönem Borç Dökümü PDF\'ini tek seferde veya peş peşe buradan yükleyin.',
  },
  {
    step: 1,
    targetId: 'step1-next',
    title: '2 / 4 • 2. Adıma Geçiş Yapın',
    body: 'Tüm siciller listelendikten sonra sağ alttaki bu butonla Taksit Planı kontrolüne geçebilirsiniz.',
  },
  {
    step: 2,
    targetId: 'step2-upload',
    title: '3 / 4 • Taksit Ödeme Planı Yükleyin',
    body: 'Ödeme planı PDF\'inizi buraya atın (sistem boş satır ayracıyla ödenenleri ayırır) veya aktif teciliniz yoksa "Aktif Planım Yok"a basın.',
  },
  {
    step: 3,
    targetId: 'step3-finish',
    title: '4 / 4 • Tek Tıkla Kararı Görün',
    body: 'Son 3 yılda başka bozulan tecil yoksa doğrudan bu yeşil butona tıklayarak net sonucu görüntüleyin.',
  },
];

export const TecilUygunlukAnalizi: React.FC<TecilUygunlukAnaliziProps> = ({
  dokumDonemleri = [],
  dokumSicilleri = [],
  guideMode: controlledGuideMode,
  onSelectGuideMode,
  useGlobalOverlays = false,
}) => {
  const GUIDE_MODE_STORAGE_KEY = 'sgk_tecil_guide_mode';

  const [isOpen, setIsOpen] = useState(true);
  const [activeStep, setActiveStep] = useState<WizardStep>(1);
  const [stepDirection, setStepDirection] = useState<'forward' | 'back'>('forward');
  const [transitionBanner, setTransitionBanner] = useState<string>('');
  const [internalGuideMode, setInternalGuideMode] = useState<GuideDemoMode>(() => {
    const saved = safeStorage.getItem(GUIDE_MODE_STORAGE_KEY, 'gps_pulse') as GuideDemoMode;
    return GUIDE_MODE_OPTIONS.some((o) => o.id === saved) ? saved : 'gps_pulse';
  });
  const guideMode: GuideDemoMode = controlledGuideMode ?? internalGuideMode;
  const prevGuideModeRef = useRef<GuideDemoMode>(guideMode);
  const showGuideBubble = guideMode === 'classic';
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [localSpotlightOpen, setLocalSpotlightOpen] = useState(false);
  const [spotlightRect, setSpotlightRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const [floatingMinimized, setFloatingMinimized] = useState(false);
  const [docMismatchWarning, setDocMismatchWarning] = useState<DocMismatchWarning | null>(null);
  const [openTooltipId, setOpenTooltipId] = useState<string | null>(null);
  const [stripFrameIndex, setStripFrameIndex] = useState(0);
  const [stripPlaying, setStripPlaying] = useState(true);

  // Yeni 5 Mod State'leri (6..10)
  const [smartDropboxLoading, setSmartDropboxLoading] = useState(false);
  const [smartDropboxDragOver, setSmartDropboxDragOver] = useState(false);
  const [smartDropboxResults, setSmartDropboxResults] = useState<
    { fileName: string; kind: DetectedDocumentKind; summary: string }[]
  >([]);
  const smartDropboxInputRef = useRef<HTMLInputElement>(null);
  const [yesNoStep, setYesNoStep] = useState<1 | 2 | 3>(1);
  const [sgkMapTab, setSgkMapTab] = useState<'dokum' | 'plan' | 'cikis'>('dokum');
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [voiceCaption, setVoiceCaption] = useState('');

  // Adım 1 State: Doğrudan bu sihirbazda yüklenen/yapıştırılan Dönem Borç Dökümü (Çoklu Sicil Destekli)
  const [step1RawText, setStep1RawText] = useState('');
  const [step1PdfLoading, setStep1PdfLoading] = useState(false);
  const [yuklenenSiciller, setYuklenenSiciller] = useState<SicilDokumOzet[]>([]);
  const [forced7440Ids, setForced7440Ids] = useState<Record<string, boolean>>({});
  const [selectedResultSicilId, setSelectedResultSicilId] = useState<string>('all');
  const [step1Note, setStep1Note] = useState('');
  const step1PdfInputRef = useRef<HTMLInputElement>(null);

  // Adım 2 State: Aktif / Eski Taksit Planları
  const [taksitPlanRaw, setTaksitPlanRaw] = useState('');
  const [manuelOdenmemis, setManuelOdenmemis] = useState<string>('');
  const [manuelKalanTaksit, setManuelKalanTaksit] = useState<string>('');
  const [manuelPre20261203, setManuelPre20261203] = useState<'oto' | 'evet' | 'hayir'>('oto');
  const [aktifPlanYok, setAktifPlanYok] = useState(false);
  const [planAnalizNotu, setPlanAnalizNotu] = useState<string>('');
  const [yuklenenPlanlar, setYuklenenPlanlar] = useState<YuklenenPlanItem[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [planPdfLoading, setPlanPdfLoading] = useState(false);
  const planPdfInputRef = useRef<HTMLInputElement>(null);

  // Adım 3 State: Geçmiş Tecil Başvuruları
  const [gecmisKayitlar, setGecmisKayitlar] = useState<GecmisTecilKaydi[]>([]);
  const [yeniTarih, setYeniTarih] = useState('');
  const [yeniDurum, setYeniDurum] = useState<'devam' | 'kapandi' | 'bozuldu'>('bozuldu');
  const [yeniBorcOdendi, setYeniBorcOdendi] = useState<boolean>(false);
  const [step3PdfLoading, setStep3PdfLoading] = useState(false);
  const [step3PdfNote, setStep3PdfNote] = useState('');
  const step3PdfInputRef = useRef<HTMLInputElement>(null);

  const autoAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const goToStep = (next: WizardStep) => {
    if (autoAdvanceTimerRef.current) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setTransitionBanner('');
    setStepDirection(next >= activeStep ? 'forward' : 'back');
    setActiveStep(next);
  };

  // Seçili rehber moduna geçerken yardımcı state'leri hazırla
  const speakTurkish = (text: string) => {
    setVoiceCaption(text);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'tr-TR';
      utter.rate = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
      if (trVoice) utter.voice = trVoice;
      utter.onstart = () => setVoiceSpeaking(true);
      utter.onend = () => setVoiceSpeaking(false);
      utter.onerror = () => setVoiceSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceSpeaking(false);
    }
  };

  const stopTurkishVoice = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setVoiceSpeaking(false);
  };

  const setGuideMode = (nextMode: GuideDemoMode) => {
    if (onSelectGuideMode) {
      onSelectGuideMode(nextMode);
    } else {
      setInternalGuideMode(nextMode);
      safeStorage.setItem(GUIDE_MODE_STORAGE_KEY, nextMode);
    }
  };

  const applyGuideModeEffects = (nextMode: GuideDemoMode) => {
    if (nextMode !== 'spotlight') {
      setLocalSpotlightOpen(false);
    }
    if (nextMode === 'spotlight') {
      setIsOpen(true);
      setSpotlightIndex(0);
      if (!useGlobalOverlays) {
        const firstStop = SPOTLIGHT_STOPS[0];
        if (firstStop && activeStep !== firstStop.step) {
          goToStep(firstStop.step);
        }
      }
    } else if (nextMode === 'floating') {
      setFloatingMinimized(false);
    } else if (nextMode === 'tooltip') {
      const defaultTipByStep: Record<WizardStep, string> = {
        1: 'tip-step1-upload',
        2: 'tip-step2-upload',
        3: 'tip-step3-upload',
        4: 'tip-step4-rules',
      };
      setOpenTooltipId(defaultTipByStep[activeStep]);
    } else if (nextMode === 'animated_strip') {
      setStripFrameIndex(0);
      setStripPlaying(true);
    } else if (nextMode === 'yesno_flow') {
      setYesNoStep(1);
    } else if (nextMode === 'sgk_map') {
      setSgkMapTab(activeStep === 2 ? 'plan' : activeStep === 3 ? 'cikis' : 'dokum');
    } else if (nextMode === 'voice_guide' && !useGlobalOverlays) {
      const voiceByStep: Record<WizardStep, string> = {
        1: 'Birinci adımdasınız. İşyerinize ait dönem borç dökümü PDF dosyalarını seçin veya yapıştırın.',
        2: 'İkinci adımdasınız. Aktif taksit ödeme planınız varsa yükleyin, yoksa aktif planım yok butonuna tıklayın.',
        3: 'Üçüncü adımdasınız. Son üç yılda bozulan başka teciliniz yoksa analizi tamamla butonuna basın.',
        4: 'Analiz tamamlandı. En üstte ana tecil kararınızı, altında ise cari ay ve dönem detaylarını görebilirsiniz.',
      };
      speakTurkish(voiceByStep[activeStep]);
    }
  };

  // Mod 1: Odaklı Işıklı Tur (Spotlight) hedef koordinat takibi
  useEffect(() => {
    const spotlightVisible = guideMode === 'spotlight' && (!useGlobalOverlays || localSpotlightOpen);
    if (!spotlightVisible || !isOpen) {
      setSpotlightRect(null);
      return;
    }
    const stop = SPOTLIGHT_STOPS[spotlightIndex] || SPOTLIGHT_STOPS[0];
    if (!stop) return;

    if (activeStep !== stop.step) {
      setStepDirection(stop.step >= activeStep ? 'forward' : 'back');
      setActiveStep(stop.step);
    }

    const measureTarget = (shouldScroll: boolean) => {
      const el = document.querySelector(`[data-spotlight-id="${stop.targetId}"]`) as HTMLElement | null;
      if (!el) return;
      if (shouldScroll) {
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

    const t1 = window.setTimeout(() => measureTarget(true), 120);
    const t2 = window.setTimeout(() => measureTarget(false), 450);

    const onViewportChange = () => measureTarget(false);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [guideMode, spotlightIndex, activeStep, isOpen, useGlobalOverlays, localSpotlightOpen]);

  // Mod 5: 3 Kareli Mini Animasyon Otomatik Akışı
  useEffect(() => {
    if (guideMode !== 'animated_strip' || !stripPlaying || !isOpen) return;
    const timer = window.setInterval(() => {
      setStripFrameIndex((prev) => (prev + 1) % 3);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [guideMode, stripPlaying, isOpen]);

  useEffect(() => {
    if (guideMode === 'animated_strip') {
      setStripFrameIndex(0);
    } else if (guideMode === 'tooltip') {
      const map: Record<WizardStep, string> = {
        1: 'tip-step1-upload',
        2: 'tip-step2-upload',
        3: 'tip-step3-upload',
        4: 'tip-step4-rules',
      };
      setOpenTooltipId(map[activeStep]);
    } else if (guideMode === 'sgk_map') {
      setSgkMapTab(activeStep === 2 ? 'plan' : activeStep === 3 ? 'cikis' : 'dokum');
    } else if (guideMode === 'voice_guide' && isOpen) {
      const voiceByStep: Record<WizardStep, string> = {
        1: 'Birinci adımdasınız. İşyerinize ait dönem borç dökümü PDF dosyalarını seçin veya yapıştırın.',
        2: 'İkinci adımdasınız. Aktif taksit ödeme planınız varsa yükleyin, yoksa aktif planım yok butonuna tıklayın.',
        3: 'Üçüncü adımdasınız. Son üç yılda bozulan başka teciliniz yoksa analizi tamamla butonuna basın.',
        4: 'Analiz tamamlandı. En üstte ana tecil kararınızı, altında cari ay ve dönem detaylarını görebilirsiniz.',
      };
      speakTurkish(voiceByStep[activeStep]);
    }
  }, [activeStep, guideMode, isOpen]);

  useEffect(() => {
    const prev = prevGuideModeRef.current;
    if (prev !== guideMode) {
      if (prev === 'voice_guide') {
        stopTurkishVoice();
      }
      applyGuideModeEffects(guideMode);
      prevGuideModeRef.current = guideMode;
    }
  }, [guideMode]);

  useEffect(() => {
    return () => stopTurkishVoice();
  }, []);

  // Üst panelden veya Step 1'den gelen tüm sicil listesi (7440 af kapsamı ≤2022/12 işaretli)
  const aktifSiciller: SicilDokumOzet[] = useMemo(() => {
    const rawList: SicilDokumOzet[] =
      yuklenenSiciller.length > 0
        ? yuklenenSiciller
        : dokumSicilleri.length > 0
        ? dokumSicilleri
        : dokumDonemleri.length > 0
        ? [
            {
              id: 'panel-merged',
              sicilNo: '',
              unvan: 'Dönem Borç Dökümü Paneli',
              donemler: dokumDonemleri,
              has7440: dokumDonemleri.some((d) => d.is7440),
            },
          ]
        : [];

    return rawList.map((s) => {
      const auto7440 = Boolean(s.has7440 || s.donemler.some((d) => d.is7440));
      const active7440 = forced7440Ids[s.id] !== undefined ? forced7440Ids[s.id] : auto7440;
      return {
        ...s,
        has7440: active7440,
        donemler: s.donemler.map((d) => ({
          ...d,
          is7440: active7440 ? Boolean(d.is7440 || donemToSortNum(d.donem) <= 202212) : false,
        })),
      };
    });
  }, [yuklenenSiciller, dokumSicilleri, dokumDonemleri, forced7440Ids]);

  const handleToggleSicil7440 = (sicilId: string, currentVal: boolean) => {
    setForced7440Ids((prev) => ({ ...prev, [sicilId]: !currentVal }));
  };

  const seciliSicilNesnesi = useMemo(() => {
    if (selectedResultSicilId === 'all') return null;
    return aktifSiciller.find((s) => s.id === selectedResultSicilId) || null;
  }, [aktifSiciller, selectedResultSicilId]);

  // 7440 yapılandırması olan sicillerde ≤2022/12 borçları tecile dahil edilmez;
  // yalnızca yapılandırma sonrası dönemler (2023/01+) hesaplamaya girer.
  const aktifDonemListesi: DonemOzetItem[] = useMemo(() => {
    if (seciliSicilNesnesi) {
      return [...seciliSicilNesnesi.donemler].sort(
        (a, b) => donemToSortNum(a.donem) - donemToSortNum(b.donem)
      );
    }
    if (aktifSiciller.length > 0) {
      const mergedMap = new Map<string, DonemOzetItem>();
      aktifSiciller.forEach((s) => {
        s.donemler.forEach((d) => {
          const prev = mergedMap.get(d.donem);
          if (prev) {
            // Eğer bir sicilde 7440 ise o sicilin tutarını tecil hesabına katma
            const addTotal = d.is7440 ? 0 : d.genelToplam || 0;
            const addAsil = d.is7440 ? 0 : d.primAsil || 0;
            if (!prev.is7440 || !d.is7440) {
              prev.genelToplam = Math.round(((prev.is7440 ? 0 : prev.genelToplam) + addTotal) * 100) / 100;
              prev.primAsil = Math.round(((prev.is7440 ? 0 : prev.primAsil) + addAsil) * 100) / 100;
            } else {
              prev.genelToplam = Math.round((prev.genelToplam + (d.genelToplam || 0)) * 100) / 100;
              prev.primAsil = Math.round((prev.primAsil + (d.primAsil || 0)) * 100) / 100;
            }
            prev.isIcra = prev.isIcra || (!d.is7440 && d.isIcra);
            prev.isCariDonem = prev.isCariDonem || d.isCariDonem;
            prev.is7440 = Boolean(prev.is7440 && d.is7440);
          } else {
            mergedMap.set(d.donem, { ...d });
          }
        });
      });
      return Array.from(mergedMap.values()).sort(
        (a, b) => donemToSortNum(a.donem) - donemToSortNum(b.donem)
      );
    }
    return [];
  }, [seciliSicilNesnesi, aktifSiciller]);

  const haric7440Donemler = useMemo(() => {
    const sourceSiciller = seciliSicilNesnesi ? [seciliSicilNesnesi] : aktifSiciller;
    const map = new Map<string, DonemOzetItem>();
    sourceSiciller.forEach((s) => {
      s.donemler
        .filter((d) => d.is7440)
        .forEach((d) => {
          const prev = map.get(d.donem);
          if (prev) {
            prev.genelToplam = Math.round((prev.genelToplam + (d.genelToplam || 0)) * 100) / 100;
            prev.primAsil = Math.round((prev.primAsil + (d.primAsil || 0)) * 100) / 100;
          } else {
            map.set(d.donem, { ...d });
          }
        });
    });
    return Array.from(map.values()).sort((a, b) => donemToSortNum(a.donem) - donemToSortNum(b.donem));
  }, [seciliSicilNesnesi, aktifSiciller]);

  const haric7440Toplam = useMemo(
    () => Math.round(haric7440Donemler.reduce((sum, d) => sum + (d.genelToplam || 0), 0) * 100) / 100,
    [haric7440Donemler]
  );

  const eklenebilir202624 = aktifDonemListesi.filter(
    (d) => !d.is7440 && donemToSortNum(d.donem) <= 202611
  );
  const kapsamDisiCari = aktifDonemListesi.filter(
    (d) => !d.is7440 && donemToSortNum(d.donem) >= 202612
  );

  const cariYilSayaclari = useMemo(() => {
    const counts: Record<number, string[]> = {};
    kapsamDisiCari.forEach((d) => {
      const y = getCariAyTakvimYili(d.donem);
      if (!counts[y]) counts[y] = [];
      if (!counts[y].includes(d.donem)) counts[y].push(d.donem);
    });
    const entries = Object.entries(counts)
      .map(([y, list]) => ({ yil: parseInt(y, 10), donemler: list }))
      .sort((a, b) => b.donemler.length - a.donemler.length || a.yil - b.yil);
    return entries[0] || { yil: 2027, donemler: [] };
  }, [kapsamDisiCari]);

  // Her bir sicilin bağımsız cari ay / eklenebilir / 7440 analizi
  const sicilBazliOzetler = useMemo(() => {
    return aktifSiciller.map((s, idx) => {
      const haric7440 = s.donemler.filter((d) => d.is7440);
      const eklenebilir = s.donemler.filter((d) => !d.is7440 && donemToSortNum(d.donem) <= 202611);
      const cari = s.donemler.filter((d) => !d.is7440 && donemToSortNum(d.donem) >= 202612);
      const counts: Record<number, string[]> = {};
      cari.forEach((d) => {
        const y = getCariAyTakvimYili(d.donem);
        if (!counts[y]) counts[y] = [];
        if (!counts[y].includes(d.donem)) counts[y].push(d.donem);
      });
      const maxYilEntry = Object.entries(counts)
        .map(([y, list]) => ({ yil: parseInt(y, 10), donemler: list }))
        .sort((a, b) => b.donemler.length - a.donemler.length || a.yil - b.yil)[0] || {
        yil: 2027,
        donemler: [],
      };
      const toplamEklenebilirTutar = eklenebilir.reduce((sum, d) => sum + (d.genelToplam || 0), 0);
      const cariRisk = maxYilEntry.donemler.length >= 4;
      const etiket = s.sicilNo
        ? `${idx + 1}. Sicil (${formatSicilShort(s.sicilNo)})`
        : s.sourceName
        ? `${idx + 1}. Dosya (${s.sourceName})`
        : `${idx + 1}. İşyeri`;
      return {
        ...s,
        etiket,
        haric7440,
        eklenebilir,
        cari,
        maxYilEntry,
        toplamEklenebilirTutar,
        cariRisk,
      };
    });
  }, [aktifSiciller]);

  const anySicilCariRisk = sicilBazliOzetler.some((s) => s.cariRisk);

  // Adım 2 hesapları
  const parsedPlan = useMemo(() => parseTaksitPlaniText(taksitPlanRaw), [taksitPlanRaw]);

  const effectiveOdenmemis = aktifPlanYok
    ? 0
    : manuelOdenmemis.trim() !== ''
    ? Math.max(0, parseInt(manuelOdenmemis, 10) || 0)
    : parsedPlan
    ? parsedPlan.odenmemisTaksit
    : null;

  const effectiveKalan = aktifPlanYok
    ? 0
    : manuelKalanTaksit.trim() !== ''
    ? Math.max(0, parseInt(manuelKalanTaksit, 10) || 0)
    : parsedPlan
    ? parsedPlan.kalanVadesiGelmemis
    : null;

  const effectiveIsPre = aktifPlanYok
    ? false
    : manuelPre20261203 === 'evet'
    ? true
    : manuelPre20261203 === 'hayir'
    ? false
    : parsedPlan?.isPre20261203 ?? null;

  const taksitBozulduMu = !aktifPlanYok && effectiveOdenmemis !== null && effectiveOdenmemis >= 4;
  const isArti12Uygun =
    !aktifPlanYok &&
    !taksitBozulduMu &&
    effectiveIsPre === true &&
    effectiveKalan !== null &&
    effectiveKalan > 0 &&
    effectiveKalan <= 36 &&
    (!parsedPlan || parsedPlan.toplamTaksit <= 36);
  const eklenebilirToplam = useMemo(
    () => Math.round(eklenebilir202624.reduce((sum, d) => sum + (d.genelToplam || 0), 0) * 100) / 100,
    [eklenebilir202624]
  );
  const isverenServisiEklenebilir = useMemo(
    () => eklenebilir202624.filter((d) => !d.isIcra && !d.isCariDonem && d.genelToplam > 0),
    [eklenebilir202624]
  );
  const gerekenTeminat = eklenebilirToplam > 10_000_000 ? Math.round((eklenebilirToplam - 10_000_000) * 0.5 * 100) / 100 : 0;
  const tahminiIlkTaksit48 = eklenebilirToplam > 0 ? Math.round((eklenebilirToplam / 48) * 100) / 100 : 0;

  // Adım 3 hesapları (2024/12 + 2026/7: Son 3 takvim yılı içinde borcu ödenmemiş 3 bozulma)
  // Üstelik 1. Adım (Dönem Borç Dökümü) + 2. Adım (Taksit Planı) yüklüyse borcun ödenip ödenmediğini otomatik çözer!
  const referenceYear = new Date().getFullYear();
  const minWindowYear = referenceYear - 2;

  const resolvedGecmisKayitlar = useMemo(() => {
    return gecmisKayitlar.map((k) => {
      if (k.durum !== 'bozuldu') {
        return {
          ...k,
          resolvedOdendi: true,
          otoKaynak: 'durum' as const,
          otoAciklama: k.durum === 'kapandi' ? 'Plan kapandı ✓' : 'Devam eden tecil',
        };
      }

      if (k.manuelKilit) {
        return {
          ...k,
          resolvedOdendi: k.borcOdendi,
          otoKaynak: 'manuel' as const,
          otoAciklama: 'Kullanıcı tercihi',
        };
      }

      // 1) Aynı dosyaya ait Taksit Ödeme Planında tüm taksitler ödenmiş mi?
      const matchingPlan = k.kaynakDosya
        ? yuklenenPlanlar.find((p) => p.fileName === k.kaynakDosya)
        : undefined;
      if (
        matchingPlan?.parsed &&
        matchingPlan.parsed.odenmemisTaksit === 0 &&
        matchingPlan.parsed.kalanVadesiGelmemis === 0 &&
        matchingPlan.parsed.odenenTaksit > 0
      ) {
        return {
          ...k,
          resolvedOdendi: true,
          otoKaynak: 'plan' as const,
          otoAciklama: 'Oto (Taksit planı tamamen ödenmiş ✓)',
        };
      }

      // 2) Dönem Borç Dökümü (Adım 1 / Üst Panel) ile çapraz kontrol
      const cutoffNum = getTecilOncesiMaxDonemNum(k.tarih);
      if (aktifSiciller.length > 0 && cutoffNum > 0) {
        const targetSiciller =
          k.sicilNo && aktifSiciller.some((s) => s.sicilNo === k.sicilNo)
            ? aktifSiciller.filter((s) => s.sicilNo === k.sicilNo)
            : aktifSiciller;

        const eskiAcikDonemler = Array.from(
          new Set(
            targetSiciller.flatMap((s) =>
              s.donemler
                .filter((d) => !d.is7440 && donemToSortNum(d.donem) <= cutoffNum)
                .map((d) => d.donem)
            )
          )
        ).sort((a, b) => donemToSortNum(a) - donemToSortNum(b));

        const cutoffLabel = formatSortNumToDonem(cutoffNum);
        if (eskiAcikDonemler.length === 0) {
          return {
            ...k,
            resolvedOdendi: true,
            otoKaynak: 'dokum' as const,
            otoAciklama: `Oto: Dökümde ${cutoffLabel} ve öncesi borç yok ➔ Kapanmış ✓`,
          };
        }

        const previewStr =
          eskiAcikDonemler.length <= 3
            ? eskiAcikDonemler.join(', ')
            : `${eskiAcikDonemler.slice(0, 2).join(', ')} +${eskiAcikDonemler.length - 2} ay`;
        return {
          ...k,
          resolvedOdendi: false,
          otoKaynak: 'dokum' as const,
          otoAciklama: `Oto: Dökümde ${cutoffLabel} öncesi borç açık (${previewStr}) ➔ Ödenmemiş`,
        };
      }

      return {
        ...k,
        resolvedOdendi: k.borcOdendi,
        otoKaynak: 'bekliyor' as const,
        otoAciklama: 'Dönem dökümü yüklenirse otomatik denetlenir',
      };
    });
  }, [gecmisKayitlar, yuklenenPlanlar, aktifSiciller]);

  const gecmisAnalizi = useMemo(() => {
    const pencereIci = resolvedGecmisKayitlar.filter((k) => {
      const yil = parseInt((k.tarih || '').slice(0, 4), 10);
      return !isNaN(yil) && yil >= minWindowYear && yil <= referenceYear;
    });

    // Aynı gün (tarih) içinde Prim, İSP, İPC ayrı dosyalar/makbuzlar olarak yüklense bile
    // aynı işyerinde aynı tarihte tek bir tecil başvurusu (1 adet bozulma) olarak grupla.
    const bozulmaGruplari: {
      tarih: string;
      sicilNo?: string;
      hepsiOdendi: boolean;
      kayitSayisi: number;
    }[] = [];

    const bozulduList = pencereIci.filter((k) => k.durum === 'bozuldu');
    for (const k of bozulduList) {
      const existing = bozulmaGruplari.find(
        (g) => g.tarih === k.tarih && (!g.sicilNo || !k.sicilNo || g.sicilNo === k.sicilNo)
      );
      if (existing) {
        if (!existing.sicilNo && k.sicilNo) existing.sicilNo = k.sicilNo;
        existing.hepsiOdendi = existing.hepsiOdendi && k.resolvedOdendi;
        existing.kayitSayisi += 1;
      } else {
        bozulmaGruplari.push({
          tarih: k.tarih,
          sicilNo: k.sicilNo,
          hepsiOdendi: k.resolvedOdendi,
          kayitSayisi: 1,
        });
      }
    }

    const aktifEngelSayisi = bozulmaGruplari.filter((g) => !g.hepsiOdendi).length;
    const kapananBozulmaSayisi = bozulmaGruplari.filter((g) => g.hepsiOdendi).length;
    const hamBozulmaSatirSayisi = bozulduList.length;

    return {
      aktifEngelSayisi,
      kapananBozulmaSayisi,
      hamBozulmaSatirSayisi,
      tekilBozulmaSayisi: bozulmaGruplari.length,
      yeniTecilEngelli: aktifEngelSayisi >= 3,
    };
  }, [resolvedGecmisKayitlar, minWindowYear, referenceYear]);

  // Adım tamamlanma durumları
  const step1Done = aktifDonemListesi.length > 0;
  const step2Done = aktifPlanYok || yuklenenPlanlar.length > 0 || effectiveOdenmemis !== null;
  const step3Done = activeStep === 4 || gecmisKayitlar.length > 0;

  // Adım 1 PDF / Metin İşleyicileri (Çoklu PDF & Çoklu Sicil Destekli)
  const handleStep1PdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    setStep1PdfLoading(true);
    setDocMismatchWarning(null);
    try {
      const newlyExtracted: SicilDokumOzet[] = [];
      const failedNames: string[] = [];

      for (const file of fileList) {
        try {
          const { text } = await extractTextFromPdf(file);
          const detectedKind = detectDocumentKind(text, file.name);
          if (detectedKind === 'odeme_plani') {
            setDocMismatchWarning({
              fileName: file.name,
              uploadedInStep: 1,
              detectedKind,
              targetStep: 2,
              title: 'Yanlış Adıma Yüklenmiş Olabilir (Taksit Ödeme Planı)',
              message: `"${file.name}" dosyası bir SGK Taksit Ödeme Planı gibi görünüyor. Dönem Borç Dökümü yerine 2. Adım olan Taksit Planı bölümüne yüklemelisiniz.`,
            });
          } else if (detectedKind === '88_cikis') {
            setDocMismatchWarning({
              fileName: file.name,
              uploadedInStep: 1,
              detectedKind,
              targetStep: 3,
              title: 'Yanlış Adıma Yüklenmiş Olabilir (88 Çıkış / Bozulan Taksit)',
              message: `"${file.name}" dosyası geçmiş tecil / 88 Çıkış belgesine benziyor. Bunu 3. Adım olan Geçmiş Tecil Onayı kısmına yüklemelisiniz.`,
            });
          }
          const blocks = extractSicillerFromText(text, file.name);
          if (blocks.length > 0) {
            newlyExtracted.push(...blocks);
          } else {
            failedNames.push(file.name);
          }
        } catch {
          failedNames.push(file.name);
        }
      }

      if (newlyExtracted.length > 0) {
        setYuklenenSiciller((prev) => {
          const filtered = prev.filter(
            (existing) =>
              !newlyExtracted.some(
                (n) =>
                  (n.sourceName && existing.sourceName === n.sourceName) ||
                  (n.sicilNo && existing.sicilNo && existing.sicilNo === n.sicilNo)
              )
          );
          const updated = [...filtered, ...newlyExtracted];
          setStep1Note(
            `✓ Toplam ${updated.length} sicil/dosya yüklendi (${newlyExtracted.length} yeni eklendi). Başka sicil PDF'niz varsa '+ Yeni Sicil / PDF Ekle' ile ekleyebilir veya 2. Adıma geçebilirsiniz.`
          );
          return updated;
        });
        setSelectedResultSicilId('all');
        setTransitionBanner(
          `✓ ${newlyExtracted.length} sicil PDF'si okundu! Başka PDF varsa ekleyebilir veya 2. Adıma geçebilirsiniz.`
        );
      } else {
        setStep1Note(
          `⚠️ Seçilen PDF'lerde dönem satırı algılanamadı (${failedNames.join(', ')}). Sağdaki metin kutusuna yapıştırmayı deneyebilirsiniz.`
        );
      }
    } finally {
      setStep1PdfLoading(false);
    }
  };

  const handleRemoveYuklenenSicil = (id: string) => {
    setYuklenenSiciller((prev) => prev.filter((s) => s.id !== id));
    if (selectedResultSicilId === id) setSelectedResultSicilId('all');
  };

  const handleStep1TextProcess = (text: string) => {
    setStep1RawText(text);
    const parsedSicils = extractSicillerFromText(text, 'Yapıştırılan Metin');
    setYuklenenSiciller((prev) => {
      const pdfOnly = prev.filter((s) => s.sourceName !== 'Yapıştırılan Metin');
      return [...pdfOnly, ...parsedSicils];
    });
    if (parsedSicils.length > 0) {
      const totalPeriods = parsedSicils.reduce((sum, s) => sum + s.donemler.length, 0);
      setStep1Note(
        `✓ Metinden ${parsedSicils.length} sicil / ${totalPeriods} dönem algılandı.`
      );
    } else {
      setStep1Note('');
    }
  };

  // Adım 2 Taksit Planı İşleyicileri
  const applyPlanToStep2 = (item: YuklenenPlanItem) => {
    setActivePlanId(item.id);
    setAktifPlanYok(false);
    setTaksitPlanRaw(item.rawText);
    if (item.parsed) {
      setManuelOdenmemis(String(item.parsed.odenmemisTaksit));
      setManuelKalanTaksit(String(item.parsed.kalanVadesiGelmemis));
      setManuelPre20261203(
        item.parsed.isPre20261203 === true
          ? 'evet'
          : item.parsed.isPre20261203 === false
          ? 'hayir'
          : 'oto'
      );
      const yontemEtiketi =
        item.parsed.ayiriciYontemi === 'bos_satir'
          ? ' • ✓ Boş satır ayracı (üstü ödendi / altı vade kontrolü)'
          : item.parsed.ayiriciYontemi === 'kismi_odeme'
          ? ' • ✓ Kısmi ödeme sınırı algılandı'
          : '';
      setPlanAnalizNotu(
        `📄 "${item.fileName}": ${item.parsed.parsedRowsCount} taksit (${item.parsed.odenenTaksit} ödendi, ${item.parsed.odenmemisTaksit} vadesi geçmiş ödenmemiş, ${item.parsed.kalanVadesiGelmemis} kalan)${yontemEtiketi}.`
      );
    } else {
      setManuelOdenmemis('');
      setManuelKalanTaksit('');
      setManuelPre20261203('oto');
      setPlanAnalizNotu(`📄 "${item.fileName}" okundu.`);
    }
  };

  const handlePlanPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    setPlanPdfLoading(true);
    setDocMismatchWarning(null);
    try {
      const addedPlans: YuklenenPlanItem[] = [];
      const addedHistory: GecmisTecilKaydi[] = [];

      for (const file of fileList) {
        const { text } = await extractTextFromPdf(file);
        if (!text.trim()) continue;

        const detectedKind = detectDocumentKind(text, file.name);
        if (detectedKind === 'donem_dokumu') {
          setDocMismatchWarning({
            fileName: file.name,
            uploadedInStep: 2,
            detectedKind,
            targetStep: 1,
            title: 'Yanlış Adıma Yüklenmiş Olabilir (Dönem Borç Dökümü)',
            message: `"${file.name}" dosyası Taksit Planı değil, SGK Dönem Borç Dökümü görünüyor. Cari ay ve 2026/11 öncesi analiz için bunu 1. Adıma yüklemelisiniz.`,
          });
        }

        const parsed = parseTaksitPlaniText(text);
        const sicilNo = extractSicilNoQuick(text);
        const lower = text.toLocaleLowerCase('tr-TR');
        const explicitBroken = /(bozuldu|bozulmuş|iptal|feshed|ihlal)/i.test(lower);
        const explicitClosed = /(tamamlandı|kapandı|borcu\s*yoktur)/i.test(lower);

        let durum: 'devam' | 'kapandi' | 'bozuldu' = 'devam';
        if (explicitBroken || (parsed && parsed.odenmemisTaksit >= 4)) {
          durum = 'bozuldu';
        } else if (
          explicitClosed ||
          (parsed && parsed.kalanVadesiGelmemis === 0 && parsed.odenmemisTaksit === 0 && parsed.odenenTaksit > 0)
        ) {
          durum = 'kapandi';
        }

        const fallbackDateMatch = extractFirstContentDateISO(text);
        const tarihISO = parsed?.ilkTarihISO || fallbackDateMatch || new Date().toISOString().slice(0, 10);
        const itemId = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        addedPlans.push({
          id: itemId,
          fileName: file.name,
          rawText: text,
          parsed,
          durum,
          tarihISO,
          sicilNo,
        });

        addedHistory.push({
          id: `hist-${itemId}`,
          tarih: tarihISO,
          durum,
          borcOdendi: durum === 'kapandi',
          kaynakDosya: file.name,
          sicilNo,
        });
      }

      if (addedPlans.length === 0) {
        setPlanAnalizNotu('⚠️ Seçilen PDF dosyalarından metin çıkarılamadı.');
        return;
      }

      setYuklenenPlanlar((prev) => {
        const filtered = prev.filter((p) => !addedPlans.some((a) => a.fileName === p.fileName));
        return [...filtered, ...addedPlans];
      });

      setGecmisKayitlar((prev) => {
        const filtered = prev.filter(
          (k) => !k.kaynakDosya || !addedHistory.some((a) => a.kaynakDosya === k.kaynakDosya)
        );
        return [...filtered, ...addedHistory];
      });

      const activeCandidate =
        addedPlans.find((p) => p.durum === 'devam') ||
        [...addedPlans].sort((a, b) => b.tarihISO.localeCompare(a.tarihISO))[0];

      if (activeCandidate) {
        applyPlanToStep2(activeCandidate);
      }
      setTransitionBanner(
        `✓ ${addedPlans.length} taksit planı PDF'si alındı! Başka sicile ait plan varsa ekleyebilir veya 3. Adıma geçebilirsiniz.`
      );
    } catch {
      setPlanAnalizNotu('❌ Taksit planı PDF okunurken bir hata oluştu.');
    } finally {
      setPlanPdfLoading(false);
    }
  };

  const handleCozumlePlan = () => {
    setAktifPlanYok(false);
    const res = parseTaksitPlaniText(taksitPlanRaw);
    if (!res) {
      setPlanAnalizNotu('Satırlarda vade/durum algılanamadı; alttaki kutulara sayıyı yazabilirsiniz.');
      return;
    }
    setManuelOdenmemis(String(res.odenmemisTaksit));
    setManuelKalanTaksit(String(res.kalanVadesiGelmemis));
    const yontemEtiketi =
      res.ayiriciYontemi === 'bos_satir'
        ? ' (boş satır ayracı ile)'
        : res.ayiriciYontemi === 'kismi_odeme'
        ? ' (kısmi ödeme sınırı ile)'
        : '';
    setPlanAnalizNotu(
      `✓ ${res.parsedRowsCount} taksit çözümlendi${yontemEtiketi}: ${res.odenenTaksit} ödendi, ${res.odenmemisTaksit} ödenmemiş, ${res.kalanVadesiGelmemis} kalan.`
    );
  };

  // Adım 3 Geçmiş Başvuru İşleyicileri
  const handleAddKayit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!yeniTarih) return;
    setGecmisKayitlar((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tarih: yeniTarih,
        durum: yeniDurum,
        borcOdendi: yeniDurum === 'bozuldu' ? yeniBorcOdendi : true,
      },
    ]);
    setYeniTarih('');
    setYeniDurum('bozuldu');
    setYeniBorcOdendi(false);
  };

  const handleRemoveKayit = (id: string) => {
    setGecmisKayitlar((prev) => prev.filter((k) => k.id !== id));
  };

  const handleToggleKayitOdendi = (id: string) => {
    setGecmisKayitlar((prev) =>
      prev.map((k) => {
        if (k.id !== id || k.durum !== 'bozuldu') return k;
        const resolved = resolvedGecmisKayitlar.find((r) => r.id === id);
        const currentVal = resolved ? resolved.resolvedOdendi : k.borcOdendi;
        return { ...k, borcOdendi: !currentVal, manuelKilit: true };
      })
    );
  };

  const handleUpdateKayitTarih = (id: string, nextDate: string) => {
    setGecmisKayitlar((prev) =>
      prev.map((k) => (k.id === id ? { ...k, tarih: nextDate } : k))
    );
  };

  const handleStep3PdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    setStep3PdfLoading(true);
    setDocMismatchWarning(null);
    try {
      const added: GecmisTecilKaydi[] = [];
      const notes: string[] = [];

      for (const file of fileList) {
        const { text } = await extractTextFromPdf(file);
        const detectedKind = detectDocumentKind(text, file.name);
        if (detectedKind === 'donem_dokumu') {
          setDocMismatchWarning({
            fileName: file.name,
            uploadedInStep: 3,
            detectedKind,
            targetStep: 1,
            title: 'Yanlış Adıma Yüklenmiş Olabilir (Dönem Borç Dökümü)',
            message: `"${file.name}" dosyası geçmiş bozulma/88 çıkış belgesi değil, Dönem Borç Dökümü görünüyor. Bunu 1. Adıma yüklemelisiniz.`,
          });
        }
        const parsed = parseGecmisPdfBelgesi(text, file.name);
        if (!parsed) continue;
        const sicilNo = extractSicilNoQuick(text);
        added.push({
          id: `step3-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          tarih: parsed.tarihISO,
          durum: parsed.durum,
          borcOdendi: parsed.borcOdendi,
          kaynakDosya: file.name,
          detayNot: parsed.detayNot,
          sicilNo: sicilNo || undefined,
        });
        notes.push(parsed.uyariNotu);
      }

      if (added.length > 0) {
        setGecmisKayitlar((prev) => {
          const filtered = prev.filter(
            (k) => !k.kaynakDosya || !added.some((a) => a.kaynakDosya === k.kaynakDosya)
          );
          return [...filtered, ...added];
        });
        setStep3PdfNote(notes.join(' '));
      } else {
        setStep3PdfNote('⚠️ Seçilen PDF dosyasından makbuz veya taksit verisi okunamadı.');
      }
    } catch {
      setStep3PdfNote('❌ PDF okunurken bir hata oluştu.');
    } finally {
      setStep3PdfLoading(false);
    }
  };

  // Tek tıkla örnek senaryoyu doldur ve Sonuç adımına animasyonla geç
  const handleLoadAnimatedDemo = () => {
    if (dokumDonemleri.length === 0 && yuklenenSiciller.length === 0) {
      const sampleText = `2026/09\t24.500,00\t4.100,00\t28.600,00\n2026/10\t25.000,00\t3.200,00\t28.200,00\n2026/11\t25.400,00\t1.900,00\t27.300,00\n2026/12\t26.100,00\t0,00\t26.100,00\n2027/01\t26.100,00\t0,00\t26.100,00`;
      setStep1RawText(sampleText);
      setYuklenenSiciller([
        {
          id: 'demo-sicil-1',
          sicilNo: '24324010110557060522030',
          unvan: 'ÖRNEK İŞYERİ LTD. ŞTİ.',
          donemler: extractPeriodsQuickFromText(sampleText),
          sourceName: 'Örnek Senaryo',
        },
      ]);
      setStep1Note('Örnek dönem dökümü yüklendi: 3 adet 2026/11 öncesi, 2 adet 2026/12+ dönem.');
    }
    setAktifPlanYok(false);
    setYuklenenPlanlar([]);
    setActivePlanId(null);
    setTaksitPlanRaw(
      `1\t05.05.2026\t14.500,00 TL\tÖDENDİ\n2\t05.06.2026\t14.500,00 TL\tÖDENDİ\n3\t05.07.2026\t14.500,00 TL\tÖDENDİ\n4\t05.01.2027\t14.500,00 TL\tBEKLİYOR`
    );
    setManuelOdenmemis('0');
    setManuelKalanTaksit('28');
    setManuelPre20261203('evet');
    setPlanAnalizNotu('✓ Örnek taksit planı: 0 ödenmemiş taksit, 28 kalan taksit.');
    setGecmisKayitlar([
      { id: '1', tarih: '2024-03-12', durum: 'bozuldu', borcOdendi: true },
      { id: '2', tarih: '2025-08-18', durum: 'bozuldu', borcOdendi: false },
      { id: '3', tarih: '2026-05-05', durum: 'devam', borcOdendi: false },
    ]);
    goToStep(4);
  };

  const handleResetAll = () => {
    setStep1RawText('');
    setYuklenenSiciller([]);
    setForced7440Ids({});
    setSelectedResultSicilId('all');
    setStep1Note('');
    setTaksitPlanRaw('');
    setManuelOdenmemis('');
    setManuelKalanTaksit('');
    setManuelPre20261203('oto');
    setAktifPlanYok(false);
    setPlanAnalizNotu('');
    setYuklenenPlanlar([]);
    setActivePlanId(null);
    setGecmisKayitlar([]);
    setStep3PdfNote('');
    goToStep(1);
  };

  // Üst durum rozeti
  const hasAnyInput =
    step1Done || step2Done || gecmisKayitlar.length > 0;

  let headerBadgeText = `ADIM ${activeStep} / 4`;
  let headerBadgeClass =
    'bg-teal-600/15 text-teal-700 dark:text-teal-300 border-teal-500/30';

  if (gecmisAnalizi.yeniTecilEngelli) {
    headerBadgeText = '3 YILDA 3 BOZULMA ENGELİ ✕';
    headerBadgeClass = 'bg-rose-600 text-white border-rose-700 shadow-sm';
  } else if (taksitBozulduMu || cariYilSayaclari.donemler.length >= 4 || anySicilCariRisk) {
    headerBadgeText = 'BOZULMA / İHLAL RİSKİ ⚠️';
    headerBadgeClass = 'bg-amber-500 text-white border-amber-600 shadow-sm';
  } else if (activeStep === 4 && hasAnyInput) {
    headerBadgeText = 'YENİ TECİL YAPILABİLİR ✓';
    headerBadgeClass = 'bg-emerald-600 text-white border-emerald-700 shadow-sm';
  }

  const stepsMeta: { num: WizardStep; title: string; short: string; done: boolean }[] = [
    { num: 1, title: '1. Dönem Borç Dökümü', short: 'Borç Dökümü', done: step1Done },
    { num: 2, title: '2. Taksit Planları', short: 'Taksit Planı', done: step2Done },
    { num: 3, title: '3. Geçmiş Tecil Onayı', short: 'Geçmiş Kontrol', done: step3Done },
    { num: 4, title: '4. Sonuç & Yol Haritası', short: 'Karar Ekranı', done: activeStep === 4 && hasAnyInput },
  ];

  const progressPct = ((activeStep - 1) / 3) * 100;

  // Mod 3: Örnek Yanlış Belge Dedektörü Tetikleyicisi
  const handleSimulateMismatch = (scenario: 'plan_in_step1' | 'dokum_in_step2') => {
    if (scenario === 'plan_in_step1') {
      goToStep(1);
      setDocMismatchWarning({
        fileName: 'taksit_odeme_plani_2026.pdf',
        uploadedInStep: 1,
        detectedKind: 'odeme_plani',
        targetStep: 2,
        title: 'Örnek Uyarı: 1. Adıma Taksit Ödeme Planı Yüklediniz',
        message:
          'Sistem PDF içindeki "Taksit No / Vade Tarihi" tablosunu algıladı. Dönem Borç Dökümü yerine 2. Adımdaki Taksit Planı kutusuna yüklenmeli.',
        isDemo: true,
      });
    } else {
      goToStep(2);
      setDocMismatchWarning({
        fileName: 'sgk_donem_borc_dokumu.pdf',
        uploadedInStep: 2,
        detectedKind: 'donem_dokumu',
        targetStep: 1,
        title: 'Örnek Uyarı: 2. Adıma Dönem Borç Dökümü Yüklediniz',
        message:
          'Sistem PDF içinde "Prim Aslı / Gecikme Zammı / 2026-XX Dönem" satırları algıladı. Bu dosya 1. Adım olan Dönem Borç Dökümü alanına yüklenmeli.',
        isDemo: true,
      });
    }
  };

  // Mod 6: Tek Akıllı Evrak Kutusu (Karışık PDF'leri Otomatik Sınıflandır ve Dağıt)
  const handleSmartDropboxFiles = async (fileList: File[]) => {
    const pdfs = fileList.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length === 0) return;

    setSmartDropboxLoading(true);
    try {
      const newSiciller: SicilDokumOzet[] = [];
      const newPlans: YuklenenPlanItem[] = [];
      const newHistory: GecmisTecilKaydi[] = [];
      const summaryItems: { fileName: string; kind: DetectedDocumentKind; summary: string }[] = [];

      for (const file of pdfs) {
        try {
          const { text } = await extractTextFromPdf(file);
          if (!text.trim()) {
            summaryItems.push({
              fileName: file.name,
              kind: 'unknown',
              summary: 'Metin okunamadı',
            });
            continue;
          }

          const kind = detectDocumentKind(text, file.name);
          if (kind === 'donem_dokumu') {
            const blocks = extractSicillerFromText(text, file.name);
            if (blocks.length > 0) {
              newSiciller.push(...blocks);
              const totalPer = blocks.reduce((acc, s) => acc + s.donemler.length, 0);
              summaryItems.push({
                fileName: file.name,
                kind,
                summary: `Dönem Borç Dökümü • ${blocks.length} sicil (${totalPer} dönem)`,
              });
              continue;
            }
          }

          if (kind === 'odeme_plani') {
            const parsed = parseTaksitPlaniText(text);
            const sicilNo = extractSicilNoQuick(text);
            const lower = text.toLocaleLowerCase('tr-TR');
            const explicitBroken = /(bozuldu|bozulmuş|iptal|feshed|ihlal)/i.test(lower);
            const explicitClosed = /(tamamlandı|kapandı|borcu\s*yoktur)/i.test(lower);
            let durum: 'devam' | 'kapandi' | 'bozuldu' = 'devam';
            if (explicitBroken || (parsed && parsed.odenmemisTaksit >= 4)) {
              durum = 'bozuldu';
            } else if (
              explicitClosed ||
              (parsed && parsed.kalanVadesiGelmemis === 0 && parsed.odenmemisTaksit === 0 && parsed.odenenTaksit > 0)
            ) {
              durum = 'kapandi';
            }
            const fallbackDateMatch = extractFirstContentDateISO(text);
            const tarihISO = parsed?.ilkTarihISO || fallbackDateMatch || new Date().toISOString().slice(0, 10);
            const itemId = `smart-plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

            newPlans.push({
              id: itemId,
              fileName: file.name,
              rawText: text,
              parsed,
              durum,
              tarihISO,
              sicilNo,
            });
            newHistory.push({
              id: `hist-${itemId}`,
              tarih: tarihISO,
              durum,
              borcOdendi: durum === 'kapandi',
              kaynakDosya: file.name,
              sicilNo,
            });
            summaryItems.push({
              fileName: file.name,
              kind,
              summary: parsed
                ? `Taksit Planı • ${parsed.odenenTaksit} ödendi, ${parsed.odenmemisTaksit} eksik`
                : 'Taksit Planı eklendi',
            });
            continue;
          }

          // 88 Çıkış veya diğer geçmiş tecil belgesi
          const parsedHist = parseGecmisPdfBelgesi(text, file.name);
          const sicilNo = extractSicilNoQuick(text);
          if (parsedHist) {
            newHistory.push({
              id: `smart-hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              tarih: parsedHist.tarihISO,
              durum: parsedHist.durum,
              borcOdendi: parsedHist.borcOdendi,
              kaynakDosya: file.name,
              detayNot: parsedHist.detayNot,
              sicilNo: sicilNo || undefined,
            });
            summaryItems.push({
              fileName: file.name,
              kind: kind === '88_cikis' ? '88_cikis' : 'unknown',
              summary: `Geçmiş / 88 Çıkış • ${parsedHist.tarihISO} (${parsedHist.durum})`,
            });
          } else {
            summaryItems.push({
              fileName: file.name,
              kind: 'unknown',
              summary: 'Tanımlanamadı (Dönem/Taksit bulunamadı)',
            });
          }
        } catch {
          summaryItems.push({
            fileName: file.name,
            kind: 'unknown',
            summary: 'Okuma hatası',
          });
        }
      }

      if (newSiciller.length > 0) {
        setYuklenenSiciller((prev) => {
          const filtered = prev.filter(
            (existing) =>
              !newSiciller.some(
                (n) =>
                  (n.sourceName && existing.sourceName === n.sourceName) ||
                  (n.sicilNo && existing.sicilNo && existing.sicilNo === n.sicilNo)
              )
          );
          return [...filtered, ...newSiciller];
        });
      }
      if (newPlans.length > 0) {
        setYuklenenPlanlar((prev) => {
          const filtered = prev.filter((p) => !newPlans.some((a) => a.fileName === p.fileName));
          return [...filtered, ...newPlans];
        });
        const candidate = newPlans.find((p) => p.durum === 'devam') || newPlans[0];
        if (candidate) applyPlanToStep2(candidate);
      }
      if (newHistory.length > 0) {
        setGecmisKayitlar((prev) => {
          const filtered = prev.filter(
            (k) => !k.kaynakDosya || !newHistory.some((a) => a.kaynakDosya === k.kaynakDosya)
          );
          return [...filtered, ...newHistory];
        });
      }

      setSmartDropboxResults((prev) => {
        const filtered = prev.filter((r) => !summaryItems.some((s) => s.fileName === r.fileName));
        return [...filtered, ...summaryItems];
      });
    } finally {
      setSmartDropboxLoading(false);
    }
  };

  // Mod 9: GPS Tarzı Tek Satır & Gerçek Buton Parlaması Hedefi
  const gpsInfo = useMemo(() => {
    if (activeStep === 1) {
      if (aktifSiciller.length === 0) {
        return {
          target: 'step1-upload-btn' as const,
          text: '1. Adım: Sol taraftan Dönem Borç Dökümü PDF\'lerinizi seçin',
          doneText: 'Henüz dosya yok',
        };
      }
      return {
        target: 'step1-next' as const,
        text: `${aktifSiciller.length} sicil hazır — Şimdi yeşil "2. Adıma Geç" butonuna tıklayın`,
        doneText: `${aktifSiciller.length} sicil alındı ✓`,
      };
    }
    if (activeStep === 2) {
      if (!step2Done) {
        return {
          target: 'step2-upload-btn' as const,
          text: '2. Adım: Taksit Planı PDF yükleyin veya "Aktif Planım Yok, Geç"e tıklayın',
          doneText: `${aktifSiciller.length} sicil ✓`,
        };
      }
      return {
        target: 'step2-next' as const,
        text: 'Taksit bilgisi alındı — Şimdi "3. Adıma Geç" butonuna basın',
        doneText: 'Adım 1–2 Tamam ✓',
      };
    }
    if (activeStep === 3) {
      return {
        target: 'step3-finish' as const,
        text: 'Son Adım: Geçmiş kaydınız yoksa yeşil "Analizi Tamamla & Sonucu Göster" butonuna basın',
        doneText: `${gecmisKayitlar.length} geçmiş kayıt`,
      };
    }
    return {
      target: 'done' as const,
      text: 'Analiz tamamlandı — Sonuç ekranını inceliyorsunuz',
      doneText: 'Tüm Adımlar Tamam ✓',
    };
  }, [activeStep, aktifSiciller.length, step2Done, gecmisKayitlar.length]);

  // Mod 4: Sabit Yerinde ? İpucu Kutucuğu Bileşeni
  const renderTooltipPin = (id: string, title: string, body: string) => {
    if (guideMode !== 'tooltip') return null;
    const isTipOpen = openTooltipId === id;
    return (
      <span className="relative inline-flex items-center ml-1.5 align-middle">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenTooltipId(isTipOpen ? null : id);
          }}
          className={`w-5 h-5 rounded-full inline-flex items-center justify-center transition-all cursor-pointer border ${
            isTipOpen
              ? 'bg-amber-500 text-white border-amber-600 scale-110 shadow-sm'
              : 'bg-teal-600/15 text-teal-700 dark:text-teal-300 border-teal-500/40 hover:bg-teal-600 hover:text-white animate-pulse'
          }`}
          title="Kısa ipucu"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
        {isTipOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 top-7 z-30 w-64 sm:w-72 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-3 shadow-2xl border border-teal-400/50 text-left animate-bubble-float"
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <span className="text-[11px] font-black text-amber-300 flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>{title}</span>
              </span>
              <button
                type="button"
                onClick={() => setOpenTooltipId(null)}
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] leading-snug text-slate-200 font-medium">{body}</p>
          </div>
        )}
      </span>
    );
  };

  // Mod 5: Adıma Göre 3 Kareli Mini Animasyon Verisi
  const stripFramesByStep: Record<WizardStep, { badge: string; title: string; desc: string }[]> = {
    1: [
      {
        badge: '1. Seç',
        title: 'Borç Dökümü PDF Al',
        desc: '1 veya birden fazla sicil PDF\'ini aynı anda seçin.',
      },
      {
        badge: '2. Ayır',
        title: '7440 & Cari Ay Taraması',
        desc: 'Sistem ≤2022/12 (7440) ile cari ayları otomatik ayırır.',
      },
      {
        badge: '3. İlerle',
        title: '2. Adıma Geç',
        desc: 'Eklenebilir dönem toplamını tek bakışta kontrol edin.',
      },
    ],
    2: [
      {
        badge: '1. Yükle',
        title: 'Ödeme Planı PDF At',
        desc: 'Aktif/eski plan PDF\'ini atın veya "Planım Yok"a basın.',
      },
      {
        badge: '2. Oku',
        title: 'Boş Satır Ayracı',
        desc: 'Boş satırın üstü ödendi, altı vadesine göre ayrılır.',
      },
      {
        badge: '3. Denetle',
        title: 'X/4 & +12 Ay Hakkı',
        desc: 'Eksik taksit sayısı ve geçmiş tecil listesi hazır olur.',
      },
    ],
    3: [
      {
        badge: '1. Kontrol',
        title: 'Son 3 Yıl Taraması',
        desc: '88 Çıkış veya bozulan taksit PDF\'lerini yükleyin.',
      },
      {
        badge: '2. Birleştir',
        title: 'Aynı Gün = 1 Başvuru',
        desc: 'Aynı günlü Prim / İSP / İPC belgeleri tek tecil sayılır.',
      },
      {
        badge: '3. Bitir',
        title: 'Net Kararı Gör',
        desc: '3/3 engel veya cari ay riski varsa anında uyarır.',
      },
    ],
    4: [
      {
        badge: '1. Karar',
        title: 'Üst Ana Sonuç Kartı',
        desc: 'Tecil uygunluk veya risk durumu en üstte özetlenir.',
      },
      {
        badge: '2. Detay',
        title: '3 Özet & Sicil Sekmesi',
        desc: 'Her işyerinin cari ay (0/4) ve eklenebilir tutarına bakın.',
      },
      {
        badge: '3. Kanun',
        title: '01.02.2027 & Ek-1 Şartı',
        desc: 'Peşinat, 900K Ek-1/b ve 10M teminat eşiklerini görün.',
      },
    ],
  };

  // Mod 2: Sağ Altta Yüzen Akıllı Balon İçeriği
  const floatingGuideInfo = useMemo(() => {
    if (activeStep === 1) {
      if (aktifSiciller.length > 0) {
        return {
          title: `Adım 1 Tamamlandı (${aktifSiciller.length} Sicil)`,
          body: 'Dönem borç dökümü hazır. Başka sicil PDF\'niz yoksa 2. Adıma geçebilirsiniz.',
          ctaLabel: '2. Adıma Geç ➔',
          onCta: () => goToStep(2),
        };
      }
      return {
        title: 'Adım 1 • Dönem Borç Dökümü',
        body: 'Sol kutudan 1 veya çoklu SGK Dönem Borç Dökümü PDF\'i seçin.',
        ctaLabel: 'PDF Seç',
        onCta: () => step1PdfInputRef.current?.click(),
      };
    }
    if (activeStep === 2) {
      if (step2Done) {
        return {
          title: 'Adım 2 Hazır',
          body: aktifPlanYok
            ? 'Aktif plan yok olarak işaretlendi. Son kontrol için 3. Adıma geçin.'
            : `Taksit planı okundu (${effectiveOdenmemis ?? 0}/4 eksik taksit). 3. Adıma ilerleyin.`,
          ctaLabel: '3. Adıma Geç ➔',
          onCta: () => goToStep(3),
        };
      }
      return {
        title: 'Adım 2 • Taksit Planı',
        body: 'Taksit ödeme planı PDF\'i yükleyin ya da aktif planınız yoksa geçin.',
        ctaLabel: 'Planım Yok, Geç ➔',
        onCta: () => {
          setAktifPlanYok(true);
          goToStep(3);
        },
      };
    }
    if (activeStep === 3) {
      return {
        title: `Adım 3 • Son 3 Yıl (${gecmisAnalizi.aktifEngelSayisi}/3 İhlal)`,
        body: 'Başka bozulan tecil / 88 çıkış PDF\'iniz yoksa doğrudan sonuç ekranını açın.',
        ctaLabel: 'Sonucu Göster ➔',
        onCta: () => goToStep(4),
      };
    }
    return {
      title: gecmisAnalizi.yeniTecilEngelli
        ? 'Karar: Yeni Tecil Engelli'
        : taksitBozulduMu || cariYilSayaclari.donemler.length >= 4
        ? 'Karar: Risk / İhlal Uyarısı'
        : 'Karar: Uygunluk Sağlandı',
      body: 'Tüm sonuçları incelediniz. Gerekirse veri düzenlemeye dönebilirsiniz.',
      ctaLabel: '1. Adıma Dön',
      onCta: () => goToStep(1),
    };
  }, [activeStep, aktifSiciller.length, step2Done, aktifPlanYok, effectiveOdenmemis, gecmisAnalizi, taksitBozulduMu, cariYilSayaclari.donemler.length]);

  const activeSpotlightStop = SPOTLIGHT_STOPS[spotlightIndex] || SPOTLIGHT_STOPS[0];

  return (
    <section
      id="tecil-uygunluk-analizi-section"
      className="rounded-3xl border shadow-xl overflow-hidden transition-all duration-200"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-primary)',
      }}
    >
      {/* Akordeon Başlık Çubuğu */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        className="w-full p-4 sm:px-6 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
        style={{
          backgroundColor: isOpen ? 'var(--bg-elevated)' : 'var(--bg-secondary)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-2xl bg-teal-600/10 text-teal-600 dark:text-teal-400 group-hover:bg-teal-600 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-slate-100">
                Mevcut Tecil, Cari Ay ve Yeniden Tecil Uygunluk Analizi
              </h2>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-teal-600 text-white font-bold tracking-wide">
                Adım Adım Rehberli Sihirbaz
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Sizi adım adım yönlendirir: önce dökümü alır, sonra taksit planını okur, en sonda net kararı çıkarır.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className={`px-3 py-1 rounded-full text-[11px] font-black border tracking-wide ${headerBadgeClass}`}>
            {headerBadgeText}
          </span>
          <div
            className={`p-2 rounded-full border transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
            style={{ borderColor: 'var(--border-primary)' }}
          >
            <ChevronDown className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          </div>
        </div>
      </div>

      {/* Açılır İçerik */}
      {isOpen && (
        <div className="p-4 sm:p-6 border-t space-y-5" style={{ borderColor: 'var(--border-primary)' }}>
          {/* Üst Animasyonlu Adım İlerleme Çubuğu (Stepper) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-700 dark:text-teal-300">
                <Compass className="w-4 h-4 animate-pulse" />
                <span>Rehberli İlerleme: Adımları sırayla takip edin veya üstteki adımlara tıklayın</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleLoadAnimatedDemo}
                  className="px-3 py-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Örnek Senaryo ile Sonucu Gör</span>
                </button>
                {hasAnyInput && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Baştan Başla</span>
                  </button>
                )}
              </div>
            </div>

            {/* Stepper Track + Nodes */}
            <div className="relative pt-1">
              <div className="hidden sm:block absolute top-6 left-8 right-8 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 relative z-10">
                {stepsMeta.map((s) => {
                  const isCurrent = activeStep === s.num;
                  const isCompleted = s.done && !isCurrent;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => goToStep(s.num)}
                      className={`p-2.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex items-center gap-2.5 ${
                        isCurrent
                          ? 'bg-teal-600 text-white border-teal-600 shadow-md scale-[1.01]'
                          : isCompleted
                          ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 border-emerald-500/40 hover:bg-emerald-500/15'
                          : 'bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500/60'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 transition-transform ${
                          isCurrent
                            ? 'bg-white text-teal-700 animate-guide-beacon'
                            : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isCompleted ? <Check className="w-4 h-4" /> : s.num}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold truncate">{s.title}</div>
                        <div
                          className={`text-[10px] truncate ${
                            isCurrent
                              ? 'text-teal-100'
                              : isCompleted
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {isCurrent ? 'Şu an buradasınız' : isCompleted ? 'Tamamlandı ✓' : s.short}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Otomatik Geçiş Bildirim Bandı */}
          {transitionBanner && (
            <div className="p-3 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md animate-spring-forward">
              <CheckCircle2 className="w-4 h-4" />
              <span>{transitionBanner}</span>
            </div>
          )}

          {/* AKTİF ADIM ALANI (Animasyonlu Geçiş) */}
          <div
            key={activeStep}
            className={`rounded-2xl border p-5 space-y-4 ${
              stepDirection === 'forward' ? 'animate-wizard-forward' : 'animate-wizard-back'
            }`}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-primary)',
            }}
          >
            {/* Mod 3: Akıllı Yanlış Belge Dedektörü Uyarısı */}
            {docMismatchWarning && (
              <div className="p-3.5 rounded-2xl border-2 border-rose-500/60 bg-rose-500/10 flex items-center justify-between flex-wrap gap-3 animate-bubble-float">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <AlertOctagon className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-black text-rose-900 dark:text-rose-100">
                      {docMismatchWarning.title}
                    </div>
                    <p className="text-[11px] text-rose-800 dark:text-rose-200 font-medium leading-snug">
                      {docMismatchWarning.message}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const dest = docMismatchWarning.targetStep;
                      setDocMismatchWarning(null);
                      goToStep(dest);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm cursor-pointer"
                  >
                    <span>Doğru Adıma Git ({docMismatchWarning.targetStep}. Adım)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocMismatchWarning(null)}
                    className="p-1.5 rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    title="Uyarıyı kapat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {guideMode === 'spotlight' && useGlobalOverlays && !localSpotlightOpen && (
              <div className="px-3.5 py-2 rounded-xl border border-amber-400/50 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="font-bold text-amber-200 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>Bu sihirbazın 4 adımlı iç ışıklı turunu ayrı başlatabilirsiniz:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSpotlightIndex(0);
                    setLocalSpotlightOpen(true);
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer"
                >
                  İç Işıklı Turu Başlat
                </button>
              </div>
            )}

            {/* Mod 5: 3 Kareli Mini Animasyon Rehber Şeridi */}
            {guideMode === 'animated_strip' && (
              <div className="p-3 rounded-2xl border border-teal-500/35 bg-teal-500/5 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-black text-teal-800 dark:text-teal-200">
                    <Film className="w-3.5 h-3.5 text-teal-600" />
                    <span>3 Karede Adım Özeti (Adım {activeStep}):</span>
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
                  {stripFramesByStep[activeStep].map((frame, idx) => {
                    const isFrameActive = stripFrameIndex === idx;
                    return (
                      <button
                        key={frame.badge}
                        type="button"
                        onClick={() => {
                          setStripPlaying(false);
                          setStripFrameIndex(idx);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all duration-300 cursor-pointer ${
                          isFrameActive
                            ? 'bg-teal-600 text-white border-teal-600 shadow-md scale-[1.02]'
                            : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black mb-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-md ${
                              isFrameActive ? 'bg-white/20 text-white' : 'bg-teal-500/10 text-teal-700 dark:text-teal-300'
                            }`}
                          >
                            {frame.badge}
                          </span>
                          {idx < 2 && <ArrowRight className="w-3 h-3 opacity-70 hidden sm:inline" />}
                        </div>
                        <div className="text-[11px] font-black leading-tight">{frame.title}</div>
                        <p className={`text-[10px] mt-0.5 leading-snug ${isFrameActive ? 'text-teal-50' : 'text-slate-500'}`}>
                          {frame.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mod 6: TEK AKILLI EVRAK KUTUSU (Karışık Tüm PDF'leri Tek Seferde Sürükle-Bırak) */}
            {guideMode === 'smart_dropbox' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setSmartDropboxDragOver(true);
                }}
                onDragLeave={() => setSmartDropboxDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setSmartDropboxDragOver(false);
                  const dropped = Array.from(e.dataTransfer.files || []);
                  handleSmartDropboxFiles(dropped);
                }}
                className={`p-4 rounded-2xl border-2 border-dashed transition-all space-y-3 ${
                  smartDropboxDragOver
                    ? 'border-teal-500 bg-teal-500/15 scale-[1.01]'
                    : 'border-teal-500/50 bg-teal-500/5'
                }`}
              >
                <input
                  ref={smartDropboxInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    handleSmartDropboxFiles(files);
                  }}
                  className="hidden"
                />
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100">
                        Tek Akıllı Evrak Masası: Hangi Adımda Olduğunu Düşünmeyin
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Dönem Borç Dökümü + Ödeme Planı + 88 Çıkış PDF&apos;lerinin <strong>hepsini karışık</strong> buraya bırakın; sistem otomatik ayırıp sonucu çıkarsın.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={smartDropboxLoading}
                      onClick={() => smartDropboxInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      {smartDropboxLoading ? 'Belgeler Ayrılıyor...' : 'Tüm PDF\'leri Birlikte Seç'}
                    </button>
                    {(yuklenenSiciller.length > 0 || yuklenenPlanlar.length > 0 || gecmisKayitlar.length > 0) && (
                      <button
                        type="button"
                        onClick={() => goToStep(4)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <span>Doğrudan Sonucu Gör</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Canlı Dağıtım Kutuları */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span className="font-bold text-slate-600 dark:text-slate-300">Borç Dökümü</span>
                    <span className="font-mono font-black text-teal-600">{yuklenenSiciller.length} sicil</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span className="font-bold text-slate-600 dark:text-slate-300">Taksit Planı</span>
                    <span className="font-mono font-black text-indigo-600">{yuklenenPlanlar.length} plan</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span className="font-bold text-slate-600 dark:text-slate-300">Geçmiş / 88</span>
                    <span className="font-mono font-black text-amber-600">{gecmisKayitlar.length} kayıt</span>
                  </div>
                </div>

                {smartDropboxResults.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {smartDropboxResults.map((r) => (
                      <span
                        key={r.fileName}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white dark:bg-slate-900 border border-teal-500/30 text-slate-700 dark:text-slate-200"
                      >
                        📄 {r.fileName} ➔ <strong>{r.summary}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Mod 7: TEK SORULUK EVET / HAYIR AKIŞI (TYPEFORM TARZI) */}
            {guideMode === 'yesno_flow' && (
              <div className="p-4 rounded-2xl border border-indigo-500/40 bg-indigo-500/5 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-black text-indigo-700 dark:text-indigo-300">
                  <span className="flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4" />
                    <span>Hızlı Soru-Cevap Akışı ({yesNoStep} / 3)</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((dot) => (
                      <button
                        key={dot}
                        type="button"
                        onClick={() => setYesNoStep(dot as 1 | 2 | 3)}
                        className={`w-6 h-1.5 rounded-full transition-all cursor-pointer ${
                          yesNoStep === dot ? 'bg-indigo-600 w-9' : 'bg-indigo-300/60 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {yesNoStep === 1 && (
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-black text-slate-900 dark:text-slate-100">
                        1. Elinizde SGK Dönem Borç Dökümü PDF&apos;i var mı?
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {aktifSiciller.length > 0
                          ? `Şu an ${aktifSiciller.length} sicil yüklü — sonraki soruya geçebilirsiniz.`
                          : 'Varsa doğrudan seçin; yoksa boş geçip sadece taksit / geçmiş tecil sorabilirsiniz.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          goToStep(1);
                          step1PdfInputRef.current?.click();
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Evet, PDF Seç
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          goToStep(2);
                          setYesNoStep(2);
                        }}
                        className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold cursor-pointer"
                      >
                        {aktifSiciller.length > 0 ? 'Sonraki Soru ➔' : 'Hayır, Geç ➔'}
                      </button>
                    </div>
                  </div>
                )}

                {yesNoStep === 2 && (
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-black text-slate-900 dark:text-slate-100">
                        2. Şu an devam eden veya eski bir Taksit Ödeme Planınız var mı?
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Yoksa ikinci adımı hiç doldurmadan tek tıkla atlarız.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setYesNoStep(1)}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        ◀ Geri
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          goToStep(2);
                          planPdfInputRef.current?.click();
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Evet, Plan PDF Yükle
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAktifPlanYok(true);
                          goToStep(3);
                          setYesNoStep(3);
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Hayır, Planım Yok ➔
                      </button>
                    </div>
                  </div>
                )}

                {yesNoStep === 3 && (
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-black text-slate-900 dark:text-slate-100">
                        3. Son 3 yılda ({minWindowYear}–{referenceYear}) bozulmuş başka teciliniz var mı?
                      </div>
                      <p className="text-[11px] text-slate-500">
                        &quot;Hayır&quot; derseniz hiç bekletmeden doğrudan sonuç ekranını açar.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setYesNoStep(2)}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        ◀ Geri
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          goToStep(3);
                          step3PdfInputRef.current?.click();
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Evet, 88 Çıkış PDF Yükle
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(4)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                      >
                        Hayır, Sonucu Göster ✓
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mod 8: MİNYATÜR SGK EKRAN HARİTASI ("SGK'DA NEREDE?") */}
            {guideMode === 'sgk_map' && (
              <div className="p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                    <MapIcon className="w-4 h-4" />
                    <span>SGK Portalında Hangi Menüden Alınır? (Görsel Kopya Haritası)</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'dokum', label: '1. Dönem Borç Dökümü' },
                        { id: 'plan', label: '2. Ödeme Planı' },
                        { id: 'cikis', label: '3. 88 Çıkış / Bozulan' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSgkMapTab(t.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                          sgkMapTab === t.id
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Minyatür Portal Şeması */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-[11px]">
                  <div className="sm:col-span-5 p-2.5 rounded-xl bg-slate-800 border border-slate-700 space-y-1.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {sgkMapTab === 'dokum'
                        ? 'SGK İşveren Sistemi Menüsü'
                        : sgkMapTab === 'plan'
                        ? 'MOSİP / İşveren Tecil Menüsü'
                        : 'SGK Tahsilat / MOSİP Menüsü'}
                    </div>
                    {sgkMapTab === 'dokum' && (
                      <div className="space-y-1 font-mono text-[10px]">
                        <div className="text-slate-400">▸ Borç Sorgulama / Ödeme</div>
                        <div className="pl-3 text-slate-400">▸ İşveren Borç Görüntüleme</div>
                        <div className="pl-5 px-2 py-1 rounded bg-rose-600/30 border border-rose-400 text-white font-bold flex items-center justify-between animate-pulse">
                          <span>➔ Dönem Borç Dökümü (PDF)</span>
                          <span className="text-amber-300">BURASI</span>
                        </div>
                      </div>
                    )}
                    {sgkMapTab === 'plan' && (
                      <div className="space-y-1 font-mono text-[10px]">
                        <div className="text-slate-400">▸ 6183 Tecil / Taksitlendirme</div>
                        <div className="pl-3 text-slate-400">▸ Mevcut Tecil Dosyası</div>
                        <div className="pl-5 px-2 py-1 rounded bg-rose-600/30 border border-rose-400 text-white font-bold flex items-center justify-between animate-pulse">
                          <span>➔ Taksit Ödeme Planı Yazdır</span>
                          <span className="text-amber-300">BURASI</span>
                        </div>
                      </div>
                    )}
                    {sgkMapTab === 'cikis' && (
                      <div className="space-y-1 font-mono text-[10px]">
                        <div className="text-slate-400">▸ İcra / Tecil İşlemleri</div>
                        <div className="pl-3 text-slate-400">▸ Bozulan Tecil Dosyaları</div>
                        <div className="pl-5 px-2 py-1 rounded bg-rose-600/30 border border-rose-400 text-white font-bold flex items-center justify-between animate-pulse">
                          <span>➔ Tahsilatların 88 Çıkış İşlemi</span>
                          <span className="text-amber-300">BURASI</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-7 p-2.5 rounded-xl bg-slate-950/60 border border-slate-700 flex flex-col justify-between gap-2">
                    <div className="text-[10px] font-bold text-teal-300">
                      Sistem PDF&apos;in Neresine Bakar?
                    </div>
                    {sgkMapTab === 'dokum' && (
                      <div className="font-mono text-[10px] space-y-1 text-slate-300">
                        <div className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">
                          [Üst Not: 7440 Yapılandırma varsa ≤2022/12 hariç tutulur]
                        </div>
                        <div className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                          2026/11 ve öncesi ➔ 2026/24&apos;e Eklenebilir
                        </div>
                        <div className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                          2026/12 ve sonrası ➔ Cari Ay (4/4 Kotası)
                        </div>
                      </div>
                    )}
                    {sgkMapTab === 'plan' && (
                      <div className="font-mono text-[10px] space-y-1 text-slate-300">
                        <div className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                          Satır 1..N (Boş satırın üstü) ➔ ÖDENDİ SAYILIR
                        </div>
                        <div className="px-2 py-0.5 rounded border border-dashed border-amber-400 text-amber-300 text-center">
                          ─── [BOŞ SATIR / KISMİ ÖDEME SINIRI] ───
                        </div>
                        <div className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200">
                          Alt satırlar (vadesi geçmiş) ➔ ÖDENMEMİŞ (X/4)
                        </div>
                      </div>
                    )}
                    {sgkMapTab === 'cikis' && (
                      <div className="font-mono text-[10px] space-y-1 text-slate-300">
                        <div className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-200">
                          Aynı tarihli Prim + İSP + İPC belgeleri ➔ Tek başvuru sayılır
                        </div>
                        <div className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                          Borcu dönem dökümünde sıfırsa ➔ &quot;Ödendi (Oto)&quot; olur
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mod 9: GPS TARZI TEK SATIR (Sıfır Kalabalık — Sadece Sıradaki Gerçek Buton Parlar) */}
            {guideMode === 'gps_pulse' && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between flex-wrap gap-2 text-xs font-extrabold ${
                  gpsInfo.target === 'done'
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-slate-900 text-white border-amber-400/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
                  <span>{gpsInfo.text}</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/10 text-amber-200">
                  {gpsInfo.doneText}
                </span>
              </div>
            )}

            {/* Mod 10: TÜRKÇE SESLİ REHBER (Web Speech API) */}
            {guideMode === 'voice_guide' && (
              <div className="px-3.5 py-2.5 rounded-2xl border border-teal-500/40 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      voiceSpeaking ? 'bg-teal-500 animate-pulse' : 'bg-slate-800'
                    }`}
                  >
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-teal-300">
                      Türkçe Sesli Rehber {voiceSpeaking ? '• Konuşuyor...' : '• Hazır'}
                    </div>
                    <p className="text-[11px] text-slate-200 truncate">
                      {voiceCaption || 'Adım değiştikçe sesli yönlendirme otomatik okunur.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speakTurkish(
                        voiceCaption ||
                          'Birinci adımda dönem borç dökümü PDF dosyanızı seçerek başlayabilirsiniz.'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Tekrar Oku</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopTurkishVoice}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>Sustur</span>
                  </button>
                </div>
              </div>
            )}
            {/* ================= ADIM 1: DÖNEM BORÇ DÖKÜMÜ ================= */}
            {activeStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 text-[10px] font-extrabold">
                      👉 ŞİMDİ NE YAPMALISINIZ? (ADIM 1 / 3)
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                      SGK Dönem Borç Dökümünüzü Buraya Yükleyin veya Yapıştırın
                    </h3>
                    <p className="text-xs text-slate-500">
                      Sistem buradan hangi aylarınızın <strong>2026/11 öncesi (eklenebilir)</strong>, hangilerinin <strong>2026/12 ve sonrası (cari ay)</strong> olduğunu otomatik çıkarır.
                    </p>
                  </div>
                </div>

                {dokumDonemleri.length > 0 && yuklenenSiciller.length === 0 && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        Üstteki SGK Dönem Borç Dökümü panelinden{' '}
                        <strong>
                          {aktifSiciller.length > 1
                            ? `${aktifSiciller.length} sicil (${dokumDonemleri.length} dönem)`
                            : `${dokumDonemleri.length} dönem`}
                        </strong>{' '}
                        otomatik alındı! İsterseniz doğrudan 2. Adıma geçebilirsiniz.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span>2. Adıma Geç</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch pt-2">
                  {/* PDF Yükleme Alanı + Baloncuk Rehber */}
                  <div
                    data-spotlight-id="step1-upload"
                    className="relative p-4 rounded-2xl border-2 border-dashed border-indigo-400/60 bg-indigo-500/5 flex flex-col items-center justify-center text-center space-y-3"
                  >
                    {showGuideBubble && (
                      <div className="relative w-full max-w-sm rounded-2xl bg-slate-900 dark:bg-teal-700 text-white px-3.5 py-2.5 text-left shadow-xl border border-slate-700 dark:border-teal-400 animate-bubble-float">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <MessageCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                            <p className="text-[11px] leading-snug font-medium">
                              {yuklenenSiciller.length > 0 ? (
                                <>
                                  <strong>{yuklenenSiciller.length} sicil yüklendi!</strong> Başka sicil PDF&apos;niz varsa <strong>&quot;+ Başka Sicil PDF Ekle&quot;</strong>ye basın; tümünü yüklediyseniz sağ alttan <strong>&quot;2. Adıma Geç&quot;</strong>in.
                                </>
                              ) : dokumDonemleri.length > 0 ? (
                                <>
                                  <strong>Harika!</strong> Dökümünüz yukarıdan otomatik alındı. Başka PDF eklemek istemiyorsanız sağ alttaki <strong>&quot;2. Adıma Geç&quot;</strong> butonuna tıklayın.
                                </>
                              ) : (
                                <>
                                  <strong>Çoklu Sicil / PDF Desteği:</strong> 3 siciliniz varsa <strong>3 PDF&apos;yi birlikte seçebilir</strong> veya aşağıdaki butona basıp <strong>tek tek peş peşe</strong> ekleyebilirsiniz.
                                </>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setGuideMode('off')}
                            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                            title="Baloncuğu gizle"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-slate-900 dark:bg-teal-700 border-r border-b border-slate-700 dark:border-teal-400" />
                      </div>
                    )}
                    <input
                      ref={step1PdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      onChange={handleStep1PdfUpload}
                      className="hidden"
                    />
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md animate-guide-beacon">
                      <FileUp className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                        SGK Dönem Borç Dökümü PDF&apos;lerini Seçin (Çoklu)
                        {renderTooltipPin(
                          'tip-step1-upload',
                          'Bu Belge Nereden Alınır?',
                          'SGK İşveren Sistemi > Borç Sorgulama > Dönem Borç Dökümü ekranından PDF olarak indirin. Birden fazla işyeri siciliniz varsa tümünü seçebilirsiniz.'
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Birden fazla PDF&apos;yi (ör. 3 sicil = 3 PDF) aynı anda seçebilir veya peş peşe ekleyebilirsiniz.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={step1PdfLoading}
                      onClick={() => step1PdfInputRef.current?.click()}
                      className={`px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all ${
                        guideMode === 'gps_pulse' && gpsInfo.target === 'step1-upload-btn'
                          ? 'ring-4 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.6)] animate-pulse scale-105'
                          : ''
                      }`}
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>
                        {step1PdfLoading
                          ? 'PDF Okunuyor...'
                          : yuklenenSiciller.length > 0
                          ? '+ Başka Sicil PDF Ekle (Çoklu)'
                          : 'Dönem Borç Dökümü PDF Yükle (Çoklu)'}
                      </span>
                    </button>
                  </div>

                  {/* Alternatif: Metin Yapıştır */}
                  <div className="space-y-2 flex flex-col">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Veya dönem borç metnini / dönem listesini yapıştırın (çoklu sicil alt alta):
                    </label>
                    <textarea
                      value={step1RawText}
                      onChange={(e) => handleStep1TextProcess(e.target.value)}
                      rows={4}
                      placeholder="Örn: SGK dökümünden kopyaladığınız satırlar veya 3 işyerinin dökümlerini alt alta yapıştırın..."
                      className="form-control-custom text-xs font-mono flex-1 resize-y"
                    />
                  </div>
                </div>

                {/* Yüklenen Siciller / Üst Panelden Gelen Siciller (7440 Yapılandırma Kontrolü ile) */}
                {aktifSiciller.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-between flex-wrap gap-2">
                      <span>
                        Analize Girecek İşyeri Sicilleri ({aktifSiciller.length} İşyeri)
                        {renderTooltipPin(
                          'tip-step1-7440',
                          '7440 Af Kontrolü Nasıl Çalışır?',
                          'Dökümde 7440 yapılandırma ibaresi geçiyorsa ≤2022/12 borçları tecil toplamından otomatik düşülür; yalnızca 2023/01 sonrası hesaplanır. İsterseniz karttan elle de açıp kapatabilirsiniz.'
                        )}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        7440 varsa ≤2022/12 otomatik hariç tutulur ✓
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {sicilBazliOzetler.map((s) => (
                        <div
                          key={s.id}
                          className="p-2.5 rounded-xl border bg-white dark:bg-slate-900/60 flex flex-col justify-between gap-2 text-xs"
                          style={{ borderColor: 'var(--border-primary)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-black text-slate-900 dark:text-slate-100 truncate">
                                {s.etiket}
                              </div>
                              {s.unvan && (
                                <div className="text-[10px] text-slate-500 truncate">{s.unvan}</div>
                              )}
                              <div className="text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                                {s.eklenebilir.length} eklenebilir • {s.cari.length} cari ay
                                {s.haric7440.length > 0 && ` • ${s.haric7440.length} adet 7440 hariç`}
                              </div>
                            </div>
                            {yuklenenSiciller.some((y) => y.id === s.id) && (
                              <button
                                type="button"
                                onClick={() => handleRemoveYuklenenSicil(s.id)}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0 p-0.5"
                                title="Bu sicili listeden çıkar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSicil7440(s.id, Boolean(s.has7440))}
                            className={`w-full px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer text-left flex items-center justify-between ${
                              s.has7440
                                ? 'bg-violet-600/15 text-violet-800 dark:text-violet-200 border-violet-500/40'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-violet-400'
                            }`}
                            title="Dökümde 7440 yapılandırması varsa ≤2022/12 dönemler hariç tutulup yalnızca 2023/01 sonrası hesaplanır"
                          >
                            <span>7440 Yapılandırma (≤2022/12 Hariç)</span>
                            <span className="font-black">{s.has7440 ? 'AÇIK ✓' : 'Yok'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step1Note && (
                  <p className="text-xs font-bold text-teal-700 dark:text-teal-300">{step1Note}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t flex-wrap gap-2" style={{ borderColor: 'var(--border-primary)' }}>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-2 cursor-pointer"
                  >
                    Dökümüm şu an yok, sadece taksit/geçmiş tecil soracağım ➔
                  </button>
                  <button
                    type="button"
                    data-spotlight-id="step1-next"
                    onClick={() => goToStep(2)}
                    className={`px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all ${
                      guideMode === 'gps_pulse' && gpsInfo.target === 'step1-next'
                        ? 'ring-4 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.6)] animate-pulse scale-105'
                        : ''
                    }`}
                  >
                    <span>2. Adıma Geç: Taksit Planı</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= ADIM 2: TAKSİT ÖDEME PLANLARI ================= */}
            {activeStep === 2 && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 text-[10px] font-extrabold">
                    👉 ŞİMDİ NE YAPMALISINIZ? (ADIM 2 / 3)
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                    Varsa Taksit Ödeme Planlarınızı Buraya Yükleyin
                  </h3>
                  <p className="text-xs text-slate-500">
                    Devam eden veya eski taksit planı PDF&apos;lerinizi (birden fazla da seçebilirsiniz) yükleyin. Sistem ödenmemiş taksit (`X/4`), `+12 taksit` hakkı ve geçmiş başvuru tarihlerini otomatik çıkarır.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch pt-2">
                  <div
                    data-spotlight-id="step2-upload"
                    className="relative p-4 rounded-2xl border-2 border-dashed border-indigo-400/60 bg-indigo-500/5 flex flex-col items-center justify-center text-center space-y-3"
                  >
                    {showGuideBubble && (
                      <div className="relative w-full max-w-sm rounded-2xl bg-slate-900 dark:bg-teal-700 text-white px-3.5 py-2.5 text-left shadow-xl border border-slate-700 dark:border-teal-400 animate-bubble-float">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <MessageCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                            <p className="text-[11px] leading-snug font-medium">
                              <strong>2. Adım:</strong> Varsa <strong>Taksit Ödeme Planı PDF&apos;lerinizi</strong> (birden fazla seçebilirsiniz) aşağıdaki butondan yükleyin. Hiç aktif teciliniz yoksa <strong>&quot;Aktif Planım Yok, Geç&quot;</strong> butonuna tıklayın.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setGuideMode('off')}
                            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                            title="Baloncuğu gizle"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-slate-900 dark:bg-teal-700 border-r border-b border-slate-700 dark:border-teal-400" />
                      </div>
                    )}
                    <input
                      ref={planPdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      onChange={handlePlanPdfUpload}
                      className="hidden"
                    />
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md animate-guide-beacon">
                      <ClipboardPaste className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                        Taksit Ödeme Planı PDF&apos;lerini Seçin (Çoklu)
                        {renderTooltipPin(
                          'tip-step2-upload',
                          'Ödeme Planı Nasıl Okunur?',
                          'SGK Tecil Ödeme Planı PDF\'indeki boş satırın üzerindeki taksitler ödendi sayılır; boş satırın altındakilerden vadesi geçmiş olanlar ödenmemiş (X/4) olarak hesaplanır.'
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Hem aktif planı denetler hem de 3. adımdaki geçmiş listesini otomatik doldurur.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        disabled={planPdfLoading}
                        onClick={() => planPdfInputRef.current?.click()}
                        className={`px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all ${
                          guideMode === 'gps_pulse' && gpsInfo.target === 'step2-upload-btn'
                            ? 'ring-4 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.6)] animate-pulse scale-105'
                            : ''
                        }`}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>
                          {planPdfLoading
                            ? 'Planlar Okunuyor...'
                            : yuklenenPlanlar.length > 0
                            ? '+ Başka Plan PDF Ekle'
                            : 'Taksit Planı PDF Yükle (Çoklu)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAktifPlanYok(true);
                          goToStep(3);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Aktif Planım Yok, Geç ➔
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {yuklenenPlanlar.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {yuklenenPlanlar.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applyPlanToStep2(p)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                              activePlanId === p.id
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            <span className="truncate max-w-[130px]">{p.fileName}</span>
                            {p.sicilNo && (
                              <span className="opacity-75 font-mono">({formatSicilShort(p.sicilNo)})</span>
                            )}
                            <span className="opacity-80">
                              • {p.durum === 'devam' ? 'Aktif' : p.durum === 'bozuldu' ? 'Bozuldu' : 'Kapandı'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <textarea
                      value={taksitPlanRaw}
                      onChange={(e) => {
                        setAktifPlanYok(false);
                        setTaksitPlanRaw(e.target.value);
                      }}
                      rows={3}
                      placeholder="Veya ödeme planı satırlarını buraya yapıştırıp 'Çözümle'ye basın..."
                      className="form-control-custom text-xs font-mono resize-y"
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2 rounded-xl border bg-white dark:bg-slate-900/50" style={{ borderColor: 'var(--border-primary)' }}>
                        <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Ödenmemiş</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={manuelOdenmemis}
                            onChange={(e) => {
                              setAktifPlanYok(false);
                              setManuelOdenmemis(e.target.value.replace(/[^\d]/g, ''));
                            }}
                            placeholder="0"
                            className="w-full bg-transparent font-mono font-black text-xs focus:outline-none"
                          />
                          <span className="text-[11px] font-mono text-slate-400">/ 4</span>
                        </div>
                      </div>
                      <div className="p-2 rounded-xl border bg-white dark:bg-slate-900/50" style={{ borderColor: 'var(--border-primary)' }}>
                        <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Kalan Taksit</label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={manuelKalanTaksit}
                            onChange={(e) => {
                              setAktifPlanYok(false);
                              setManuelKalanTaksit(e.target.value.replace(/[^\d]/g, ''));
                            }}
                            placeholder="0"
                            className="w-full bg-transparent font-mono font-black text-xs focus:outline-none"
                          />
                          <span className="text-[10px] font-bold text-slate-400">Ay</span>
                        </div>
                      </div>
                      <div className="p-2 rounded-xl border bg-white dark:bg-slate-900/50" style={{ borderColor: 'var(--border-primary)' }}>
                        <label className="text-[10px] font-bold text-slate-500 block mb-0.5">03.12.26 Öncesi?</label>
                        <select
                          value={manuelPre20261203}
                          onChange={(e) => setManuelPre20261203(e.target.value as 'oto' | 'evet' | 'hayir')}
                          className="w-full bg-transparent font-bold text-[11px] focus:outline-none"
                        >
                          <option value="oto">Oto</option>
                          <option value="evet">Evet</option>
                          <option value="hayir">Hayır</option>
                        </select>
                      </div>
                    </div>

                    {taksitPlanRaw.trim() && (
                      <button
                        type="button"
                        onClick={handleCozumlePlan}
                        className="w-full py-1.5 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-600 hover:text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Yapıştırılan Metni Çözümle
                      </button>
                    )}
                    {planAnalizNotu && (
                      <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                        {planAnalizNotu}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t flex-wrap gap-2" style={{ borderColor: 'var(--border-primary)' }}>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>1. Adıma Dön</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className={`px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all ${
                      guideMode === 'gps_pulse' && gpsInfo.target === 'step2-next'
                        ? 'ring-4 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.6)] animate-pulse scale-105'
                        : ''
                    }`}
                  >
                    <span>3. Adıma Geç: Geçmiş Kontrol</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= ADIM 3: GEÇMİŞ TECİL BAŞVURULARI ================= */}
            {activeStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 text-[10px] font-extrabold">
                    👉 SON KONTROL (ADIM 3 / 3)
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                    Son 3 Yılda ({minWindowYear}–{referenceYear}) Başka Tecil Başvurunuz Var mı?
                  </h3>
                  <p className="text-xs text-slate-500">
                    2026/7 Genelgesi gereği son 3 takvim yılında borcu ödenmemiş <strong>3 bozulmuş tecil</strong> varsa yenisi yapılmaz; borcu kapatılan bozulmalar sayılmaz. Başka başvurunuz yoksa doğrudan sonucu görebilirsiniz.
                  </p>
                </div>

                {/* Adım 3 PDF Yükleme Kutusu (Bozulan Taksit / 88 Çıkış / Eski Plan PDF) */}
                <div className="p-3.5 rounded-2xl border-2 border-dashed border-indigo-400/60 bg-indigo-500/5 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileUp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                          Bozulan Taksit / 88 Çıkış Tahsilat veya Geçmiş Tecil PDF&apos;si Yükle (Opsiyonel)
                          {renderTooltipPin(
                            'tip-step3-upload',
                            'Aynı Günlü Prim / İSP / İPC Belgeleri',
                            'Aynı tarihte düzenlenmiş Prim, İSP ve İPC bozulma belgeleri tek bir tecil başvurusu olarak gruplanır (3 ayrı hak düşmez).'
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          SGK&apos;dan aldığınız &quot;Bozulan Takside Ait Tahsilatların 88 Çıkış İşlemi&quot; veya eski taksit planı PDF&apos;lerini (çoklu) yükleyebilirsiniz.
                        </p>
                      </div>
                    </div>
                    <input
                      ref={step3PdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      multiple
                      onChange={handleStep3PdfUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={step3PdfLoading}
                      onClick={() => step3PdfInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0 transition-colors"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>{step3PdfLoading ? 'PDF Okunuyor...' : 'Geçmiş Tecil / 88 Çıkış PDF Yükle'}</span>
                    </button>
                  </div>

                  {step3PdfNote && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-[11px] font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">
                      {step3PdfNote}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Tarih Ekleme Formu */}
                  <form
                    onSubmit={handleAddKayit}
                    className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-3"
                    style={{ borderColor: 'var(--border-primary)' }}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Başvuru / Tecil Tarihi:</label>
                        <input
                          type="date"
                          value={yeniTarih}
                          onChange={(e) => setYeniTarih(e.target.value)}
                          className="form-control-custom text-xs py-1.5"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Durumu:</label>
                        <select
                          value={yeniDurum}
                          onChange={(e) => setYeniDurum(e.target.value as 'devam' | 'kapandi' | 'bozuldu')}
                          className="form-control-custom text-xs py-1.5"
                        >
                          <option value="bozuldu">Bozuldu</option>
                          <option value="devam">Devam Ediyor</option>
                          <option value="kapandi">Tamamen Kapandı</option>
                        </select>
                      </div>
                    </div>

                    {yeniDurum === 'bozuldu' && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Bozulan tecilin borcu ödendi mi?
                        </span>
                        <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-primary)' }}>
                          <button
                            type="button"
                            onClick={() => setYeniBorcOdendi(false)}
                            className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                              !yeniBorcOdendi
                                ? 'bg-rose-600 text-white'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Hayır
                          </button>
                          <button
                            type="button"
                            onClick={() => setYeniBorcOdendi(true)}
                            className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                              yeniBorcOdendi
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Evet Ödendi
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!yeniTarih}
                      className="w-full py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-600 hover:text-white disabled:opacity-40 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Listeye Ekle</span>
                    </button>
                  </form>

                  {/* Kayıtlı Liste & Sayaç */}
                  <div
                    className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 flex flex-col justify-between space-y-3"
                    style={{ borderColor: 'var(--border-primary)' }}
                  >
                    {gecmisKayitlar.length === 0 ? (
                      <div className="text-xs text-slate-500 text-center py-6">
                        Kayıtlı geçmiş tecil yok. Başka teciliniz yoksa sağ alttan doğrudan sonucu görüntüleyin.
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-48 overflow-y-auto">
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="border-b text-slate-500" style={{ borderColor: 'var(--border-primary)' }}>
                              <th className="text-left py-1.5 font-bold">Tarih</th>
                              <th className="text-left py-1.5 font-bold">Durum / Belge</th>
                              <th className="text-left py-1.5 font-bold">Borç Ödendi mi</th>
                              <th className="w-6"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y" style={{ borderColor: 'var(--border-primary)' }}>
                            {resolvedGecmisKayitlar.map((k) => (
                              <tr key={k.id}>
                                <td className="py-2 font-mono font-semibold">
                                  <input
                                    type="date"
                                    value={k.tarih}
                                    onChange={(e) => handleUpdateKayitTarih(k.id, e.target.value)}
                                    className="bg-transparent font-mono font-semibold text-[11px] focus:outline-none border-b border-dashed border-slate-300 dark:border-slate-700"
                                    title="Başvuru / ödeme tarihini gerekirse düzenleyin"
                                  />
                                </td>
                                <td className="py-2 font-bold">
                                  {k.durum === 'bozuldu' ? (
                                    <span className="text-rose-600 dark:text-rose-400">Bozuldu</span>
                                  ) : k.durum === 'devam' ? (
                                    <span className="text-teal-600 dark:text-teal-400">Devam Ediyor</span>
                                  ) : (
                                    <span className="text-emerald-600 dark:text-emerald-400">Kapandı</span>
                                  )}
                                  {k.detayNot && (
                                    <div className="text-[10px] font-normal text-slate-500 truncate max-w-[175px]" title={k.detayNot}>
                                      {k.detayNot}
                                    </div>
                                  )}
                                  {k.durum === 'bozuldu' && k.otoAciklama && (
                                    <div
                                      className={`text-[10px] font-semibold leading-tight mt-0.5 ${
                                        k.resolvedOdendi
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : 'text-amber-700 dark:text-amber-300'
                                      }`}
                                    >
                                      {k.otoAciklama}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2">
                                  {k.durum === 'bozuldu' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleKayitOdendi(k.id)}
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                        k.resolvedOdendi
                                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                          : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                      }`}
                                      title="Otomatik tespiti değiştirmek için tıklayın"
                                    >
                                      {k.resolvedOdendi
                                        ? `Evet Ödendi${k.otoKaynak === 'dokum' || k.otoKaynak === 'plan' ? ' (Oto)' : ''}`
                                        : `Hayır${k.otoKaynak === 'dokum' ? ' (Oto)' : ''}`}
                                    </button>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td className="py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveKayit(k.id)}
                                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="pt-2 border-t flex items-center justify-between flex-wrap gap-2 text-xs font-bold" style={{ borderColor: 'var(--border-primary)' }}>
                      <span>
                        Son 3 Yıl Tekil İhlal: {gecmisAnalizi.aktifEngelSayisi} / 3
                        {gecmisAnalizi.hamBozulmaSatirSayisi > gecmisAnalizi.tekilBozulmaSayisi && (
                          <span className="ml-1.5 text-[10px] font-semibold text-teal-600 dark:text-teal-400">
                            ({gecmisAnalizi.hamBozulmaSatirSayisi} kayıt/belge ➔ aynı gün Prim/İSP/İPC = {gecmisAnalizi.tekilBozulmaSayisi} başvuru)
                          </span>
                        )}
                      </span>
                      {gecmisAnalizi.yeniTecilEngelli ? (
                        <span className="text-rose-600 dark:text-rose-400">Yeni Tecil Engelli ✕</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Engel Yok ✓</span>
                      )}
                    </div>
                  </div>
                </div>

                {showGuideBubble && (
                  <div className="flex justify-end">
                    <div className="relative max-w-md rounded-2xl bg-slate-900 dark:bg-teal-700 text-white px-3.5 py-2.5 shadow-xl border border-slate-700 dark:border-teal-400 animate-bubble-float">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <MessageCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                          <p className="text-[11px] leading-snug font-medium">
                            <strong>Son Adım:</strong> Son 3 yılda bozulan başka teciliniz varsa soldan tarih ekleyip durumunu seçin; başka yoksa doğrudan aşağıdaki yeşil <strong>&quot;Analizi Tamamla &amp; Sonucu Göster&quot;</strong> butonuna tıklayın!
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGuideMode('off')}
                          className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                          title="Baloncuğu gizle"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="absolute -bottom-1.5 right-10 w-3 h-3 rotate-45 bg-slate-900 dark:bg-teal-700 border-r border-b border-slate-700 dark:border-teal-400" />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t flex-wrap gap-2" style={{ borderColor: 'var(--border-primary)' }}>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>2. Adıma Dön</span>
                  </button>
                  <button
                    type="button"
                    data-spotlight-id="step3-finish"
                    onClick={() => goToStep(4)}
                    className={`px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer animate-guide-beacon transition-all ${
                      guideMode === 'gps_pulse' && gpsInfo.target === 'step3-finish'
                        ? 'ring-4 ring-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.75)] scale-105'
                        : ''
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Analizi Tamamla &amp; Sonucu Göster</span>
                  </button>
                </div>
              </div>
            )}

            {/* ================= ADIM 4: SONUÇ & YOL HARİTASI ================= */}
            {activeStep === 4 && (
              <div className="space-y-4">
                {showGuideBubble && (
                  <div className="relative max-w-xl rounded-2xl bg-slate-900 dark:bg-teal-700 text-white px-3.5 py-2.5 shadow-xl border border-slate-700 dark:border-teal-400 animate-bubble-float">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <MessageCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <p className="text-[11px] leading-snug font-medium">
                          <strong>Sonuç Hazır:</strong> En üstte ana kararınızı, altındaki 3 kutuda ise geçmiş tecil hakkınızı, eksik taksit / +12 ay durumunuzu ve cari ay riskinizi görebilirsiniz.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGuideMode('off')}
                        className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                        title="Baloncuğu gizle"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="absolute -bottom-1.5 left-10 w-3 h-3 rotate-45 bg-slate-900 dark:bg-teal-700 border-r border-b border-slate-700 dark:border-teal-400" />
                  </div>
                )}

                {/* Çoklu Sicil Seçici Sekmeleri */}
                {aktifSiciller.length > 1 && (
                  <div className="p-3 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                        Sicil Görünümü ({aktifSiciller.length} İşyeri): SGK&apos;da cari ay ve tecil sicil bazında ayrı izlenir
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedResultSicilId('all')}
                          className={`px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                            selectedResultSicilId === 'all'
                              ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          Tüm Siciller ({aktifSiciller.length})
                        </button>
                        {sicilBazliOzetler.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedResultSicilId(s.id)}
                            className={`px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-all flex items-center gap-1 ${
                              selectedResultSicilId === s.id
                                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            <span>{s.etiket}</span>
                            {s.cariRisk && <span className="text-amber-500">⚠️</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Büyük Karar Kartı */}
                <div
                  className={`p-4 rounded-2xl border-2 flex items-center justify-between flex-wrap gap-3 ${
                    gecmisAnalizi.yeniTecilEngelli
                      ? 'bg-rose-500/10 border-rose-500/50 text-rose-950 dark:text-rose-100'
                      : taksitBozulduMu || cariYilSayaclari.donemler.length >= 4 || (selectedResultSicilId === 'all' && anySicilCariRisk)
                      ? 'bg-amber-500/10 border-amber-500/50 text-amber-950 dark:text-amber-100'
                      : 'bg-emerald-500/10 border-emerald-500/50 text-emerald-950 dark:text-emerald-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {gecmisAnalizi.yeniTecilEngelli ? (
                      <XCircle className="w-8 h-8 text-rose-600 shrink-0" />
                    ) : taksitBozulduMu || cariYilSayaclari.donemler.length >= 4 || (selectedResultSicilId === 'all' && anySicilCariRisk) ? (
                      <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm sm:text-base font-black">
                        {gecmisAnalizi.yeniTecilEngelli
                          ? 'Yeni Tecil Yapılamaz (Son 3 Yılda 3 Bozulma Sınırı Doldu)'
                          : taksitBozulduMu
                          ? 'Mevcut Tecilde 4 Taksit İhlali Var — Yeni Tecil / Yeniden Başvuru Gerekir'
                          : cariYilSayaclari.donemler.length >= 4 || (selectedResultSicilId === 'all' && anySicilCariRisk)
                          ? `${cariYilSayaclari.yil} Yılında 4 Cari Ay Riski! Tecil Bozulma Tehlikesi`
                          : 'Uygunluk Sağlandı — Tecil / Ekleme İşlemi Yapılabilir'}
                      </div>
                      <p className="text-xs opacity-85 font-medium">
                        {gecmisAnalizi.yeniTecilEngelli
                          ? 'Önce borcu ödenmemiş bozulan tecillerden en az birini tamamen kapatmanız gerekir.'
                          : seciliSicilNesnesi
                          ? `Seçili işyeri (${seciliSicilNesnesi.sicilNo ? formatSicilShort(seciliSicilNesnesi.sicilNo) : seciliSicilNesnesi.sourceName || 'Sicil'}) için dönem ve cari ay özetidir.`
                          : 'Aşağıdaki 3 özet kutusundan eklenebilecek dönemleri, eksik taksitleri ve cari ay sınırını görebilirsiniz.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Verileri Düzenle
                  </button>
                </div>

                {/* 3 Özet Kartı */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Özet 1: Geçmiş Tecil */}
                  <div className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-teal-600" />
                        <span>1. Geçmiş Tecil Hakkı</span>
                      </span>
                      <span className="font-mono">{gecmisAnalizi.aktifEngelSayisi} / 3</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {gecmisAnalizi.yeniTecilEngelli
                        ? `${minWindowYear}–${referenceYear} arasında borcu kapanmamış 3 tekil bozulma başvurusu bulunduğundan yeni tecil engellidir.`
                        : `${minWindowYear}–${referenceYear} penceresinde ${gecmisAnalizi.aktifEngelSayisi} tekil ödenmemiş bozulma başvurusu${gecmisAnalizi.kapananBozulmaSayisi > 0 ? ` (${gecmisAnalizi.kapananBozulmaSayisi} borcu kapanmış bozulma hariç)` : ''} var; yeni tecile engel bulunmuyor.`}
                      {gecmisAnalizi.hamBozulmaSatirSayisi > gecmisAnalizi.tekilBozulmaSayisi && (
                        <span className="block mt-1 text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                          Not: Aynı tarihteki {gecmisAnalizi.hamBozulmaSatirSayisi} Prim/İSP/İPC kaydı 1 başvuru olarak birleştirildi.
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Özet 2: Taksit Planı */}
                  <div className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="flex items-center gap-1.5">
                        <ClipboardPaste className="w-4 h-4 text-teal-600" />
                        <span>2. Taksit &amp; +12 Ay</span>
                      </span>
                      <span className="font-mono">
                        {aktifPlanYok ? 'Plan Yok' : `${effectiveOdenmemis ?? 0} / 4 Eksik`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {aktifPlanYok
                        ? 'Aktif plan seçilmedi; doğrudan 2026/24 kapsamında yeni başvuru (48 aya kadar raporsuz) yapılabilir.'
                        : taksitBozulduMu
                        ? `${effectiveOdenmemis} ödenmemiş taksit nedeniyle mevcut plan bozulma sınırını aşmıştır.`
                        : cariYilSayaclari.donemler.length >= 4
                        ? `Taksit eksiği yok (${effectiveOdenmemis ?? 0}/4) ancak ${cariYilSayaclari.donemler.length} cari ay birikmesi tecili bozma sınırında! Ek borç eklemeden önce cari aylar kapatılmalıdır.`
                        : effectiveOdenmemis === 0
                        ? `Eksik taksit yok; 2026/11 öncesi ek borç eklenebilir${isArti12Uygun && effectiveKalan !== null ? ` ve +12 ay (${effectiveKalan} ➔ ${Math.min(48, effectiveKalan + 12)}) uzatma uygundur.` : effectiveIsPre && effectiveKalan !== null && effectiveKalan > 36 ? ' (49–72 ay planlarda +12 ay uygulanmaz, faiz otomatik %18 olur).' : '.'}`
                        : `${effectiveOdenmemis} ödenmemiş taksit bulunduğu için ek borç eklemeden önce eksik taksit ödenmelidir.`}
                    </p>
                  </div>

                  {/* Özet 3: Dönem Ekleme & Cari Ay */}
                  <div className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-teal-600" />
                        <span>3. Dönem &amp; Cari Ay</span>
                      </span>
                      <span className="font-mono">
                        {eklenebilir202624.length} + {kapsamDisiCari.length} Ay
                      </span>
                    </div>
                    <div className="space-y-1 text-[11px]">
                      {haric7440Donemler.length > 0 && (
                        <div className="text-violet-700 dark:text-violet-300 font-bold">
                          🛡️ 7440 Af Kapsamı (≤2022/12 Hariç):{' '}
                          {haric7440Donemler.map((d) => d.donem).slice(0, 4).join(', ')}
                          {haric7440Donemler.length > 4 ? ` +${haric7440Donemler.length - 4} ay` : ''}
                          {haric7440Toplam > 0 ? ` (${formatTL(haric7440Toplam)} ₺ hesap dışı)` : ''}
                        </div>
                      )}
                      <div className="text-emerald-700 dark:text-emerald-300 font-bold">
                        ✓ 2026/24&apos;e Eklenebilir ({haric7440Donemler.length > 0 ? '2023/01–2026/11' : '≤2026/11'}):{' '}
                        {eklenebilir202624.length > 0
                          ? eklenebilir202624.map((d) => d.donem).join(', ')
                          : 'Yok'}
                      </div>
                      <div className="text-amber-700 dark:text-amber-300 font-bold">
                        ⚠️ Cari Ay / Kapsam Dışı (≥2026/12):{' '}
                        {kapsamDisiCari.length > 0
                          ? `${kapsamDisiCari.map((d) => d.donem).join(', ')} (${cariYilSayaclari.yil} kotası: ${cariYilSayaclari.donemler.length}/4)`
                          : 'Yok'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sicil Bazlı Karşılaştırma Tablosu (Birden fazla sicil yüklendiğinde) */}
                {sicilBazliOzetler.length > 1 && (
                  <div className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2" style={{ borderColor: 'var(--border-primary)' }}>
                    <div className="text-xs font-black text-slate-800 dark:text-slate-100">
                      Sicil Bazlı Karşılaştırma Özeti ({sicilBazliOzetler.length} İşyeri)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="border-b text-slate-500" style={{ borderColor: 'var(--border-primary)' }}>
                            <th className="text-left py-1.5 font-bold">Sicil / Dosya</th>
                            <th className="text-left py-1.5 font-bold">2026/11 Öncesi (2026/24)</th>
                            <th className="text-left py-1.5 font-bold">Cari Ay (≥2026/12)</th>
                            <th className="text-right py-1.5 font-bold">Eklenebilir Tutar</th>
                            <th className="text-right py-1.5 font-bold">Durum</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--border-primary)' }}>
                          {sicilBazliOzetler.map((s) => (
                            <tr
                              key={s.id}
                              onClick={() => setSelectedResultSicilId(s.id)}
                              className={`cursor-pointer transition-colors hover:bg-teal-500/5 ${
                                selectedResultSicilId === s.id ? 'bg-teal-500/10' : ''
                              }`}
                            >
                              <td className="py-2 font-bold text-slate-800 dark:text-slate-100">
                                <div>{s.etiket}</div>
                                {s.unvan && <div className="text-[10px] font-normal text-slate-500">{s.unvan}</div>}
                                {s.haric7440.length > 0 && (
                                  <div className="text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                    🛡️ 7440 Hariç: {s.haric7440.length} ay (≤2022/12)
                                  </div>
                                )}
                              </td>
                              <td className="py-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                                {s.eklenebilir.length > 0 ? s.eklenebilir.map((d) => d.donem).join(', ') : 'Yok'}
                              </td>
                              <td className="py-2 text-amber-700 dark:text-amber-300 font-semibold">
                                {s.cari.length > 0
                                  ? `${s.cari.map((d) => d.donem).join(', ')} (${s.maxYilEntry.donemler.length}/4)`
                                  : '0 / 4'}
                              </td>
                              <td className="py-2 text-right font-mono font-bold">
                                {s.toplamEklenebilirTutar > 0 ? `${formatTL(s.toplamEklenebilirTutar)} ₺` : '—'}
                              </td>
                              <td className="py-2 text-right font-extrabold">
                                {s.cariRisk ? (
                                  <span className="text-amber-600 dark:text-amber-400">Cari Risk ⚠️</span>
                                ) : (
                                  <span className="text-emerald-600 dark:text-emerald-400">Uygun ✓</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Detaylı Dönem ve Tutar Özeti */}
                {(eklenebilirToplam > 0 || haric7440Donemler.length > 0) && (
                  <div className="p-3 rounded-xl border bg-emerald-500/5 border-emerald-500/30 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">
                        2026/24 Kapsamındaki ({eklenebilir202624.length} Dönem{haric7440Donemler.length > 0 ? ' • 7440 Sonrası 2023/01–2026/11' : ''}) Toplam Tutar:
                      </span>
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-300">
                        {formatTL(eklenebilirToplam)} ₺
                      </span>
                    </div>
                    {haric7440Donemler.length > 0 && (
                      <div className="text-[11px] font-semibold text-violet-800 dark:text-violet-300">
                        🛡️ 7440 Yapılandırma Notu: ≤2022/12 dönemler ({haric7440Donemler.length} ay{haric7440Toplam > 0 ? ` • ${formatTL(haric7440Toplam)} ₺` : ''}) af/yapılandırma kapsamında olduğu için tecil hesabına katılmadı; yalnızca 7440 sonrası dönemler hesaplandı.
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Yasal Şartlar & Belge / Teminat Kontrolü (2026/24 & 6183/48) */}
                <div className="p-3.5 rounded-2xl border bg-white dark:bg-slate-900/50 space-y-2.5" style={{ borderColor: 'var(--border-primary)' }}>
                  <div className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center justify-between flex-wrap gap-2">
                    <span>
                      4. Kanuni Şartlar &amp; Belge / Teminat Kontrolü (2026/24 &amp; 6183/48)
                      {renderTooltipPin(
                        'tip-step4-rules',
                        '2026/24 Temel Eşikleri',
                        '≤48 ay vadede mali rapor istenmez. 49–72 ay için borç türü bazında 900.000 TL (Ek-1/b vs Ek-1/a) ve 10.000.000 TL teminat sınırı uygulanır. +12 ay uzatma yalnızca ≤36 ay planlarda geçerlidir.'
                      )}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300">
                      Son Başvuru &amp; İlk Taksit: 01.02.2027
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-800/40 space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">İlk Taksit (Peşinat) &amp; Süre</div>
                      <p className="text-slate-600 dark:text-slate-300 leading-snug">
                        <strong>%18 faiz</strong> için Ek-1 başvurusu ve ilk taksit en geç <strong>01.02.2027</strong>&apos;ye kadar ödenmelidir.
                        {tahminiIlkTaksit48 > 0 && (
                          <span className="block mt-1 font-mono font-bold text-teal-700 dark:text-teal-300">
                            48 Ay Tahmini İlk Taksit: ~{formatTL(tahminiIlkTaksit48)} ₺
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-800/40 space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">Rapor / Beyan (900.000 TL Eşiği)</div>
                      <p className="text-slate-600 dark:text-slate-300 leading-snug">
                        <strong>≤ 48 ay</strong> için rapor/beyan aranmaz. <strong>49–72 ay</strong> istenirse borç türü bazında ≤900 bin TL&apos;de <strong>Ek-1/b</strong>, &gt;900 bin TL&apos;de <strong>YMM/SMMM Ek-1/a</strong> (likidite ≤0,50) şarttır.
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl border bg-slate-50/70 dark:bg-slate-800/40 space-y-1" style={{ borderColor: 'var(--border-primary)' }}>
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">Teminat (10M TL) &amp; İcra Şartı</div>
                      <p className="text-slate-600 dark:text-slate-300 leading-snug">
                        {gerekenTeminat > 0 ? (
                          <span className="text-amber-700 dark:text-amber-300 font-bold">
                            ⚠️ 10M TL aşıldı: Aşan kısmın %50&apos;si ({formatTL(gerekenTeminat)} ₺) teminat gerekir.
                          </span>
                        ) : (
                          <span>10.000.000 TL altı dosya olduğundan teminat aranmaz.</span>
                        )}
                        {isverenServisiEklenebilir.length > 0 && (
                          <span className="block mt-1 text-amber-700 dark:text-amber-300 font-bold">
                            ⚠️ İcrada olmayan ({isverenServisiEklenebilir.map((d) => d.donem).slice(0, 3).join(', ')}) borçlar için önce İcra Servisine devir gerekir.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t flex-wrap gap-2" style={{ borderColor: 'var(--border-primary)' }}>
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>3. Adıma Dön</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="px-4 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-600 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Yeni Dosya Analiz Et</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MOD 1: ODAKLI IŞIKLI TUR (SPOTLIGHT) OVERLAY PORTAL */}
      {guideMode === 'spotlight' &&
        (!useGlobalOverlays || localSpotlightOpen) &&
        isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[65] pointer-events-none">
            {spotlightRect ? (
              <>
                {/* 4 Kenar Karartma Panelleri */}
                <div
                  className="fixed bg-slate-950/70 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
                  style={{
                    top: 0,
                    left: 0,
                    right: 0,
                    height: Math.max(0, spotlightRect.top - 8),
                  }}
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

                {/* Parlayan Çerçeve */}
                <div
                  className="fixed rounded-2xl border-2 border-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.55)] pointer-events-none transition-all duration-200 animate-pulse"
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

            {/* Spotlight Konuşma Kartı */}
            <div
              className="fixed z-[70] w-[min(360px,calc(100vw-24px))] rounded-2xl bg-slate-900 text-white p-4 shadow-2xl border border-amber-400/60 pointer-events-auto space-y-3"
              style={{
                left: spotlightRect
                  ? Math.max(
                      12,
                      Math.min(
                        window.innerWidth - Math.min(360, window.innerWidth - 24) - 12,
                        spotlightRect.left
                      )
                    )
                  : 16,
                top: spotlightRect
                  ? spotlightRect.top + spotlightRect.height + 210 < window.innerHeight
                    ? spotlightRect.top + spotlightRect.height + 18
                    : Math.max(12, spotlightRect.top - 185)
                  : 80,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{activeSpotlightStop?.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => (useGlobalOverlays ? setLocalSpotlightOpen(false) : setGuideMode('gps_pulse'))}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  title="Turu kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-200 font-medium">
                {activeSpotlightStop?.body}
              </p>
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
                  {spotlightIndex + 1} / {SPOTLIGHT_STOPS.length}
                </span>
                {spotlightIndex < SPOTLIGHT_STOPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSpotlightIndex((i) => Math.min(SPOTLIGHT_STOPS.length - 1, i + 1))
                    }
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer"
                  >
                    Sonraki ▶
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => (useGlobalOverlays ? setLocalSpotlightOpen(false) : setGuideMode('gps_pulse'))}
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

      {/* MOD 2: SAĞ ALTTA YÜZEN AKILLI ASİSTAN BALONCUĞU */}
      {guideMode === 'floating' &&
        !useGlobalOverlays &&
        isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-40">
            {floatingMinimized ? (
              <button
                type="button"
                onClick={() => setFloatingMinimized(false)}
                className="px-4 py-2.5 rounded-full bg-slate-900 dark:bg-teal-600 text-white shadow-2xl border border-teal-400/50 flex items-center gap-2 text-xs font-extrabold cursor-pointer hover:scale-105 transition-transform"
              >
                <MessageCircle className="w-4 h-4 text-amber-300" />
                <span>Rehber Asistan (Adım {activeStep}/4)</span>
              </button>
            ) : (
              <div className="w-80 max-w-[calc(100vw-24px)] rounded-2xl bg-slate-900 dark:bg-slate-900 text-white p-3.5 shadow-2xl border border-teal-500/50 space-y-2.5 animate-bubble-float">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-teal-300">
                    <Compass className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{floatingGuideInfo.title}</span>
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
                      onClick={() => setGuideMode('gps_pulse')}
                      className="text-slate-400 hover:text-white cursor-pointer"
                      title="Kapat"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] leading-snug text-slate-200 font-medium">
                  {floatingGuideInfo.body}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                  <span className="text-[10px] font-mono text-slate-400">Adım {activeStep} / 4</span>
                  <button
                    type="button"
                    onClick={floatingGuideInfo.onCta}
                    className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    {floatingGuideInfo.ctaLabel}
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </section>
  );
};
