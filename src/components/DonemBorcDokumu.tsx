import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  FileText,
  Printer,
  Trash2,
  AlertCircle,
  ChevronDown,
  ArrowDownToLine,
  CheckCircle2,
  Sparkles,
  FileUp,
} from 'lucide-react';
import { formatTL } from '../utils/calculator';
import { extractSgimAndSgm, cleanSgmName, formatSgkSicilNo, extractSicilSiraNo } from '../utils/sgkFormParser';
import { extractTextFromPdf } from '../utils/pdfExtractor';
import type { SicilDokumOzet, GuideDemoMode } from './TecilUygunlukAnalizi';
import { SectionAssistantBanner, AssistantTooltipPin } from './SectionAssistantBanner';

interface AyDetay {
  donem: string;
  isIcra: boolean;
  isCariDonem: boolean;
  is7440: boolean;
  primAsil: number;
  primGZ: number;
  ipcAsil: number;
  ipcGZ: number;
  ekpAsil: number;
  ekpGZ: number;
  oivAsil: number;
  oivGZ: number;
  issizlikAsil: number;
  issizlikGZ: number;
  damgaAsil: number;
  damgaGZ: number;
  dPrimAsil: number;
  dPrimGZ: number;
  dEkpAsil: number;
  dEkpGZ: number;
  toplamAsil: number;
  toplamGZ: number;
  genelToplam: number;
}

interface IsyeriData {
  sicilNo: string;
  unvan: string;
  adres: string;
  sgm: string;
  kapsamAlinis: string;
  kapsamCikis: string;
  primOran: string;
  eskiPrimOran: string;
  has7440: boolean;
  aylar: AyDetay[];
  totals: Record<string, number>;
}

const DEFAULT_RAW_SAMPLE = `Sicil No	:	
2 4324 01 01 1055706 052 20-30 000 001	sicilno kopyala
Ünvan	:	ÜMİT ÖZTÜRK
Adresi	:	YENİ MAH.328.SOK. Dış kapı no:8 İç kapı no:B - ORDU ALTINORDU
SGM kod-Ad	:	01-ORDU ALTINORDU S.G.M.
Kanun Kapsamına Alınış	:	14.07.2015
Kanun Kapsamından Çıkış	:	31.07.2021	İz İşlem Tarih	:	
Prim Oran	:	2,25	Eski Prim Oran	:	3,00

2021/07	1.397,72 TL	3.573,67	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	157,41 TL	402,46	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	1.555,13	3.976,13	5.531,26
2021/06	1.234,25 TL	3.219,80	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	107,33 TL	279,99	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	1.341,58	3.499,79	4.841,37
2021/05	1.686,81 TL	4.488,06	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	146,69 TL	390,29	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	1.833,50	4.878,35	6.711,85
2021/04	2.468,48 TL	6.694,34	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	214,65 TL	582,12	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	2.683,13	7.276,46	9.959,59
2021/03	2.468,48 TL	6.805,21	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	214,65 TL	591,76	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	2.683,13	7.396,97	10.080,10
2021/02	1.892,51 TL	5.303,38	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	164,57 TL	461,17	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	2.057,08	5.764,55	7.821,63
2021/01	1.234,25 TL	3.515,52	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	107,33 TL	305,71	0,00 TL	0,00	0,00 TL	0,00	0,00 TL	0,00	1.341,58	3.821,23	5.162,81`;

// Başlangıç örnek verisi
const INITIAL_SAMPLE_ICRA = new Set(['2021/07', '2021/06', '2021/05', '2021/04', '2021/03', '2021/7', '2021/6', '2021/5', '2021/4', '2021/3']);
const INITIAL_SAMPLE_ISVEREN = new Set(['2021/02', '2021/01', '2021/2', '2021/1']);

// Dönem normalleştirici: Her türlü formatı standart "YYYY/MM" yapar
export const normalizeDonem = (raw: string): string => {
  if (!raw) return '';
  const clean = raw.trim().replace(/\s+/g, '');
  const m1 = clean.match(/\b(19\d{2}|20\d{2})[\/\-.](0?[1-9]|1[0-2])\b/);
  if (m1) {
    return `${m1[1]}/${m1[2].padStart(2, '0')}`;
  }
  const m2 = clean.match(/\b(0?[1-9]|1[0-2])[\/\-.](19\d{2}|20\d{2})\b/);
  if (m2) {
    return `${m2[2]}/${m2[1].padStart(2, '0')}`;
  }
  const m3 = clean.match(/\b(19\d{2}|20\d{2})(0[1-9]|1[0-2])\b/);
  if (m3) {
    return `${m3[1]}/${m3[2]}`;
  }
  return clean;
};

const donemToSortNumLocal = (donem: string): number => {
  const m = donem.match(/^(\d{4})\/(\d{2})$/);
  if (!m) return 0;
  return parseInt(m[1], 10) * 100 + parseInt(m[2], 10);
};

// Sicil no / adres içindeki rakamlarla karışmadan dökümde 7440 yapılandırma / af yazısını algılar
const has7440YapilandirmaText = (raw: string): boolean => {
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

const cleanCssToken = (raw: string): string =>
  (raw || '').toLowerCase().replace(/!important/gi, '').trim();

const isRedColorValue = (rawColor: string): boolean => {
  const c = cleanCssToken(rawColor);
  if (!c) return false;
  if (
    c === 'red' ||
    c === 'crimson' ||
    c === 'darkred' ||
    c === 'firebrick' ||
    c === 'indianred' ||
    c === 'maroon' ||
    c === 'orangered' ||
    c === 'tomato' ||
    c === 'brown'
  ) {
    return true;
  }
  const hex3 = c.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const r = parseInt(hex3[1][0], 16) * 17;
    const g = parseInt(hex3[1][1], 16) * 17;
    const b = parseInt(hex3[1][2], 16) * 17;
    return r >= 120 && r > g * 1.45 && r > b * 1.45;
  }
  const hex6 = c.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const r = parseInt(hex6[1].slice(0, 2), 16);
    const g = parseInt(hex6[1].slice(2, 4), 16);
    const b = parseInt(hex6[1].slice(4, 6), 16);
    return r >= 120 && r > g * 1.45 && r > b * 1.45;
  }
  const rgbMatch = c.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1], 10);
    const g = parseInt(rgbMatch[2], 10);
    const b = parseInt(rgbMatch[3], 10);
    return r >= 120 && r > g * 1.45 && r > b * 1.45;
  }
  return false;
};

const isBlueColorValue = (rawColor: string): boolean => {
  const c = cleanCssToken(rawColor);
  if (!c) return false;
  if (
    c === 'blue' ||
    c === 'navy' ||
    c === 'darkblue' ||
    c === 'mediumblue' ||
    c === 'royalblue' ||
    c === 'dodgerblue' ||
    c === 'steelblue' ||
    c === 'cornflowerblue' ||
    c === 'midnightblue'
  ) {
    return true;
  }
  const hex3 = c.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const r = parseInt(hex3[1][0], 16) * 17;
    const g = parseInt(hex3[1][1], 16) * 17;
    const b = parseInt(hex3[1][2], 16) * 17;
    return b >= 120 && b > r * 1.4;
  }
  const hex6 = c.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const r = parseInt(hex6[1].slice(0, 2), 16);
    const g = parseInt(hex6[1].slice(2, 4), 16);
    const b = parseInt(hex6[1].slice(4, 6), 16);
    return b >= 120 && b > r * 1.4;
  }
  const rgbMatch = c.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1], 10);
    const g = parseInt(rgbMatch[2], 10);
    const b = parseInt(rgbMatch[3], 10);
    return b >= 120 && b > r * 1.4;
  }
  return false;
};

const extractCssClassStyles = (doc: Document): Map<string, string> => {
  const map = new Map<string, string>();
  const styleTags = Array.from(doc.querySelectorAll('style'));
  styleTags.forEach((styleEl) => {
    const css = (styleEl.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '');
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = ruleRegex.exec(css)) !== null) {
      const selectors = m[1].split(',');
      const decl = m[2].trim();
      selectors.forEach((sel) => {
        const classMatches = sel.match(/\.[a-zA-Z0-9_-]+/g);
        if (!classMatches) return;
        classMatches.forEach((cls) => {
          const key = cls.slice(1).toLowerCase();
          const prev = map.get(key) || '';
          map.set(key, prev ? `${prev};${decl}` : decl);
        });
      });
    }
  });
  return map;
};

const getCssPropValues = (styleStr: string, propRegex: RegExp): string[] => {
  const values: string[] = [];
  styleStr.split(';').forEach((decl) => {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) return;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim().toLowerCase();
    if (propRegex.test(prop) && val) {
      values.push(val);
    }
  });
  return values;
};

const hasPositiveIcraClassToken = (classAttr: string): boolean => {
  const tokens = classAttr.toLowerCase().split(/\s+/).filter(Boolean);
  return tokens.some((cls) => {
    if (/^(?:no|non|un|not)[-_]?/i.test(cls) || /(?:degil|suz|siz|isveren)/i.test(cls)) {
      return false;
    }
    return /(?:^|[-_])(?:underline|underlined|alticizili|alti[-_]?cizili|cizili|icra\w*|red[-_]?link|kirmizi\w*)(?:$|[-_])/i.test(
      cls
    );
  });
};

// Hücrede gerçek icra işareti (kırmızı renk ve/veya altı çizili stil) olup olmadığını denetler
// NOT: SGK sisteminde icrada olmayan borçlar da (ör. 2026/10) mavi <a> linki olarak gösterilir;
// bu nedenle yalnızca <a> etiketi bulunması tek başına "icrada" sayılmaz!
export const inspectPrimAsilCell = (
  cell: Element | null,
  classCssMap?: Map<string, string>
): {
  explicitIcra: boolean;
  explicitIsveren: boolean;
  hasBareLink: boolean;
  hasAnyLink: boolean;
  signature: string;
} => {
  if (!cell) {
    return {
      explicitIcra: false,
      explicitIsveren: false,
      hasBareLink: false,
      hasAnyLink: false,
      signature: '',
    };
  }

  let explicitIcra = false;
  let hasAnyBlue = false;
  let hasAnyNoneDeco = false;
  let hasAnyLink = false;
  let hasBareLink = false;
  const sigParts: string[] = [];

  const allNodes = [cell, ...Array.from(cell.querySelectorAll('*'))];
  for (const node of allNodes) {
    const nodeText = (node.textContent || '').trim();
    if (!/\d/.test(nodeText)) continue;

    const tag = node.tagName;
    const inlineStyle = (node.getAttribute('style') || '').toLowerCase();
    const colorAttr = (node.getAttribute('color') || '').toLowerCase();
    const classAttr = (node.getAttribute('class') || '').toLowerCase();
    const titleAttr = `${node.getAttribute('title') || ''} ${node.getAttribute('aria-label') || ''}`.toLowerCase();

    let resolvedClassCss = '';
    if (classCssMap && classAttr) {
      classAttr
        .split(/\s+/)
        .filter(Boolean)
        .forEach((cls) => {
          const css = classCssMap.get(cls);
          if (css) resolvedClassCss += `;${css}`;
        });
    }
    const combinedStyle = `${resolvedClassCss};${inlineStyle}`.toLowerCase();

    const decoVals = getCssPropValues(combinedStyle, /^text-decoration(?:-line)?$/);
    const decoColorVals = getCssPropValues(combinedStyle, /^text-decoration-color$/);
    const borderBottomVals = getCssPropValues(combinedStyle, /^border-bottom(?:-color|-style)?$/);
    const colorVals = getCssPropValues(combinedStyle, /^color$/);

    const lastDeco = decoVals.length > 0 ? decoVals[decoVals.length - 1] : '';
    const hasNoneDecoration = /\bnone\b/i.test(lastDeco) && !/\bunderline\b/i.test(lastDeco);
    const hasUnderlineStyle = /\bunderline\b/i.test(lastDeco) && !/\bnone\b/i.test(lastDeco);
    const hasRedBorderUnderline = borderBottomVals.some(
      (v) => !/\bnone\b/i.test(v) && isRedColorValue(v.split(/\s+/).pop() || v)
    );
    const hasRedDecoColor = decoColorVals.some((v) => isRedColorValue(v));

    const activeStyleColor = colorVals.length > 0 ? colorVals[colorVals.length - 1] : '';
    const hasRed = isRedColorValue(colorAttr) || isRedColorValue(activeStyleColor) || hasRedDecoColor;
    const hasBlue = isBlueColorValue(colorAttr) || isBlueColorValue(activeStyleColor);

    if (hasBlue) hasAnyBlue = true;
    if (hasNoneDecoration) hasAnyNoneDeco = true;

    let nodeExplicitIcra = false;
    if ((tag === 'U' || tag === 'INS') && !hasNoneDecoration) {
      nodeExplicitIcra = true;
    }
    if (hasUnderlineStyle || hasRed || hasRedBorderUnderline) {
      nodeExplicitIcra = true;
    }
    if (hasPositiveIcraClassToken(classAttr)) {
      nodeExplicitIcra = true;
    }
    if (/\bicra\b/i.test(titleAttr) && !/icrada\s*değil|isveren/i.test(titleAttr)) {
      nodeExplicitIcra = true;
    }

    if (nodeExplicitIcra) {
      explicitIcra = true;
    }

    if (tag === 'A') {
      hasAnyLink = true;
      if (!hasNoneDecoration && !hasBlue && !nodeExplicitIcra) {
        hasBareLink = true;
      }
    }

    const normClasses = classAttr.split(/\s+/).filter(Boolean).sort().join('.');
    const sigToken = [
      tag,
      normClasses ? `c:${normClasses}` : '',
      colorAttr ? `ca:${cleanCssToken(colorAttr)}` : '',
      activeStyleColor ? `sc:${cleanCssToken(activeStyleColor)}` : '',
      lastDeco ? `td:${cleanCssToken(lastDeco)}` : '',
    ]
      .filter(Boolean)
      .join('|');
    if (sigToken) sigParts.push(sigToken);
  }

  const explicitIsveren = !explicitIcra && hasAnyBlue && (hasAnyNoneDeco || hasAnyLink);

  return {
    explicitIcra,
    explicitIsveren,
    hasBareLink,
    hasAnyLink,
    signature: sigParts.join('>') || 'PLAIN',
  };
};

