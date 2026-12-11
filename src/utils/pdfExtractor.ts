import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfTextCell {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface PdfExtractResult {
  text: string;
  pageCount: number;
}

export const extractTextFromPdf = async (file: File): Promise<PdfExtractResult> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const cells: PdfTextCell[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim() !== '') {
        const transform = item.transform;
        const x = Array.isArray(transform) ? Number(transform[4]) || 0 : 0;
        const y = Array.isArray(transform) ? Number(transform[5]) || 0 : 0;
        const width = typeof item.width === 'number' ? item.width : 0;
        cells.push({ str: item.str, x, y, width });
      }
    }

    // PDF koordinatlarında Y yukarı doğru artar; üstten alta sırala
    cells.sort((a, b) => b.y - a.y || a.x - b.x);

    const rows: { y: number; items: PdfTextCell[] }[] = [];
    const yTolerance = 3.5;

    for (const cell of cells) {
      const targetRow = rows.find((r) => Math.abs(r.y - cell.y) <= yTolerance);
      if (targetRow) {
        targetRow.items.push(cell);
      } else {
        rows.push({ y: cell.y, items: [cell] });
      }
    }

    const sortedRows = rows.sort((a, b) => b.y - a.y);
    const rowLines = sortedRows.map((row) => {
      const sorted = [...row.items].sort((a, b) => a.x - b.x);
      let line = '';
      let prevEnd = 0;

      sorted.forEach((cell, idx) => {
        const textPart = cell.str.trim();
        if (!textPart) return;
        if (idx === 0 || !line) {
          line = textPart;
        } else {
          const gap = cell.x - prevEnd;
          line += gap >= 8 ? `\t${textPart}` : ` ${textPart}`;
        }
        prevEnd = cell.x + cell.width;
      });

      return { y: row.y, text: line.trim() };
    }).filter((r) => r.text.length > 0);

    // Tablo içindeki boş satır ayraçlarını (ör. SGK Ödeme Planı'nda ödenen/ödenmeyen sınırı)
    // satırlar arası Y mesafesinden (~2x satır yüksekliği) algılayıp boş satır ("\n\n") olarak koru.
    const gaps: number[] = [];
    for (let i = 1; i < rowLines.length; i++) {
      gaps.push(rowLines[i - 1].y - rowLines[i].y);
    }
    const denseGaps = gaps.filter((g) => g >= 6 && g <= 35).sort((a, b) => a - b);
    const fallbackStep =
      denseGaps.length > 0 ? denseGaps[Math.floor(denseGaps.length * 0.35)] : 0;

    const linesWithSeparators: string[] = [];
    rowLines.forEach((r, i) => {
      if (i > 0) {
        const dy = rowLines[i - 1].y - r.y;
        const prevDy = i - 2 >= 0 ? gaps[i - 2] : undefined;
        const nextDy = i < gaps.length ? gaps[i] : undefined;
        const validNeighbors = [prevDy, nextDy].filter(
          (g): g is number => g !== undefined && g >= 6 && g <= 35
        );
        const refStep =
          validNeighbors.length === 2
            ? (validNeighbors[0] + validNeighbors[1]) / 2
            : validNeighbors.length === 1
            ? validNeighbors[0]
            : fallbackStep;

        if (refStep > 0 && dy >= refStep * 1.65 && dy <= refStep * 4.5) {
          linesWithSeparators.push('');
        }
      }
      linesWithSeparators.push(r.text);
    });

    pageTexts.push(linesWithSeparators.join('\n'));
  }

  return {
    text: pageTexts.join('\n'),
    pageCount: pdf.numPages,
  };
};
