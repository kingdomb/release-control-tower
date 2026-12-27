import { cell, sheetName, type Tone, type Workbook } from './sheets';

/**
 * Writes a Workbook description as a real Excel file, and reads tables back out of one.
 * The Excel library is large, so it is loaded only when one of these is called.
 */
const INK = 'FF18222F';
const RULE = 'FFD3DAE3';
const FILL: Record<Tone, { fill: string; font: string }> = {
  good: { fill: 'FFE4F2EA', font: 'FF256B42' },
  bad: { fill: 'FFFBE7EA', font: 'FFB4122B' },
  warn: { fill: 'FFFBF1DF', font: 'FF7A4E08' },
  muted: { fill: 'FFF6F8FB', font: 'FF46525F' },
};

const load = async () => (await import('exceljs')).default;

export async function writeXlsx(book: Workbook): Promise<ArrayBuffer> {
  const ExcelJS = await load();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Release Control Tower';
  wb.created = new Date();

  for (const sheet of book.sheets) {
    const headerRow = sheet.notes.length + 3; // title, notes, a blank line, then the header
    const ws = wb.addWorksheet(sheetName(sheet.name), { views: [{ state: 'frozen', ySplit: headerRow }] });
    ws.columns = sheet.columns.map((c) => ({ width: c.width }));

    const title = ws.getCell(1, 1);
    title.value = sheet.title;
    title.font = { bold: true, size: 14, color: { argb: INK } };
    sheet.notes.forEach((note, i) => {
      const c = ws.getCell(2 + i, 1);
      c.value = note;
      c.font = { color: { argb: 'FF46525F' } };
    });

    const head = ws.getRow(headerRow);
    sheet.columns.forEach((c, i) => {
      const h = head.getCell(i + 1);
      h.value = c.header;
      h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } };
      h.alignment = { vertical: 'middle', wrapText: true };
    });
    head.height = 44;

    sheet.rows.forEach((row, r) => {
      const line = ws.getRow(headerRow + 1 + r);
      sheet.columns.forEach((col, i) => {
        const c = cell(row[i] ?? null);
        const x = line.getCell(i + 1);
        x.value = c.v;
        if (col.format && (typeof c.v === 'number' || c.v instanceof Date)) x.numFmt = col.format;
        x.alignment = { vertical: 'top', wrapText: !!col.wrap };
        x.border = { bottom: { style: 'thin', color: { argb: RULE } } };
        const tone = c.tone ? FILL[c.tone] : null;
        if (tone) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tone.fill } };
        if (tone || c.bold) x.font = { bold: !!c.bold, ...(tone ? { color: { argb: tone.font } } : {}) };
        if (col.choices) {
          x.dataValidation = { type: 'list', allowBlank: true, formulae: [`"${col.choices.join(',')}"`], showErrorMessage: true, errorTitle: 'Choose from the list', error: `Use one of: ${col.choices.join(', ')}` };
        }
      });
    });

    if (sheet.rows.length) {
      ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow + sheet.rows.length, column: sheet.columns.length } };
    }
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

const text = (v: unknown): string => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (o.richText) return o.richText.map((t) => t.text).join('');
    if (o.text !== undefined) return String(o.text);
    if (o.result !== undefined) return text(o.result);
  }
  return String(v);
};

/**
 * The table on each sheet of an Excel file, as rows keyed by column header. The header is the
 * first row for which `isHeader` says yes (forms have a title and notes above the table).
 */
export async function readXlsx(data: ArrayBuffer, isHeader: (cells: string[]) => boolean): Promise<Record<string, string>[]> {
  const ExcelJS = await load();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const out: Record<string, string>[] = [];
  wb.eachSheet((ws) => {
    let headers: string[] | null = null;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (c, col) => {
        cells[col - 1] = text(c.value).trim();
      });
      if (!headers) {
        if (isHeader(cells.map((c) => c ?? ''))) headers = cells.map((c) => c ?? '');
        return;
      }
      const record: Record<string, string> = {};
      headers.forEach((h, i) => {
        if (h) record[h] = cells[i] ?? '';
      });
      if (Object.values(record).some((v) => v !== '')) out.push(record);
    });
  });
  return out;
}

/** Save a file the browser already holds in memory. */
export function downloadBytes(fileName: string, mime: string, data: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