export const isPrimAsilCellUnderlined = (cell: Element | null): boolean => {
  return inspectPrimAsilCell(cell).explicitIcra;
};

// HTML veya DOM yapısını en hassas şekilde analiz eden fonksiyon:
// SGK sisteminde kırmızı/altı çizili olan tutarları İCRADA, mavi ve altı çizisiz olanları İŞVERENDE olarak ayırır.
export const detectPeriodsFromHtml = (
  html: string
): {
  icraSet: Set<string>;
  isverenSet: Set<string>;
  summary: string;
  hasHtmlStructure: boolean;
} => {
  const icraSet = new Set<string>();
  const isverenSet = new Set<string>();
  let hasHtmlStructure = false;

  if (!html || !html.trim()) {
    return { icraSet, isverenSet, summary: '', hasHtmlStructure: false };
  }

  try {
    // Windows panosundan gelen parça tablo (<tr>/<td>/<tbody>) HTML'lerini <table> içine sar ki DOMParser satırları silmesin
    let normalizedHtml = html
      .replace(/<!--\s*StartFragment\s*-->/gi, '')
      .replace(/<!--\s*EndFragment\s*-->/gi, '');
    if (/<(?:tr|td|th|tbody|thead)\b/i.test(normalizedHtml) && !/<table\b/i.test(normalizedHtml)) {
      normalizedHtml = `<table><tbody>${normalizedHtml}</tbody></table>`;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(normalizedHtml, 'text/html');
    const classCssMap = extractCssClassStyles(doc);

    // 1. YÖNTEM: Tablo satırlarını (tr) incele
    const trElements = Array.from(doc.querySelectorAll('tr'));
    if (trElements.length > 0) hasHtmlStructure = true;

    let headerPeriodIdx = -1;
    let headerPrimIdx = -1;

    for (const tr of trElements) {
      const cells = Array.from(tr.children).filter(
        (c) => c.tagName === 'TH' || c.tagName === 'TD'
      );
      if (cells.length < 3) continue;
      let tmpPeriodIdx = -1;
      let tmpPrimIdx = -1;
      cells.forEach((cell, idx) => {
        const txt = (cell.textContent || '').toLowerCase().trim();
        if (txt === 'dönem' || txt === 'donem' || txt.startsWith('dönem')) {
          if (tmpPeriodIdx === -1) tmpPeriodIdx = idx;
        }
        if (
          (txt.includes('prim') &&
            !txt.includes('oran') &&
            (txt.includes('asıl') || txt.includes('asil') || txt.includes('tutar') || txt.includes('borç'))) ||
          txt === 'prim aslı' ||
          txt === 'prim tutarı' ||
          txt === 'prim'
        ) {
          if (tmpPrimIdx === -1) tmpPrimIdx = idx;
        }
      });
      if (tmpPeriodIdx !== -1 && tmpPrimIdx > tmpPeriodIdx) {
        headerPeriodIdx = tmpPeriodIdx;
        headerPrimIdx = tmpPrimIdx;
        break;
      }
    }

    interface ParsedHtmlRow {
      normKey: string;
      unpaddedKey: string;
      explicitIcra: boolean;
      explicitIsveren: boolean;
      hasBareLink: boolean;
      hasAnyLink: boolean;
      signature: string;
    }
    const parsedHtmlRows: ParsedHtmlRow[] = [];

    trElements.forEach((tr) => {
      // Sadece içinde dönem barındıran iç <tr>'leri kapsayan dış çerçeve satırlarını atla
      const nestedTrs = Array.from(tr.querySelectorAll('tr'));
      if (
        nestedTrs.some((inner) =>
          /\b(?:19|20)\d{2}[\/\-.](?:0?[1-9]|1[0-2])\b/.test(inner.textContent || '')
        )
      ) {
        return;
      }

      const directCells = Array.from(tr.children).filter(
        (c) => c.tagName === 'TD' || c.tagName === 'TH'
      );
      if (directCells.length < 3) return;

      let matchedPeriod = '';
      let periodColIdx = -1;

      directCells.forEach((cell, idx) => {
        const text = (cell.textContent || '').trim();
        if (text.includes('6183') || /kanun/i.test(text)) return;

        const m1 = text.match(/\b(19\d{2}|20\d{2})[\/\-.](0?[1-9]|1[0-2])\b/);
        if (m1 && !matchedPeriod) {
          matchedPeriod = `${m1[1]}/${m1[2].padStart(2, '0')}`;
          periodColIdx = idx;
          return;
        }
        const m2 = text.match(/\b(0?[1-9]|1[0-2])[\/\-.](19\d{2}|20\d{2})\b/);
        if (m2 && !matchedPeriod) {
          matchedPeriod = `${m2[2]}/${m2[1].padStart(2, '0')}`;
          periodColIdx = idx;
          return;
        }
        const m3 = text.match(/\b(19\d{2}|20\d{2})(0[1-9]|1[0-2])\b/);
        if (m3 && !matchedPeriod) {
          matchedPeriod = `${m3[1]}/${m3[2]}`;
          periodColIdx = idx;
          return;
        }
      });

      if (!matchedPeriod || periodColIdx === -1) return;

      let primCell: Element | null = null;
      if (headerPeriodIdx !== -1 && headerPrimIdx > headerPeriodIdx) {
        const targetIdx = periodColIdx + (headerPrimIdx - headerPeriodIdx);
        if (targetIdx > periodColIdx && targetIdx < directCells.length) {
          const candTxt = (directCells[targetIdx].textContent || '').trim();
          if (/\d+[\.,]\d{2}/.test(candTxt)) {
            primCell = directCells[targetIdx];
          }
        }
      }
      if (!primCell) {
        for (let j = periodColIdx + 1; j < directCells.length; j++) {
          const txt = (directCells[j].textContent || '').trim();
          if (/\d+[\.,]\d{2}/.test(txt) || /(?:TL|₺)/i.test(txt)) {
            primCell = directCells[j];
            break;
          }
        }
      }

      if (!primCell) return;
      const primCellTxt = (primCell.textContent || '').trim();
      if (!/\d+[\.,]\d{2}/.test(primCellTxt)) return;

      const parseCellVal = (txt: string) =>
        parseFloat(txt.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0;

      const rowHasPositiveAmount = directCells.slice(periodColIdx + 1).some((c) => {
        return parseCellVal(c.textContent || '') > 0;
      });
      if (!rowHasPositiveAmount) return;

      // Prim hücresini ve satırdaki diğer pozitif borç aslı (TL'li veya Asıl sütunlu) hücrelerini kontrol et
      const primInspect = inspectPrimAsilCell(primCell, classCssMap);
      let explicitIcra = primInspect.explicitIcra;
      let chosenSignature =
        parseCellVal(primCellTxt) > 0 ? primInspect.signature : '';

      for (let j = periodColIdx + 1; j < directCells.length; j++) {
        const cell = directCells[j];
        if (cell === primCell) continue;
        const txt = (cell.textContent || '').trim();
        const val = parseCellVal(txt);
        if (val <= 0) continue;
        // Asıl sütunları genelde TL/₺ içerir veya periyottan +1, +3, +5... tekil ofsettedir
        const isAsilCol = /(?:TL|₺)/i.test(txt) || (j - periodColIdx) % 2 === 1;
        if (!isAsilCol) continue;

        const subInspect = inspectPrimAsilCell(cell, classCssMap);
        if (!chosenSignature) chosenSignature = subInspect.signature;
        if (subInspect.explicitIcra) {
          explicitIcra = true;
          chosenSignature = subInspect.signature;
          break;
        }
      }

      const normKey = matchedPeriod;
      const unpaddedKey = matchedPeriod.replace(/\/0(\d)$/, '/$1');
      parsedHtmlRows.push({
        normKey,
        unpaddedKey,
        explicitIcra,
        explicitIsveren: !explicitIcra && primInspect.explicitIsveren,
        hasBareLink: primInspect.hasBareLink,
        hasAnyLink: primInspect.hasAnyLink,
        signature: chosenSignature || primInspect.signature,
      });
    });

    if (parsedHtmlRows.length > 0) {
      hasHtmlStructure = true;
      const anyExplicit = parsedHtmlRows.some((r) => r.explicitIcra);
      const allExplicitIsveren = parsedHtmlRows.every((r) => r.explicitIsveren && !r.explicitIcra);
      const anyBareLink = parsedHtmlRows.some((r) => r.hasBareLink);
      const allHaveLink = parsedHtmlRows.every((r) => r.hasAnyLink);

      if (anyExplicit) {
        parsedHtmlRows.forEach((r) => {
          if (r.explicitIcra) {
            icraSet.add(r.normKey);
            icraSet.add(r.unpaddedKey);
            isverenSet.delete(r.normKey);
            isverenSet.delete(r.unpaddedKey);
          } else if (!icraSet.has(r.normKey)) {
            isverenSet.add(r.normKey);
            isverenSet.add(r.unpaddedKey);
          }
        });
      } else {
        // Kendi kendini eğiten göreceli stil imzası kümelemesi:
        // Özel CSS sınıfı/rengi kullanılmışsa eski dönemlerin stil imzası ile yeni dönemlerin stil imzası arasındaki ayrımı yakalar.
        const rowsAsc = [...parsedHtmlRows].sort((a, b) => a.normKey.localeCompare(b.normKey));
        const uniqueSigs = new Set(rowsAsc.map((r) => r.signature));
        const sigOld = rowsAsc[0]?.signature;
        const sigNew = rowsAsc[rowsAsc.length - 1]?.signature;

        let splitClusterFound = false;
        if (rowsAsc.length >= 2 && uniqueSigs.size >= 2 && sigOld && sigNew && sigOld !== sigNew) {
          const firstNewIdx = rowsAsc.findIndex((r) => r.signature === sigNew);
          if (firstNewIdx > 0) {
            const headAllOld = rowsAsc.slice(0, firstNewIdx).every((r) => r.signature !== sigNew);
            const tailAllNew = rowsAsc.slice(firstNewIdx).every((r) => r.signature === sigNew);
            if (headAllOld && tailAllNew) {
              splitClusterFound = true;
              rowsAsc.forEach((r, idx) => {
                if (idx < firstNewIdx) {
                  icraSet.add(r.normKey);
                  icraSet.add(r.unpaddedKey);
                } else {
                  isverenSet.add(r.normKey);
                  isverenSet.add(r.unpaddedKey);
                }
              });
            }
          }
        }

        if (!splitClusterFound) {
          if (allExplicitIsveren) {
            parsedHtmlRows.forEach((r) => {
              isverenSet.add(r.normKey);
              isverenSet.add(r.unpaddedKey);
            });
          } else if (anyBareLink && !allHaveLink) {
            parsedHtmlRows.forEach((r) => {
              if (r.hasBareLink) {
                icraSet.add(r.normKey);
                icraSet.add(r.unpaddedKey);
              } else {
                isverenSet.add(r.normKey);
                isverenSet.add(r.unpaddedKey);
              }
            });
          }
        }
      }
    }

    // 2. YÖNTEM: Eğer hiçbir tr eşleşmesi bulunamadıysa (serbest HTML veya parça satırlar)
    if (icraSet.size === 0 && isverenSet.size === 0 && parsedHtmlRows.length === 0) {
      const rawHtml = doc.body ? doc.body.innerHTML : normalizedHtml;
      const periodRegex = /\b(19\d{2}|20\d{2})[\/\-.](0?[1-9]|1[0-2])\b/g;
      let match: RegExpExecArray | null;
      const fallbackRows: { normKey: string; unpaddedKey: string; matchedIcra: boolean }[] = [];

      while ((match = periodRegex.exec(rawHtml)) !== null) {
        const normKey = `${match[1]}/${match[2].padStart(2, '0')}`;
        const unpaddedKey = `${match[1]}/${match[2]}`;
        if (fallbackRows.some((r) => r.normKey === normKey)) continue;

        const afterPeriodIndex = match.index + match[0].length;
        const closeTrRel = rawHtml.slice(afterPeriodIndex).search(/<\/tr>/i);
        const nextPeriodRel = rawHtml
          .slice(afterPeriodIndex)
          .search(/\b(19\d{2}|20\d{2})[\/\-.](0?[1-9]|1[0-2])\b/);
        let cutLen = 4000;
        if (closeTrRel > 0) cutLen = Math.min(cutLen, closeTrRel);
        if (nextPeriodRel > 0) cutLen = Math.min(cutLen, nextPeriodRel);
        const rowSnippet = rawHtml.substring(afterPeriodIndex, afterPeriodIndex + cutLen);

        const hasUnderlineOrRedInAmount =
          /<u\b[^>]*>[^<]*\d+[\.,]\d{2}[^<]*<\/u>/i.test(rowSnippet) ||
          /<ins\b[^>]*>[^<]*\d+[\.,]\d{2}[^<]*<\/ins>/i.test(rowSnippet) ||
          /style="[^"]*text-decoration(?:-line)?\s*:[^";]*\bunderline\b[^"]*"[^>]*>[^<]*\d+[\.,]\d{2}/i.test(
            rowSnippet
          ) ||
          /style="[^"]*color\s*:\s*(?:red|crimson|darkred|firebrick|maroon|#(?:[c-f][0-9a-f][0-8][0-9a-f][0-8][0-9a-f]|[c-f]00)|rgb\(\s*(?:1[2-9]\d|2\d\d)[\s,]+(?:[0-8]?\d)[\s,]+(?:[0-8]?\d))[^"]*"[^>]*>[^<]*\d+[\.,]\d{2}/i.test(
            rowSnippet
          ) ||
          /<font[^>]*color=["']?(?:red|crimson|#(?:[c-f]00|[c-f][0-9a-f]0{4}))[^>]*>[^<]*\d+[\.,]\d{2}/i.test(
            rowSnippet
          ) ||
          /class="[^"]*(?:\bunderline\b|\balticizili\b|\bcizili\b|\bicra\b)[^"]*"[^>]*>[^<]*\d+[\.,]\d{2}/i.test(
            rowSnippet
          );

        fallbackRows.push({ normKey, unpaddedKey, matchedIcra: hasUnderlineOrRedInAmount });
      }

      if (fallbackRows.some((r) => r.matchedIcra)) {
        hasHtmlStructure = true;
        fallbackRows.forEach((r) => {
          if (r.matchedIcra) {
            icraSet.add(r.normKey);
            icraSet.add(r.unpaddedKey);
          } else {
            isverenSet.add(r.normKey);
            isverenSet.add(r.unpaddedKey);
          }
        });
      }
    }
  } catch (err) {
    console.error('Hassas HTML inceleme hatası:', err);
  }

  const icraCount = Math.floor(icraSet.size / 2) || icraSet.size;
  const isverenCount = Math.floor(isverenSet.size / 2) || isverenSet.size;
  const summary = `Hassas HTML Taraması: ${icraCount} dönem kırmızı/altı çizili (İCRADA), ${isverenCount} dönem altı çizili olmayan (İŞVERENDE) bulundu.`;

  return { icraSet, isverenSet, summary, hasHtmlStructure };
};

export interface BorcTuruDagilimi {
  prim: number;
  ipc: number;
  ekp: number;
  oiv: number;
  issizlik: number;
  damga: number;
  digerPrim: number;
  digerEkp: number;
  maxTurAdi: string;
  maxTurTutar: number;
  toplamTutar: number;
}

const computeBorcTuruDagilimi = (
  totals: Record<string, number>,
  asilOnly: boolean = false
): BorcTuruDagilimi => {
  const gz = (key: string) => (asilOnly ? 0 : totals[key] || 0);
  const entries = [
    { ad: asilOnly ? 'Prim Aslı' : 'Prim (GZ Dâhil)', tutar: (totals.primAsil || 0) + gz('primGZ') },
    { ad: asilOnly ? 'İPC Aslı' : 'İPC (GZ Dâhil)', tutar: (totals.ipcAsil || 0) + gz('ipcGZ') },
    { ad: asilOnly ? 'EKP Aslı' : 'EKP (GZ Dâhil)', tutar: (totals.ekpAsil || 0) + gz('ekpGZ') },
    { ad: asilOnly ? 'OİV Aslı' : 'OİV (GZ Dâhil)', tutar: (totals.oivAsil || 0) + gz('oivGZ') },
    { ad: asilOnly ? 'İşsizlik Aslı' : 'İşsizlik (GZ Dâhil)', tutar: (totals.issizlikAsil || 0) + gz('issizlikGZ') },
    { ad: asilOnly ? 'Damga Aslı' : 'Damga (GZ Dâhil)', tutar: (totals.damgaAsil || 0) + gz('damgaGZ') },
    { ad: asilOnly ? 'Diğer Prim Aslı' : 'Diğer Prim (GZ Dâhil)', tutar: (totals.dPrimAsil || 0) + gz('dPrimGZ') },
    { ad: asilOnly ? 'Diğer EKP Aslı' : 'Diğer EKP (GZ Dâhil)', tutar: (totals.dEkpAsil || 0) + gz('dEkpGZ') },
  ];
  const top = entries.reduce((best, cur) => (cur.tutar > best.tutar ? cur : best), {
    ad: asilOnly ? 'Prim Aslı' : 'Prim (GZ Dâhil)',
    tutar: 0,
  });
  const toplamTutar = asilOnly
    ? totals.toplamAsil || 0
    : (totals.genelToplam || 0) > 0
      ? totals.genelToplam
      : totals.toplamAsil || 0;
  return {
    prim: Math.round(entries[0].tutar * 100) / 100,
    ipc: Math.round(entries[1].tutar * 100) / 100,
    ekp: Math.round(entries[2].tutar * 100) / 100,
    oiv: Math.round(entries[3].tutar * 100) / 100,
    issizlik: Math.round(entries[4].tutar * 100) / 100,
    damga: Math.round(entries[5].tutar * 100) / 100,
    digerPrim: Math.round(entries[6].tutar * 100) / 100,
    digerEkp: Math.round(entries[7].tutar * 100) / 100,
    maxTurAdi: top.ad,
    maxTurTutar: Math.round(top.tutar * 100) / 100,
    toplamTutar: Math.round(toplamTutar * 100) / 100,
  };
};

interface DonemBorcDokumuProps {
  onTransferToTecil?: (
    amount: number,
    unvan?: string,
    sicilNo?: string,
    adres?: string,
    sgm?: string,
    borcTuruDagilimi?: BorcTuruDagilimi
  ) => void;
  onPeriodsChange?: (
    periods: {
      donem: string;
      genelToplam: number;
      primAsil: number;
      isIcra: boolean;
      isCariDonem: boolean;
      is7440?: boolean;
    }[]
  ) => void;
  onSicillerChange?: (siciller: SicilDokumOzet[]) => void;
  guideMode?: GuideDemoMode;
  onSelectGuideMode?: (mode: GuideDemoMode) => void;
  isOpen?: boolean;
  onToggleOpen?: (open: boolean) => void;
}

export const DonemBorcDokumu: React.FC<DonemBorcDokumuProps> = ({
  onTransferToTecil,
  onPeriodsChange,
  onSicillerChange,
  guideMode = 'gps_pulse',
  onSelectGuideMode,
  isOpen: controlledIsOpen,
  onToggleOpen,
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const setIsOpen = (val: boolean) => {
    if (onToggleOpen) {
      onToggleOpen(val);
    } else {
      setInternalIsOpen(val);
    }
  };
  const [rawText, setRawText] = useState('');
  const [isyerleri, setIsyerleri] = useState<IsyeriData[]>([]);
  const [analysisNote, setAnalysisNote] = useState<string>('');
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Hassas algılanan durumlar
  const detectedIcraSetRef = useRef<Set<string>>(new Set(INITIAL_SAMPLE_ICRA));
  const detectedIsverenSetRef = useRef<Set<string>>(new Set(INITIAL_SAMPLE_ISVEREN));
  const hasHtmlDetectionRef = useRef<boolean>(true);

  // Ayrıştırma Fonksiyonu: Otomatik ve en hassas inceleme
  const executeParsing = (
    text: string,
    detectedIcra?: Set<string>,
    detectedNotIcra?: Set<string>,
    autoTransfer: boolean = false
  ) => {
    try {
      // 1. "sicilno kopyala" ve döküm sonundaki "6183/48.madde İCRADA" gibi notları temizle
      const sanitizedText = text
        .replace(/sicilno\s*kopyala/gi, '')
        .replace(/6183\s*[\/.]\s*48(?:\s*\.?\s*madde)?(?:\s+İCRADA)?/gi, '');

      // 2. Her işyeri mutlaka yeni bir satır başında başlayan "Sicil No:" veya "--- İŞYERİ ---" ile ayrılır
      const workplaceBlocks = sanitizedText
        .split(/(?=(?:^|\n)\s*(?:(?:İşyeri\s+)?Sicil\s*(?:No|Numarası|Sicili)?\s*[:\t\n]|---+\s*(?:\d+\.\s*)?İŞYERİ|İşyeri\s*(?:Ünvan[ı]?|Adı)?\s*:))/i)
        .map((b) => b.trim())
        .filter((b) => b.length > 10);
      const list: IsyeriData[] = [];

      workplaceBlocks.forEach((block) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const blockHas7440 = has7440YapilandirmaText(block);
        const item: IsyeriData = {
          sicilNo: '',
          unvan: '',
          adres: '',
          sgm: '',
          kapsamAlinis: '',
          kapsamCikis: '',
          primOran: '',
          eskiPrimOran: '',
          has7440: blockHas7440,
          aylar: [],
          totals: {
            primAsil: 0,
            primGZ: 0,
            ipcAsil: 0,
            ipcGZ: 0,
            ekpAsil: 0,
            ekpGZ: 0,
            oivAsil: 0,
            oivGZ: 0,
            issizlikAsil: 0,
            issizlikGZ: 0,
            damgaAsil: 0,
            damgaGZ: 0,
            dPrimAsil: 0,
            dPrimGZ: 0,
            dEkpAsil: 0,
            dEkpGZ: 0,
            toplamAsil: 0,
            toplamGZ: 0,
            genelToplam: 0,
          },
        };

        // Bu bloktaki tüm dönem satırlarını topla (kronolojik analiz için)
        const parsedRows: { donem: string; unpadded: string; line: string; vals: string[] }[] = [];

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const lower = line.toLowerCase();

          if (
            (lower.startsWith('sicil no') ||
              lower.startsWith('işyeri sicil') ||
              lower.startsWith('isyeri sicil') ||
              lower.startsWith('sicil')) &&
            !lower.startsWith('sicilno kopyala')
          ) {
            let val = line.split(':').slice(1).join(':').trim();
            if (!val && line.includes('\t')) {
              const tabParts = line.split('\t').map((p) => p.trim()).filter(Boolean);
              val = tabParts.find((p) => p !== ':' && p !== '-') || '';
            }
            if ((!val || val === ':' || val === '-') && i + 1 < lines.length && !lines[i + 1].includes(':')) {
              val = lines[i + 1].trim();
            }
            const clean = val.replace(/sicilno\s*kopyala/gi, '').trim();
            item.sicilNo = clean.replace(/[^0-9]/g, '').substring(0, 29);
          } else if (
            lower.startsWith('ünvan') ||
            lower.startsWith('unvan') ||
            lower.includes('ünvanı') ||
            lower.includes('unvani') ||
            lower.includes('işyeri adı') ||
            lower.includes('isyeri adi') ||
            lower.includes('işyeri ünvan') ||
            lower.includes('işyeri unvan') ||
            lower.startsWith('işveren') ||
            lower.includes('adı soyadı') ||
            lower.startsWith('borçlu') ||
            lower.startsWith('mükellef') ||
            lower.startsWith('firma') ||
            lower.startsWith('şirket')
          ) {
            let val = line.split(':').slice(1).join(':').trim();
            if (!val && line.includes('\t')) {
              const tabParts = line.split('\t').map((p) => p.trim()).filter(Boolean);
              val = tabParts.find((p) => p !== ':' && p !== '-') || '';
            }
            if ((!val || val === ':' || val === '-') && i + 1 < lines.length && !lines[i + 1].includes(':')) {
              val = lines[i + 1].trim();
            }
            item.unvan = val.replace(/\s+/g, ' ').trim();
          } else if (lower.startsWith('adres')) {
            item.adres = line.split(':').slice(1).join(':').trim();
          } else if (lower.includes('sgm') || lower.includes('sosyal güvenlik merkezi')) {
            const rawSgm = line.split(':').slice(1).join(':').trim();
            const loc = extractSgimAndSgm(line);
            if (loc.il.toLocaleUpperCase('tr-TR').trim() === 'ORDU' || loc.merkez.toLocaleUpperCase('tr-TR').trim() === 'ALTINORDU') {
              item.sgm = 'ALTINORDU S.G.M.';
            } else if (loc.merkez) {
              item.sgm = `${loc.merkez} S.G.M.`;
            } else {
              const cleaned = cleanSgmName(rawSgm, loc.il);
              item.sgm = cleaned ? `${cleaned} S.G.M.` : rawSgm;
            }
          } else if (lower.includes('kanun kapsamına alınış')) {
            const parts = line.split(/Kanun Kapsamından Çıkış/i);
            item.kapsamAlinis = parts[0].split(':')[1]?.trim() || '';
            if (parts[1]) {
              item.kapsamCikis = parts[1].split(/İz İşlem Tarih/i)[0]?.replace(':', '').trim() || '';
            }
          } else if (lower.includes('prim oran')) {
            const parts = line.split(/Eski Prim Oran/i);
            item.primOran = parts[0].split(':')[1]?.trim() || '';
            if (parts[1]) {
              item.eskiPrimOran = parts[1].split(':')[1]?.trim() || '';
            }
          } else if (
            !line.includes('6183') &&
            !/madde/i.test(line) &&
            (/\b(?:19|20)\d{2}[\/\-.](?:0?[1-9]|1[0-2])\b/.test(line) ||
             /\b(?:0?[1-9]|1[0-2])[\/\-.](?:19|20)\d{2}\b/.test(line))
          ) {
            const cleanLine = line.replace(/\s*(?:TL|₺)/gi, '');
            let cols: string[] = [];

            if (cleanLine.includes('\t')) {
              cols = cleanLine.split('\t').map((c) => c.trim());
              while (cols.length > 0 && cols[cols.length - 1] === '') cols.pop();
            } else {
              cols = cleanLine.split(/\s+/).filter(Boolean);
            }

            const donemIdx = cols.findIndex((c) =>
              /\b(?:19|20)\d{2}[\/\-.](?:0?[1-9]|1[0-2])\b/.test(c) ||
              /\b(?:0?[1-9]|1[0-2])[\/\-.](?:19|20)\d{2}\b/.test(c)
            );

            if (donemIdx !== -1 && cols.length > donemIdx + 1) {
              const rawDonem = cols[donemIdx];
              const donem = normalizeDonem(rawDonem);
              const unpadded = donem.replace(/\/0(\d)$/, '/$1');
              const rawVals = cols.slice(donemIdx + 1);
              // Sadece en az 2 parasal sütunu bulunan ve toplamı 0 olmayan gerçek borç satırlarını ekle
              const numericCount = rawVals.filter((v) => /\d+[\.,]\d{2}/.test(v)).length;
              const hasPositiveVal = rawVals.some((v) => {
                const n = parseFloat(v.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
                return !isNaN(n) && n > 0;
              });
              if (numericCount >= 2 && hasPositiveVal) {
                const vals = rawVals.length > 19 ? rawVals.slice(-19) : rawVals;
                while (vals.length < 19) vals.push('0');

                parsedRows.push({ donem, unpadded, line, vals });
              }
            }
          }
        }

        // SGK dökümünde "İCRADA TOPLAM X TL BORÇ ASLI VAR." satırı varsa düz metin yedek eşlemesi için tutarı oku
        const reportedIcraMatch = block.match(/İCRADA\s+TOPLAM\s+([\d.,]+)\s*(?:TL|₺)?\s*BORÇ\s+ASLI/i);
        const reportedIcraAsilTotal = reportedIcraMatch
          ? parseFloat(reportedIcraMatch[1].replace(/\./g, '').replace(',', '.')) || 0
          : 0;

        // Kronolojik olarak sırala ve dönemleri hassas şekilde sınıflandır
        const parseNum = (v: string) => {
          if (!v) return 0;
          const p = v.replace(/[^0-9.,-]/g, '');
          if (!p || p === '-') return 0;
          const num = parseFloat(p.replace(/\./g, '').replace(',', '.'));
          return isNaN(num) ? 0 : num;
        };

        // Eskiden yeniye sırala (İCRADA TOPLAM eşlemesi için kronolojik sıra gerekir)
        const sortedRows = [...parsedRows].sort((a, b) => a.donem.localeCompare(b.donem));
        const sortedDonemList = Array.from(new Set(sortedRows.map((r) => r.donem)));
        const hasAnyHtmlForBlock = sortedRows.some(
          (r) =>
            (detectedIcra && (detectedIcra.has(r.donem) || detectedIcra.has(r.unpadded))) ||
            (detectedNotIcra && (detectedNotIcra.has(r.donem) || detectedNotIcra.has(r.unpadded)))
        );

        // Düz metinde "İCRADA TOPLAM X TL BORÇ ASLI VAR" varsa ve HTML bilgisi yoksa, eskiden yeniye tutarı eşleştir
        const plainTextIcraSet = new Set<string>();
        if (!hasAnyHtmlForBlock && reportedIcraAsilTotal > 0) {
          let runningAsil = 0;
          for (const row of sortedRows) {
            const rPrimAsil = parseNum(row.vals[0]);
            const rToplamAsil = parseNum(row.vals[16]) || rPrimAsil;
            const rPrimGZ = parseNum(row.vals[1]);
            const rToplamGZ = parseNum(row.vals[17]);
            const rIsCari = (rToplamAsil > 0 || rPrimAsil > 0) && rToplamGZ === 0 && rPrimGZ === 0;
            if (rIsCari) continue;
            if (runningAsil + rToplamAsil <= reportedIcraAsilTotal + 0.05) {
              plainTextIcraSet.add(row.donem);
              runningAsil += rToplamAsil;
            }
          }
        }

        parsedRows.forEach(({ donem, unpadded, line, vals }) => {
          const primAsil = parseNum(vals[0]);
          const primGZ = parseNum(vals[1]);
          const toplamAsil = parseNum(vals[16]) || primAsil;
          const toplamGZ = parseNum(vals[17]);

          // 1. 7440 Yapılandırma / Af Kapsamı: 2022/12 ve öncesi veya satırda "7440" yazan dönemler
          const is7440 =
            /\b7440\b/i.test(line) ||
            (item.has7440 && donemToSortNumLocal(donem) > 0 && donemToSortNumLocal(donem) <= 202212);
          if (is7440) item.has7440 = true;

          // 2. Cari Dönem: Asıl borcu olup gecikme zammı 0 olan en son dönem
          const isCariDonem = (toplamAsil > 0 || primAsil > 0) && toplamGZ === 0 && primGZ === 0;

          let isIcra = false;

          if (isCariDonem || is7440) {
            isIcra = false;
          } else if (
            detectedIcra &&
            (detectedIcra.has(donem) || detectedIcra.has(unpadded))
          ) {
            // HTML incelemesinde kırmızı/altı çizili olarak tespit edildi -> İCRADA
            isIcra = true;
          } else if (
            detectedNotIcra &&
            (detectedNotIcra.has(donem) || detectedNotIcra.has(unpadded))
          ) {
            // HTML incelemesinde altı çizili ve kırmızı OLMADIĞI görüldü -> KESİNLİKLE İŞVERENDE
            isIcra = false;
          } else if (!hasAnyHtmlForBlock && reportedIcraAsilTotal > 0) {
            isIcra = plainTextIcraSet.has(donem);
          } else if (/\b(?:işveren|isveren|işverende|isverende)\b|\[işveren\]/i.test(line)) {
            isIcra = false;
          } else if (/\b(?:icra|i̇cra|haciz|hacizli)\b|<u>|<ins>|\[icra\]/i.test(line)) {
            isIcra = true;
          } else if (
            sortedDonemList.length >= 2 &&
            donem === sortedDonemList[sortedDonemList.length - 1] &&
            toplamGZ < 35
          ) {
            // Düz metin yapıştırmada HTML yoksa yalnızca en son ay (çok düşük GZ'li) işverende kabul edilir
            isIcra = false;
          } else {
            // Geçmiş dönem gecikme zamlı borçlar icrada
            isIcra = true;
          }

          const ay: AyDetay = {
            donem,
            isIcra,
            isCariDonem,
            is7440,
            primAsil,
            primGZ,
            ipcAsil: parseNum(vals[2]),
            ipcGZ: parseNum(vals[3]),
            ekpAsil: parseNum(vals[4]),
            ekpGZ: parseNum(vals[5]),
            oivAsil: parseNum(vals[6]),
            oivGZ: parseNum(vals[7]),
            issizlikAsil: parseNum(vals[8]),
            issizlikGZ: parseNum(vals[9]),
            damgaAsil: parseNum(vals[10]),
            damgaGZ: parseNum(vals[11]),
            dPrimAsil: parseNum(vals[12]),
            dPrimGZ: parseNum(vals[13]),
            dEkpAsil: parseNum(vals[14]),
            dEkpGZ: parseNum(vals[15]),
            toplamAsil,
            toplamGZ,
            genelToplam: parseNum(vals[18]),
          };

          item.aylar.push(ay);
          Object.keys(item.totals).forEach((k) => {
            item.totals[k] += (ay as any)[k] || 0;
          });
        });

        // Eksik alanları blok genelinden tespit et
        if (!item.sicilNo) {
          const sicilMatch = block.match(/(?:[1-4]\s+\d{4}\s+\d{2}\s+\d{2}\s+\d{6,8}\s+\d{3}\s+[\d-]{5}\s+\d{3}\s+\d{3}|\b\d{24,29}\b)/);
          if (sicilMatch) {
            item.sicilNo = sicilMatch[0].replace(/[^0-9]/g, '').substring(0, 29);
          }
        }

        if (!item.unvan) {
          const unvanMatch = block.match(
            /(?:^|\n)\s*(?:(?:İşyeri\s+)?(?:Ünvan[ı]?|Unvan[ı]?|Adı\s+Soyadı(?:\s*\/\s*Ünvanı)?|İşyeri\s*Adı))\s*[:\t-]?\s*([^\n\r]+)/i
          );
          if (unvanMatch && unvanMatch[1]) {
            item.unvan = unvanMatch[1].replace(/sicilno\s*kopyala/gi, '').trim();
          }
        }

        if (!item.unvan) {
          const companyLine = lines.find((l) =>
            /\b(LTD\.?|ŞTİ\.?|TİC\.?|SAN\.?|A\.?Ş\.?|LİMİTED|ANONİM|ŞİRKETİ)\b/i.test(l) &&
            !l.toLowerCase().includes('sgm') &&
            !l.toLowerCase().includes('adres') &&
            !l.toLowerCase().includes('kanun') &&
            !l.toLowerCase().includes('sicil')
          );
          if (companyLine) {
            item.unvan = companyLine.split(/[:\t]/).slice(-1)[0].trim();
          }
        }

        if (item.sicilNo || item.unvan || item.aylar.length > 0) {
          list.push(item);
        }
      });

      setIsyerleri(list);

      // İnceleme özeti
      let totalIcra = 0;
      let totalIsveren = 0;
      let totalCari = 0;
      const isverenList: string[] = [];
      const hasAnyClassifiedFromSource =
        (detectedIcra && detectedIcra.size > 0) ||
        (detectedNotIcra && detectedNotIcra.size > 0) ||
        /İCRADA\s+TOPLAM\s+[\d.,]+\s*(?:TL|₺)?\s*BORÇ\s+ASLI/i.test(sanitizedText);

      list.forEach((wp) => {
        wp.aylar.forEach((m) => {
          if (m.isCariDonem) {
            totalCari++;
          } else if (m.isIcra) {
            totalIcra++;
          } else {
            totalIsveren++;
            isverenList.push(m.donem);
          }
        });
      });

      if (totalIcra > 0 && totalIsveren > 0) {
        setAnalysisNote(
          `✅ Hassas İnceleme Tamamlandı: Toplam ${totalIcra + totalIsveren + totalCari} dönemden ${totalIcra} tanesi kırmızı/altı çizili (İCRADA), ${totalIsveren} tanesi altı çizili olmayan (İŞVERENDE: ${isverenList.join(', ')}), ${totalCari} tanesi CARİ DÖNEM olarak ayrıştırıldı.`
        );
      } else if (!hasAnyClassifiedFromSource && !hasHtmlDetectionRef.current && list.length > 0) {
        setAnalysisNote(
          `⚠️ Yapıştırılan metinde renk/alt çizgi (HTML) bilgisi bulunamadı (düz metin olarak geldi). Doğrudan SGK ekranından Ctrl+C ile kopyalayıp yapıştırın veya tablodaki rozete tıklayarak İCRADA/İŞVERENDE durumunu değiştirin.`
        );
      } else if (totalIcra > 0 && totalIsveren === 0) {
        setAnalysisNote(
          `🏛️ Hassas İnceleme: Tüm ${totalIcra} dönem kırmızı/altı çizili (İCRADA) olarak tespit edildi.`
        );
      } else if (totalIsveren > 0 && totalIcra === 0) {
        setAnalysisNote(
          `🏢 Hassas İnceleme: ${totalIsveren} dönemin altı çizili olmadığı tespit edildi ve İŞVERENDE olarak ayrıştırıldı.`
        );
      }

      // Otomatik Aktarım: 7440 (≤2022/12) varsa onu hariç tutup 2023/01+ tutarını aktar
      if (autoTransfer && onTransferToTecil && list.length > 0) {
        const parsedGrandTotals = list.reduce(
          (acc, curr) => {
            curr.aylar
              .filter((m) => !m.is7440)
              .forEach((m) => {
                Object.keys(curr.totals).forEach((k) => {
                  acc[k] = (acc[k] || 0) + ((m as any)[k] || 0);
                });
              });
            return acc;
          },
          {} as Record<string, number>
        );

        const transferAmount =
          parsedGrandTotals.genelToplam > 0
            ? parsedGrandTotals.genelToplam
            : parsedGrandTotals.toplamAsil || 0;

        if (transferAmount > 0) {
          const firstWp = list[0];
          onTransferToTecil(
            transferAmount,
            firstWp?.unvan,
            firstWp?.sicilNo,
            firstWp?.adres,
            firstWp?.sgm,
            computeBorcTuruDagilimi(parsedGrandTotals, parsedGrandTotals.genelToplam <= 0)
          );
        }
      }
    } catch (e) {
      console.error('SGK döküm ayrıştırma hatası:', e);
    }
  };

  // Doğrudan Yapıştırma (Tek veya Çoklu İşyeri Desteği & Hassas HTML Taraması)
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain') || '';

    const textarea = e.currentTarget;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const currentVal = rawText;

    let targetText = text;

    const isReplacingAll =
      (start === 0 && end === currentVal.length) ||
      !currentVal.trim() ||
      currentVal === DEFAULT_RAW_SAMPLE;

    if (!isReplacingAll) {
      const prefix = currentVal.substring(0, start);
      const suffix = currentVal.substring(end);
      const needsSeparator = prefix.length > 0 && !prefix.endsWith('\n\n');
      const sep = needsSeparator ? (prefix.endsWith('\n') ? '\n' : '\n\n') : '';
      targetText = prefix + sep + text + suffix;
    }

    setRawText(targetText);

    // En hassas HTML incelemesi yap:
    // Kırmızı/altı çizili veya stil imzasıyla ayrışan eski dönemler -> icraSet
    // Mavi/altı çizili olmayan yeni dönemler -> isverenSet
    const { icraSet, isverenSet, hasHtmlStructure } = detectPeriodsFromHtml(html);
    hasHtmlDetectionRef.current = hasHtmlStructure || icraSet.size > 0 || isverenSet.size > 0;
    detectedIcraSetRef.current = icraSet;
    detectedIsverenSetRef.current = isverenSet;

    executeParsing(targetText, icraSet, isverenSet, true);
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;
    setPdfLoading(true);
    try {
      const extractedParts: string[] = [];
      let totalPages = 0;

      for (const file of fileList) {
        const { text, pageCount } = await extractTextFromPdf(file);
        if (text.trim()) {
          extractedParts.push(text.trim());
          totalPages += pageCount;
        }
      }

      if (extractedParts.length === 0) {
        setAnalysisNote(
          `⚠️ Seçilen PDF dosyasından metin okunamadı (taranmış görüntü PDF olabilir). SGK ekranından Ctrl+C ile kopyalayıp yapıştırabilirsiniz.`
        );
        return;
      }

      hasHtmlDetectionRef.current = false;
      detectedIcraSetRef.current = new Set();
      detectedIsverenSetRef.current = new Set();

      const hasExistingUserText = rawText.trim() && rawText.trim() !== DEFAULT_RAW_SAMPLE.trim();
      const combinedNew = extractedParts.join('\n\n--- İŞYERİ ---\n\n');
      const finalTargetText =
        hasExistingUserText && fileList.length === 1
          ? `${rawText.trim()}\n\n--- İŞYERİ ---\n\n${combinedNew}`
          : combinedNew;

      setRawText(finalTargetText);
      executeParsing(finalTargetText, undefined, undefined, true);
      setAnalysisNote(
        `📄 ${extractedParts.length} PDF Okundu (Toplam ${totalPages} sayfa): Tüm işyeri/sicil dönemleri ve borç türleri ayrıştırıldı. Yeni PDF ekleyebilir veya Temizle ile sıfırlayabilirsiniz.`
      );
    } catch {
      setAnalysisNote(
        `❌ PDF dosyası okunurken bir hata oluştu. Lütfen geçerli bir SGK Dönem Borç Dökümü PDF'si seçin.`
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const handleToggleMonthStatus = (wpIdx: number, donem: string) => {
    setIsyerleri((prev) =>
      prev.map((wp, idx) => {
        if (idx !== wpIdx) return wp;
        const aylar = wp.aylar.map((m) =>
          m.donem === donem && !m.isCariDonem ? { ...m, isIcra: !m.isIcra } : m
        );
        return { ...wp, aylar };
      })
    );
  };

  useEffect(() => {
    if (rawText && rawText.trim()) {
      executeParsing(rawText, INITIAL_SAMPLE_ICRA, INITIAL_SAMPLE_ISVEREN, false);
    }
  }, []);

  useEffect(() => {
    if (onPeriodsChange) {
      const mergedMap = new Map<
        string,
        { donem: string; genelToplam: number; primAsil: number; isIcra: boolean; isCariDonem: boolean; is7440?: boolean }
      >();
      isyerleri.forEach((wp) => {
        wp.aylar.forEach((m) => {
          const existing = mergedMap.get(m.donem);
          if (existing) {
            existing.genelToplam = Math.round((existing.genelToplam + (m.genelToplam || 0)) * 100) / 100;
            existing.primAsil = Math.round((existing.primAsil + (m.primAsil || 0)) * 100) / 100;
            existing.isIcra = existing.isIcra || m.isIcra;
            existing.isCariDonem = existing.isCariDonem || m.isCariDonem;
            existing.is7440 = Boolean(existing.is7440 && m.is7440);
          } else {
            mergedMap.set(m.donem, {
              donem: m.donem,
              genelToplam: Math.round((m.genelToplam || 0) * 100) / 100,
              primAsil: Math.round((m.primAsil || 0) * 100) / 100,
              isIcra: m.isIcra,
              isCariDonem: m.isCariDonem,
              is7440: m.is7440,
            });
          }
        });
      });
      onPeriodsChange(Array.from(mergedMap.values()));
    }

    if (onSicillerChange) {
      const sicilList: SicilDokumOzet[] = isyerleri.map((wp, idx) => ({
        id: `panel-sicil-${idx}-${wp.sicilNo || 'nosicil'}`,
        sicilNo: wp.sicilNo || '',
        unvan: wp.unvan || `${idx + 1}. İşyeri`,
        has7440: wp.has7440,
        donemler: wp.aylar.map((m) => ({
          donem: m.donem,
          genelToplam: Math.round((m.genelToplam || 0) * 100) / 100,
          primAsil: Math.round((m.primAsil || 0) * 100) / 100,
          isIcra: m.isIcra,
          isCariDonem: m.isCariDonem,
          is7440: m.is7440,
        })),
      }));
      onSicillerChange(sicilList);
    }
  }, [isyerleri, onPeriodsChange, onSicillerChange]);

  const handlePrint = () => {
    window.print();
  };

  const grandTotals = isyerleri.reduce(
    (acc, curr) => {
      Object.keys(curr.totals).forEach((k) => {
        acc[k] = (acc[k] || 0) + (curr.totals[k] || 0);
      });
      return acc;
    },
    {} as Record<string, number>
  );

  const hasAny7440 = isyerleri.some((wp) => wp.has7440 || wp.aylar.some((m) => m.is7440));
  const post7440Totals = isyerleri.reduce(
    (acc, curr) => {
      curr.aylar
        .filter((m) => !m.is7440)
        .forEach((m) => {
          Object.keys(curr.totals).forEach((k) => {
            acc[k] = (acc[k] || 0) + ((m as any)[k] || 0);
          });
        });
      return acc;
    },
    {} as Record<string, number>
  );

  const allIsverenMonths = Array.from(
    new Set(
      isyerleri.flatMap((wp) =>
        wp.aylar.filter((m) => !m.isIcra && !m.isCariDonem && !m.is7440).map((m) => m.donem)
      )
    )
  );

  // Manuel Aktarım Fonksiyonu: 7440 af kapsamı (≤2022/12) varsa onu hariç tutup 2023/01+ tutarını aktarır
  const handleTransfer = (useGenel: boolean = true) => {
    if (!onTransferToTecil) return;
    const sourceTotals = hasAny7440 ? post7440Totals : grandTotals;
    const targetAmount = useGenel
      ? (sourceTotals.genelToplam > 0 ? sourceTotals.genelToplam : sourceTotals.toplamAsil)
      : (sourceTotals.toplamAsil > 0 ? sourceTotals.toplamAsil : sourceTotals.genelToplam);

    if (targetAmount > 0) {
      const firstWp = isyerleri[0];
      onTransferToTecil(
        targetAmount,
        firstWp?.unvan,
        firstWp?.sicilNo,
        firstWp?.adres,
        firstWp?.sgm,
        computeBorcTuruDagilimi(sourceTotals, !useGenel)
      );
    }
  };

  return (
    <section
      className="rounded-3xl border shadow-xl overflow-hidden transition-all duration-200"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-primary)',
      }}
    >
      {/* Akordeon Başlık Çubuğu */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full p-4 sm:px-6 flex items-center justify-between text-left transition-colors cursor-pointer group ${
          guideMode === 'gps_pulse' && !isOpen && isyerleri.length === 0
            ? 'ring-2 ring-inset ring-amber-400/70'
            : ''
        }`}
        style={{
          backgroundColor: isOpen ? 'var(--bg-elevated)' : 'var(--bg-secondary)',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-600 group-hover:!text-white group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-slate-100">
                SGK Dönem Borç Dökümü &amp; İcra/İşveren Hassas Ayrıştırma Aracı
              </h2>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-600 text-white font-bold tracking-wide">
                Açılır / Kapanır Panel
              </span>
              <AssistantTooltipPin
                guideMode={guideMode}
                title="Dönem Borç Dökümü Paneli"
                body="Paneli açıp SGK dökümünüzü yapıştırırsanız veya PDF seçerseniz İCRA / İŞVEREN / 7440 dönemleri ayrılır ve Genel Toplam tek tıkla aşağıdaki tecil hesaplamasına aktarılır."
              />
            </div>
            <p className="text-xs text-slate-500 font-medium">
              SGK sisteminden yapıştırdığınız döküm otomatik taranır: prim aslı altı çizili olanlar <strong><u>İCRADA</u></strong>, altı çizili olmayanlar <strong>İŞVERENDE</strong> gösterilir.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-full border transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
            style={{ borderColor: 'var(--border-primary)' }}
          >
            <ChevronDown className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          </div>
        </div>
      </button>

      {/* Açılır / Kapanır İçerik */}
      {isOpen && (
        <div className="p-4 sm:p-6 border-t space-y-6" style={{ borderColor: 'var(--border-primary)' }}>
          <SectionAssistantBanner
            sectionId="dokum"
            guideMode={guideMode}
            onSelectGuideMode={onSelectGuideMode}
            classicBadge="DÖKÜM YARDIMCISI"
            classicText="e-Devlet / MOSİP tablosunu kopyalayıp doğrudan yapıştırın veya çoklu PDF seçin. Altı çizili tutarlar İCRADA, normal tutarlar İŞVERENDE sayılır; 7440 (≤2022/12) dönemleri otomatik hariç tutulur."
            gpsText={
              isyerleri.length === 0
                ? '1. Adım: Parlayan "PDF Yükle (Çoklu)" butonuna tıklayın veya parlayan SGK Veri Girişi kutusuna dökümü yapıştırın.'
                : hasAny7440
                ? '7440 sonrası güncel borç ayrıştırıldı — parlayan "7440 Sonrası Toplamı Aktar" butonuyla tecile geçin.'
                : 'Dönem dökümü hazır — parlayan "Genel Toplamı Borç Tutarına Aktar" butonuyla hesaplamaya aktarın.'
            }
            gpsBadge={isyerleri.length > 0 ? `${isyerleri.length} İşyeri Ayrıştırıldı` : 'Veri Bekleniyor'}
            gpsCompleted={isyerleri.length > 0}
            stripTitle="3 Karede Dönem Borç Dökümü"
            stripFrames={[
              {
                badge: '1. KARE',
                title: 'Yapıştır veya PDF Seç',
                desc: 'e-Devlet / SGK metnini yapıştırın ya da birden fazla PDF seçin.',
              },
              {
                badge: '2. KARE',
                title: 'İcra & 7440 Ayrımı',
                desc: 'İCRA, İŞVEREN ve ≤2022/12 (7440) dönemleri otomatik ayrılır.',
              },
              {
                badge: '3. KARE',
                title: 'Tecile Aktar',
                desc: 'Genel Toplam + borçlu bilgileri tek tıkla aşağıdaki forma iner.',
              },
            ]}
            voiceText="Dönem Borç Dökümü panelindesiniz. SGK sisteminden kopyaladığınız dökümü yapıştırabilir veya PDF Yükle butonuyla birden fazla işyerini tek seferde ayrıştırabilirsiniz."
            sgkMap={{
              portalTitle: 'SGK Portalında Dönem Borç Dökümü Yolu',
              menuPath: ['SGK İşveren Sistemi', 'Borç Sorgulama / Ödeme', 'İşveren Borç Görüntüleme'],
              targetItem: 'Dönem Borç Dökümü (PDF / Kopyala)',
              checkTitle: 'Bu Panel Ne Yapar?',
              checkLines: [
                'Altı çizili / kırmızı satırlar ➔ İCRADA ayrılır',
                '≤ 2022/12 dönemi + 7440 izi ➔ Tecil dışı işaretlenir',
                'Genel Toplam ➔ Aşağıdaki Borç Tutarına aktarılır',
              ],
            }}
            smartDropbox={{
              title: 'Hızlı Döküm PDF Yükleme',
              desc: '1 veya birden fazla Dönem Borç Dökümü PDF dosyasını tek seferde seçip ayrıştırın.',
              buttonLabel: pdfLoading ? 'Okunuyor...' : 'Döküm PDF Seç',
              onAction: () => pdfInputRef.current?.click(),
              statusBadge: isyerleri.length > 0 ? `${isyerleri.length} işyeri yüklü` : undefined,
            }}
          />

          {/* Üst Bar: Veri Girişi ve Hızlı Aksiyonlar */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="font-extrabold text-xs flex items-center gap-2 text-indigo-900 dark:text-indigo-300">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>SGK Veri Girişi (e-Devlet veya SGK sisteminden kopyalayıp doğrudan yapıştırın)</span>
                <AssistantTooltipPin
                  guideMode={guideMode}
                  title="Akıllı Yapıştırma & Çoklu Sicil"
                  body="Birden fazla işyeri dökümünü alt alta yapıştırabilirsiniz; sistem her Sicil No bloğunu ayrı sekme/kart olarak ayırır."
                />
              </label>

              <div className="flex items-center gap-2 flex-wrap">
                {onTransferToTecil && (grandTotals.genelToplam > 0 || grandTotals.toplamAsil > 0) && (() => {
                  const activeTotals = hasAny7440 ? post7440Totals : grandTotals;
                  const transferVal = activeTotals.genelToplam > 0 ? activeTotals.genelToplam : activeTotals.toplamAsil;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => handleTransfer(true)}
                        className={`px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                          guideMode === 'gps_pulse' && isyerleri.length > 0
                            ? 'ring-4 ring-amber-400 animate-pulse shadow-lg'
                            : ''
                        }`}
                        title={
                          hasAny7440
                            ? '7440 yapılandırması (≤2022/12) hariç 2023/01 ve sonrası Genel Toplam tutarını Borç Tutarına aktarır'
                            : 'Dönem dökümündeki Genel Toplam tutarını aşağıdaki Borç Tutarı (Prim Aslı) alanına aktarır'
                        }
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        <span>
                          ⚡ {hasAny7440 ? '7440 Sonrası Toplamı Aktar' : 'Genel Toplamı Borç Tutarına Aktar'} ({formatTL(transferVal)} ₺)
                        </span>
                      </button>
                      {activeTotals.toplamAsil > 0 && activeTotals.toplamAsil !== activeTotals.genelToplam && (
                        <button
                          type="button"
                          onClick={() => handleTransfer(false)}
                          className="px-2.5 py-1.5 rounded-lg border border-teal-600/40 text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                          title="Gecikme zamları hariç sadece prim asılları toplamını aktarır"
                        >
                          <span>Prim Aslını Aktar ({formatTL(activeTotals.toplamAsil)} ₺)</span>
                        </button>
                      )}
                    </>
                  );
                })()}
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={handlePdfUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={pdfLoading}
                  onClick={() => pdfInputRef.current?.click()}
                  className={`px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer ${
                    guideMode === 'gps_pulse' && isyerleri.length === 0
                      ? 'ring-4 ring-amber-400 animate-pulse shadow-lg'
                      : ''
                  }`}
                  title="Bir veya birden fazla SGK Dönem Borç Dökümü PDF dosyasını seçip otomatik ayrıştırır"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{pdfLoading ? 'PDF Okunuyor...' : 'PDF Yükle (Çoklu)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setIsyerleri([]);
                    setAnalysisNote('');
                    detectedIcraSetRef.current = new Set();
                    detectedIsverenSetRef.current = new Set();
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Temizle</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-indigo-600 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Yazdır</span>
                </button>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              className={`w-full h-36 p-3 font-mono text-xs rounded-xl border focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all ${
                guideMode === 'gps_pulse' && isyerleri.length === 0
                  ? 'ring-4 ring-amber-400 animate-pulse shadow-lg'
                  : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-primary)',
                color: 'var(--text-primary)',
              }}
              value={rawText}
              onChange={(e) => {
                const val = e.target.value;
                const isBulk = val.length > 50 && Math.abs(val.length - rawText.length) > 30;
                setRawText(val);
                executeParsing(
                  val,
                  detectedIcraSetRef.current,
                  detectedIsverenSetRef.current,
                  isBulk
                );
              }}
              onPaste={handlePaste}
              placeholder="e-Devlet veya SGK sisteminden kopyaladığınız dönem borç dökümünü buraya doğrudan yapıştırın... (Birden fazla işyeriniz varsa dökümleri alt alta doğrudan yapıştırmanız yeterlidir)"
              spellCheck="false"
            />

            {/* Doğrudan Yapıştırma Rehberi */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 text-[11px] text-indigo-950 dark:text-indigo-200 leading-relaxed">
              <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <strong>📋 Otomatik Hassas Ayrıştırma:</strong> e-Devlet veya SGK sisteminden kopyaladığınız metni buraya yapıştırdığınızda sistem hiçbir ek işlem yapmanıza gerek kalmadan dökümü analiz eder; kırmızı renkli / altı çizili olanları <strong><u>İCRADA</u></strong>, altı çizili olmayan mavi tutarları otomatik olarak <strong>İŞVERENDE</strong> olarak tanır.
              </div>
            </div>

            {analysisNote && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold">
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>{analysisNote}</span>
              </div>
            )}
          </div>

          {/* Boş Durum Bilgilendirmesi */}
          {isyerleri.length === 0 && (
            <div
              className="rounded-2xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-primary)',
              }}
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <FileText className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  SGK Dönem Borç Dökümü Alanı Boş
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  SGK veya e-Devlet MOSİP ekranından kopyaladığınız dönem borç dökümü metnini yukarıdaki alana yapıştırdığınızda işyeri ve dönemler anında listelenecek, Genel Toplam doğrudan Borç Tutarı (Prim Aslı) alanına aktarılacaktır.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={pdfLoading}
                  onClick={() => pdfInputRef.current?.click()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-colors cursor-pointer ${
                    guideMode === 'gps_pulse' && isyerleri.length === 0
                      ? 'ring-4 ring-amber-400 animate-pulse shadow-lg'
                      : ''
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{pdfLoading ? 'PDF Okunuyor...' : 'Dönem Borç Dökümü PDF Yükle'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(DEFAULT_RAW_SAMPLE);
                    detectedIcraSetRef.current = new Set(INITIAL_SAMPLE_ICRA);
                    detectedIsverenSetRef.current = new Set(INITIAL_SAMPLE_ISVEREN);
                    executeParsing(DEFAULT_RAW_SAMPLE, INITIAL_SAMPLE_ICRA, INITIAL_SAMPLE_ISVEREN, false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Örnek Dökümü Yükle</span>
                </button>
              </div>
            </div>
          )}

          {/* İşveren Servisinde Kalan Aylar ve İcraya Devir Bilgilendirme Kartı */}
          {allIsverenMonths.length > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 text-amber-950 dark:text-amber-100 space-y-3 shadow-md">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-black text-sm sm:text-base text-amber-900 dark:text-amber-200">
                      📢 SGK İŞVEREN SERVİSİ TAKİBİNDEKİ DÖNEMLER TESPİT EDİLDİ ({allIsverenMonths.join(', ')}):
                    </h4>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {allIsverenMonths.map((m) => (
                        <span
                          key={m}
                          className="px-2.5 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 font-black text-xs border border-amber-400 shadow-2xs"
                        >
                          🏢 {m} (İŞVERENDE)
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                    Bu aylar SGK sisteminde altı çizili olmayıp yasal tebligat süreci nedeniyle henüz icraya intikal etmemiştir (İşveren Servisi takibindedir).
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-100 space-y-2 leading-relaxed shadow-xs">
                <div className="font-extrabold flex items-center gap-1.5 text-amber-900 dark:text-amber-300">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>📌 İŞVEREN SERVİSİNDEN İCRAYA ATILMASI İÇİN YAPILMASI GEREKEN İŞLEM:</span>
                </div>
                <p>
                  <strong>6183 sayılı Kanun 48. madde</strong> uyarınca kamu borçlarının tecil ve taksitlendirilebilmesi için ilgili alacağın <strong>İcra Takip Servisi'ne devredilmiş (icraya intikal etmiş)</strong> olması zorunludur.
                </p>
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold space-y-1">
                  <p>
                    ⚡ <strong>{allIsverenMonths.join(' ve ')}</strong> dönem borçlarınızın tecil taksit planına dahil edilebilmesi için; bağlı bulunduğunuz <strong>Sosyal Güvenlik Merkezi (SGM) İşveren Primleri Servisi</strong> ile görüşülerek bu dönem borçlarının ivedilikle <strong>İCRA TAKİP SERVİSİNE DEVREDİLMESİ (İCRAYA ATILMASI)</strong> talep edilmelidir.
                  </p>
                  <p className="text-[11px] font-normal text-amber-800 dark:text-amber-300">
                    İşveren servisi borçları icra takip servisine aktardığında bu aylar SGK dökümünde altı çizili hale gelecek ve tecil hesabına dahil edilecektir.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* İşyeri Özetleri Tablosu */}
          {isyerleri.length > 0 && (
            <div
              className="rounded-2xl border shadow-sm overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-primary)',
              }}
            >
              <div className="px-4 py-3 border-b bg-indigo-50/50 dark:bg-indigo-950/40 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <span>İşyeri Özet Tablosu ({isyerleri.length} İşyeri)</span>
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold border-b text-[10px]">
                      <th rowSpan={2} className="p-2 border-r text-left whitespace-nowrap">İşyeri (Ünvan &amp; Sicil)</th>
                      <th colSpan={2} className="p-1 border-r text-center text-blue-700 bg-blue-50/60 dark:bg-blue-950/40">Prim</th>
                      <th colSpan={2} className="p-1 border-r text-center text-green-700 bg-green-50/60 dark:bg-green-950/40">IPC</th>
                      <th colSpan={2} className="p-1 border-r text-center text-purple-700 bg-purple-50/60 dark:bg-purple-950/40">EKP</th>
                      <th colSpan={2} className="p-1 border-r text-center text-teal-700 bg-teal-50/60 dark:bg-teal-950/40">İşsizlik</th>
                      <th colSpan={2} className="p-1 border-r text-center text-pink-700 bg-pink-50/60 dark:bg-pink-950/40">Damga</th>
                      <th rowSpan={2} className="p-2 border-r text-center bg-slate-200/60 dark:bg-slate-800 font-black">Toplam Asıl Borç</th>
                      <th rowSpan={2} className="p-2 border-r text-center bg-amber-100/60 dark:bg-amber-950/40 text-amber-800 font-black">Toplam GZ</th>
                      <th rowSpan={2} className="p-2 text-center bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 font-black">Genel Toplam</th>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-[9px] text-slate-500 border-b">
                      <th className="p-1 border-r text-blue-700 font-bold">ASIL</th>
                      <th className="p-1 border-r text-blue-700 font-bold">GZ</th>
                      <th className="p-1 border-r text-green-700 font-bold">ASIL</th>
                      <th className="p-1 border-r text-green-700 font-bold">GZ</th>
                      <th className="p-1 border-r text-purple-700 font-bold">ASIL</th>
                      <th className="p-1 border-r text-purple-700 font-bold">GZ</th>
                      <th className="p-1 border-r text-teal-700 font-bold">ASIL</th>
                      <th className="p-1 border-r text-teal-700 font-bold">GZ</th>
                      <th className="p-1 border-r text-pink-700 font-bold">ASIL</th>
                      <th className="p-1 border-r text-pink-700 font-bold">GZ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-mono text-[11px]" style={{ borderColor: 'var(--border-primary)' }}>
                    {isyerleri.map((wp, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/20 transition-colors">
                        <td className="p-2 border-r text-left font-sans whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {wp.unvan || (wp.sicilNo ? `İşyeri (${extractSicilSiraNo(wp.sicilNo) || wp.sicilNo})` : 'İşyeri')}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">{formatSgkSicilNo(wp.sicilNo) || wp.sicilNo}</div>
                        </td>
                        <td className="p-2 border-r text-blue-700 dark:text-blue-400 font-semibold">{formatTL(wp.totals.primAsil)}</td>
                        <td className="p-2 border-r text-blue-700 dark:text-blue-400">{formatTL(wp.totals.primGZ)}</td>
                        <td className="p-2 border-r text-green-700 dark:text-green-400 font-semibold">{formatTL(wp.totals.ipcAsil)}</td>
                        <td className="p-2 border-r text-green-700 dark:text-green-400">{formatTL(wp.totals.ipcGZ)}</td>
                        <td className="p-2 border-r text-purple-700 dark:text-purple-400 font-semibold">{formatTL(wp.totals.ekpAsil)}</td>
                        <td className="p-2 border-r text-purple-700 dark:text-purple-400">{formatTL(wp.totals.ekpGZ)}</td>
                        <td className="p-2 border-r text-teal-700 dark:text-teal-400 font-semibold">{formatTL(wp.totals.issizlikAsil)}</td>
                        <td className="p-2 border-r text-teal-700 dark:text-teal-400">{formatTL(wp.totals.issizlikGZ)}</td>
                        <td className="p-2 border-r text-pink-700 dark:text-pink-400 font-semibold">{formatTL(wp.totals.damgaAsil)}</td>
                        <td className="p-2 border-r text-pink-700 dark:text-pink-400">{formatTL(wp.totals.damgaGZ)}</td>
                        <td className="p-2 border-r font-black text-slate-900 dark:text-slate-100 bg-slate-100/50 dark:bg-slate-800/40">
                          {formatTL(wp.totals.toplamAsil)}
                        </td>
                        <td className="p-2 border-r font-bold text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30">
                          {formatTL(wp.totals.toplamGZ)}
                        </td>
                        <td className="p-2 font-black text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40">
                          {formatTL(wp.totals.genelToplam)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {isyerleri.length > 1 && (
                    <tfoot>
                      <tr className="bg-indigo-50/90 dark:bg-indigo-950/80 font-black border-t-2 text-[11px]" style={{ borderColor: 'var(--border-primary)' }}>
                        <td className="p-2.5 border-r text-left font-sans text-indigo-900 dark:text-indigo-200">
                          TÜM İŞYERLERİ TOPLAMI
                        </td>
                        <td className="p-2.5 border-r text-blue-900 dark:text-blue-300">{formatTL(grandTotals.primAsil)}</td>
                        <td className="p-2.5 border-r text-blue-900 dark:text-blue-300">{formatTL(grandTotals.primGZ)}</td>
                        <td className="p-2.5 border-r text-green-900 dark:text-green-300">{formatTL(grandTotals.ipcAsil)}</td>
                        <td className="p-2.5 border-r text-green-900 dark:text-green-300">{formatTL(grandTotals.ipcGZ)}</td>
                        <td className="p-2.5 border-r text-purple-900 dark:text-purple-300">{formatTL(grandTotals.ekpAsil)}</td>
                        <td className="p-2.5 border-r text-purple-900 dark:text-purple-300">{formatTL(grandTotals.ekpGZ)}</td>
                        <td className="p-2.5 border-r text-teal-900 dark:text-teal-300">{formatTL(grandTotals.issizlikAsil)}</td>
                        <td className="p-2.5 border-r text-teal-900 dark:text-teal-300">{formatTL(grandTotals.issizlikGZ)}</td>
                        <td className="p-2.5 border-r text-pink-900 dark:text-pink-300">{formatTL(grandTotals.damgaAsil)}</td>
                        <td className="p-2.5 border-r text-pink-900 dark:text-pink-300">{formatTL(grandTotals.damgaGZ)}</td>
                        <td className="p-2.5 border-r text-slate-900 dark:text-slate-100">{formatTL(grandTotals.toplamAsil)}</td>
                        <td className="p-2.5 border-r text-amber-800 dark:text-amber-300">{formatTL(grandTotals.toplamGZ)}</td>
                        <td className="p-2.5 text-indigo-950 dark:text-indigo-200 font-extrabold">{formatTL(grandTotals.genelToplam)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}

          {/* İşyerlerine Göre Detaylı Dönem Dökümü */}
          {isyerleri.map((wp, wIdx) => {
            const icraCount = wp.aylar.filter((m) => m.isIcra).length;
            const isverenCount = wp.aylar.filter((m) => !m.isIcra && !m.isCariDonem).length;
            const cariCount = wp.aylar.filter((m) => m.isCariDonem).length;

            const hasIcra = icraCount > 0;
            const hasIsveren = isverenCount > 0;
            const hasCariDonem = cariCount > 0;

            return (
              <div
                key={wIdx}
                className="rounded-2xl border p-4 sm:p-5 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-primary)',
                }}
              >
                {/* İşyeri Bilgi Kartı */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border text-xs" style={{ borderColor: 'var(--border-primary)' }}>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Ünvan &amp; Sicil No</span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100 text-sm block truncate" title={wp.unvan}>
                      {wp.unvan || '-'}
                    </span>
                    <span className="font-mono text-slate-500 text-[11px]">{formatSgkSicilNo(wp.sicilNo) || wp.sicilNo || '-'}</span>
                  </div>

                  <div className="md:border-l md:pl-3 border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Adres &amp; SGM</span>
                    <span className="text-slate-700 dark:text-slate-300 text-xs block truncate" title={wp.adres}>
                      {wp.adres || '-'}
                    </span>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200 dark:border-indigo-800">
                      {wp.sgm || '-'}
                    </span>
                  </div>

                  <div className="md:border-l md:pl-3 border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Kapsam &amp; Prim Oranı</span>
                    <div className="text-slate-700 dark:text-slate-300 text-xs">
                      <span>Alınış: <strong>{wp.kapsamAlinis || '-'}</strong></span>
                      <span className="mx-1 text-slate-300">|</span>
                      <span>Çıkış: <strong>{wp.kapsamCikis || '-'}</strong></span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-300 text-xs mt-0.5">
                      <span>Prim: <strong>%{wp.primOran || '-'}</strong></span>
                      {wp.eskiPrimOran && <span className="text-slate-400 ml-1">(Eski: %{wp.eskiPrimOran})</span>}
                    </div>
                  </div>
                </div>

                {/* Aylık Dönem Başlığı */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-b pb-2" style={{ borderColor: 'var(--border-primary)' }}>
                  <div className="space-y-0.5">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                      <span>Aylık Dönem Detayları ({wp.aylar.length} Ay)</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-bold border border-red-300 dark:border-red-800">
                        {icraCount} İCRADA (Asıl: {formatTL(wp.aylar.filter((m) => m.isIcra).reduce((s, m) => s + m.toplamAsil, 0))} ₺)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold border border-amber-300 dark:border-amber-700">
                        {isverenCount} İŞVERENDE (Asıl: {formatTL(wp.aylar.filter((m) => !m.isIcra && !m.isCariDonem).reduce((s, m) => s + m.toplamAsil, 0))} ₺)
                      </span>
                      {cariCount > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-800">
                          {cariCount} CARİ DÖNEM
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      SGK dökümünde kırmızı renkli ve altı çizili olan dönemler <strong><u>İCRADA</u></strong>, altı çizili olmayan mavi tutarlar <strong>İŞVERENDE</strong> olarak listelenmiştir.
                    </p>
                  </div>
                </div>

                {/* Aylık Detay Tablosu */}
                <div className="rounded-xl border overflow-x-auto shadow-xs" style={{ borderColor: 'var(--border-primary)' }}>
                  <table className="w-full text-xs text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold border-b text-[10px]">
                        <th className="p-2 border-r text-center w-8">#</th>
                        <th className="p-2 border-r text-left whitespace-nowrap">Dönem &amp; İcra/İşveren Durumu</th>
                        <th className="p-1 border-r text-blue-700 font-bold">Prim Asıl</th>
                        <th className="p-1 border-r text-blue-700 font-bold">Prim GZ</th>
                        <th className="p-1 border-r text-green-700 font-bold">IPC Asıl</th>
                        <th className="p-1 border-r text-green-700 font-bold">IPC GZ</th>
                        <th className="p-1 border-r text-purple-700 font-bold">EKP Asıl</th>
                        <th className="p-1 border-r text-purple-700 font-bold">EKP GZ</th>
                        <th className="p-1 border-r text-teal-700 font-bold">İşsizlik Asıl</th>
                        <th className="p-1 border-r text-teal-700 font-bold">İşsizlik GZ</th>
                        <th className="p-1 border-r text-pink-700 font-bold">Damga Asıl</th>
                        <th className="p-1 border-r text-pink-700 font-bold">Damga GZ</th>
                        <th className="p-2 border-r font-black text-slate-900 dark:text-slate-100 bg-slate-200/50 dark:bg-slate-800">Toplam Borç</th>
                        <th className="p-2 border-r font-bold text-amber-800 dark:text-amber-300 bg-amber-50/50 dark:bg-amber-950/30">Toplam GZ</th>
                        <th className="p-2 font-black text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40">Genel Toplam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y font-mono text-[11px]" style={{ borderColor: 'var(--border-primary)' }}>
                      {wp.aylar.map((m, mIdx) => (
                        <tr key={mIdx} className="hover:bg-indigo-50/20 transition-colors">
                          <td className="p-2 border-r text-center font-sans text-slate-400">{mIdx + 1}</td>
                          <td className="p-2 border-r text-left font-sans whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800 dark:text-slate-200 w-16">{m.donem}</span>
                              {m.is7440 ? (
                                <span
                                  className="text-[10px] bg-violet-100 dark:bg-violet-950/70 text-violet-800 dark:text-violet-200 px-2.5 py-0.5 rounded-full font-black border border-violet-300 dark:border-violet-700"
                                  title="7440 Sayılı Kanun yapılandırması (≤2022/12) kapsamında olduğundan 6183/48 tecile dahil edilmez"
                                >
                                  7440 YAPILANDIRMA
                                </span>
                              ) : m.isCariDonem ? (
                                <span className="text-[10px] bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 rounded-full font-bold border border-blue-200">
                                  CARİ DÖNEM
                                </span>
                              ) : m.isIcra ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleMonthStatus(wIdx, m.donem)}
                                  title="Durumu İŞVERENDE olarak değiştirmek için tıklayın"
                                  className="text-[10px] bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 px-2.5 py-0.5 rounded-full font-black border border-red-300 dark:border-red-800 underline tracking-wider shadow-xs cursor-pointer hover:opacity-80"
                                >
                                  <u>İCRADA</u>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleMonthStatus(wIdx, m.donem)}
                                  title="Durumu İCRADA olarak değiştirmek için tıklayın"
                                  className="text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 px-2.5 py-0.5 rounded-full font-black border-2 border-amber-400 dark:border-amber-600 shadow-xs cursor-pointer hover:opacity-80"
                                >
                                  İŞVERENDE
                                </button>
                              )}
                            </div>
                          </td>
                          <td
                            className={`p-2 border-r ${
                              m.isIcra
                                ? 'underline font-bold text-blue-900 dark:text-blue-200 decoration-red-600 decoration-2 bg-red-50/40 dark:bg-red-950/30'
                                : 'text-blue-700 dark:text-blue-400 font-semibold'
                            }`}
                            title={
                              m.isIcra
                                ? 'Prim Aslı İcrada (SGK sisteminde altı çizili link)'
                                : 'Prim Aslı İşverende (SGK sisteminde altı çizili değil)'
                            }
                          >
                            {m.isIcra ? <u>{formatTL(m.primAsil)}</u> : formatTL(m.primAsil)}
                          </td>
                          <td className="p-2 border-r text-blue-700 dark:text-blue-400">{formatTL(m.primGZ)}</td>
                          <td className="p-2 border-r text-green-700 dark:text-green-400">{formatTL(m.ipcAsil)}</td>
                          <td className="p-2 border-r text-green-700 dark:text-green-400">{formatTL(m.ipcGZ)}</td>
                          <td className="p-2 border-r text-purple-700 dark:text-purple-400">{formatTL(m.ekpAsil)}</td>
                          <td className="p-2 border-r text-purple-700 dark:text-purple-400">{formatTL(m.ekpGZ)}</td>
                          <td className="p-2 border-r text-teal-700 dark:text-teal-400">{formatTL(m.issizlikAsil)}</td>
                          <td className="p-2 border-r text-teal-700 dark:text-teal-400">{formatTL(m.issizlikGZ)}</td>
                          <td className="p-2 border-r text-pink-700 dark:text-pink-400">{formatTL(m.damgaAsil)}</td>
                          <td className="p-2 border-r text-pink-700 dark:text-pink-400">{formatTL(m.damgaGZ)}</td>
                          <td className="p-2 border-r font-bold text-slate-900 dark:text-slate-100 bg-slate-100/40 dark:bg-slate-800/30">
                            {formatTL(m.toplamAsil)}
                          </td>
                          <td className="p-2 border-r font-bold text-amber-700 dark:text-amber-400 bg-amber-50/40 dark:bg-amber-950/20">
                            {formatTL(m.toplamGZ)}
                          </td>
                          <td className="p-2 font-black text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40">
                            {formatTL(m.genelToplam)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-black border-t-2 text-[11px]" style={{ borderColor: 'var(--border-primary)' }}>
                        <td colSpan={2} className="p-2.5 border-r text-left font-sans text-slate-900 dark:text-slate-100">
                          GENEL TOPLAM:
                        </td>
                        <td className="p-2.5 border-r text-blue-900 dark:text-blue-300">{formatTL(wp.totals.primAsil)}</td>
                        <td className="p-2.5 border-r text-blue-900 dark:text-blue-300">{formatTL(wp.totals.primGZ)}</td>
                        <td className="p-2.5 border-r text-green-900 dark:text-green-300">{formatTL(wp.totals.ipcAsil)}</td>
                        <td className="p-2.5 border-r text-green-900 dark:text-green-300">{formatTL(wp.totals.ipcGZ)}</td>
                        <td className="p-2.5 border-r text-purple-900 dark:text-purple-300">{formatTL(wp.totals.ekpAsil)}</td>
                        <td className="p-2.5 border-r text-purple-900 dark:text-purple-300">{formatTL(wp.totals.ekpGZ)}</td>
                        <td className="p-2.5 border-r text-teal-900 dark:text-teal-300">{formatTL(wp.totals.issizlikAsil)}</td>
                        <td className="p-2.5 border-r text-teal-900 dark:text-teal-300">{formatTL(wp.totals.issizlikGZ)}</td>
                        <td className="p-2.5 border-r text-pink-900 dark:text-pink-300">{formatTL(wp.totals.damgaAsil)}</td>
                        <td className="p-2.5 border-r text-pink-900 dark:text-pink-300">{formatTL(wp.totals.damgaGZ)}</td>
                        <td className="p-2.5 border-r text-slate-900 dark:text-slate-100">{formatTL(wp.totals.toplamAsil)}</td>
                        <td className="p-2.5 border-r text-amber-800 dark:text-amber-300">{formatTL(wp.totals.toplamGZ)}</td>
                        <td className="p-2.5 text-indigo-950 dark:text-indigo-200 font-extrabold">{formatTL(wp.totals.genelToplam)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* 2026/24 Genelgesi Dönem Kapsam & 7440 Kontrolü */}
                {(() => {
                  const months7440 = wp.aylar.filter((m) => m.is7440);
                  const nonScopeMonths = wp.aylar.filter((m) => !m.is7440 && m.donem > '2026/11');
                  const scopeMonths = wp.aylar.filter((m) => !m.is7440 && m.donem <= '2026/11');
                  const scopeTotal = scopeMonths.reduce((s, m) => s + (m.genelToplam || 0), 0);
                  return (
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                        nonScopeMonths.length > 0 || months7440.length > 0
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                          : 'bg-teal-50/60 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800 text-teal-950 dark:text-teal-100'
                      }`}
                    >
                      <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${nonScopeMonths.length > 0 || months7440.length > 0 ? 'text-amber-600' : 'text-teal-600'}`} />
                      <div className="space-y-1">
                        <div className="font-bold">
                          2026/24 Genelgesi (%18 Faiz) Dönem Kapsam Kontrolü:
                        </div>
                        {months7440.length > 0 && (
                          <p className="text-[11px] leading-relaxed text-violet-900 dark:text-violet-200 font-semibold">
                            🛡️ <strong>7440 Yapılandırma Tespit Edildi:</strong> ≤2022/12 kapsamındaki{' '}
                            <strong>{months7440.length} dönem</strong> af/yapılandırma kapsamında olduğu için tecil hesabından hariç tutuldu;{' '}
                            <strong>yalnızca yapılandırma sonrası ({scopeMonths.length} dönem • {formatTL(scopeTotal)} ₺)</strong> 6183/48 kapsamına alınır.
                          </p>
                        )}
                        {nonScopeMonths.length > 0 ? (
                          <p className="text-[11px] leading-relaxed">
                            <strong>{scopeMonths.length} dönem</strong> (2026/11 ve öncesi{months7440.length > 0 ? ', 7440 sonrası' : ''}) %18 tecil faizi kapsamındadır.{' '}
                            <strong>{nonScopeMonths.map((m) => m.donem).join(', ')}</strong> dönem(ler)i ödeme vadesi 31.01.2027 sonrasına denk geldiği için (2026/12 ve sonrası) bu plana dâhil edilmez; yürürlükteki oranla ayrı tecil talep edilir.
                          </p>
                        ) : (
                          <p className="text-[11px] leading-relaxed">
                            {months7440.length > 0 ? '7440 sonrası kalan' : 'Listelenen tüm'} <strong>{scopeMonths.length} dönem</strong> (2026/11 ve öncesi) 2026/24 Genelgesi (%18 tecil faizi) tarih kapsamındadır. İcraya intikal etmiş borçlar ile 01.02.2027'ye kadar kesinleşmiş İPC'ler en geç <strong>01.02.2027</strong> tarihine kadar peşinatı ödenerek %18 ile tecil edilebilir.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Önemli Bilgilendirme Kutusu (İcraya Gelmeyenler & Cari Dönem) */}
                {(hasIsveren || hasCariDonem) && (
                  <div className="p-4 rounded-xl border space-y-3 bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-xs">
                    <div className="font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-sm">
                      <AlertCircle className="w-4 h-4 text-indigo-600" />
                      <span>Dönem Borç Durumu &amp; Tecil Ön Şartları:</span>
                    </div>

                    {hasIsveren && (
                      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 space-y-2 shadow-xs">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded-md bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-black text-xs">
                            ⚠️ DİKKAT
                          </span>
                          <span className="font-extrabold text-sm text-amber-900 dark:text-amber-200">
                            İcraya Atılmayıp İşverende Olan Aylar ({isverenCount} Ay):
                          </span>
                        </div>
                        <p className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed font-medium">
                          Aşağıda listelenen dönemler SGK sisteminde altı çizili olmayıp henüz icraya intikal etmemiştir (işverende kalmıştır). <strong>6183 sayılı Kanun 48. madde kapsamında tecil ve taksitlendirme işlemine dahil edilebilmesi için bu borçların ivedilikle İCRAYA ATILMASI (ilgili SGK servisince icra takip servisine devredilmesi) gerekmektedir:</strong>
                        </p>
                        <div className="font-bold text-amber-950 dark:text-amber-100 font-mono text-xs flex flex-wrap gap-2 pt-1">
                          {wp.aylar
                            .filter((m) => !m.isIcra && !m.isCariDonem)
                            .map((m) => (
                              <span
                                key={m.donem}
                                className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/70 border-2 border-amber-400 dark:border-amber-600 font-black shadow-2xs flex items-center gap-1"
                              >
                                <span>{m.donem}</span>
                                <span className="text-[11px] font-sans font-normal">({formatTL(m.primAsil)} ₺)</span>
                                <span className="text-[10px] text-amber-800 dark:text-amber-200 ml-1">İşverende</span>
                              </span>
                            ))}
                        </div>
                      </div>
                    )}

                    {hasCariDonem && (
                      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 text-blue-900 dark:text-blue-200 space-y-1">
                        <span className="font-bold text-xs text-blue-800 dark:text-blue-300">
                          ℹ️ Cari Dönem Aylar (Gecikme Zammı İşlememiş - Tecile Alınmaz):
                        </span>
                        <p className="text-[11px] text-blue-700 dark:text-blue-300/90">
                          Asıl tutarı olup gecikme zammı henüz işlememiş olan bu aylar cari dönem kabul edilir ve 6183 sayılı Kanun tecil taksitlendirmesine <u>dahil edilmez</u>:
                        </p>
                        <div className="font-bold text-blue-700 dark:text-blue-400 font-mono text-xs flex flex-wrap gap-1.5 pt-0.5">
                          {wp.aylar.filter((m) => m.isCariDonem).map((m) => (
                            <span key={m.donem} className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 border border-blue-300 dark:border-blue-800">
                              {m.donem} ({formatTL(m.primAsil)} ₺)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
