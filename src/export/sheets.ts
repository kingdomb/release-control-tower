/**
 * A spreadsheet described as plain data: what goes in each cell and how it should look.
 * Report builders produce this; xlsx.ts turns it into an Excel file. Keeping the two apart
 * means the content of a report can be tested without opening Excel.
 */
export type Tone = 'good' | 'bad' | 'warn' | 'muted';

export type Value = string | number | Date | null;

export interface Cell {
  v: Value;
  /** Colour coding: good is green, bad is red, warn is amber, muted is grey. Always paired with words in the cell. */
  tone?: Tone;
  bold?: boolean;
}

export interface Column {
  header: string;
  /** Width in characters. */
  width: number;
  /** Excel number format, e.g. '0.0', '0%', 'dd mmm yyyy'. */
  format?: string;
  /** Wrap long text onto several lines. */
  wrap?: boolean;
  /** Offer these values as a drop-down in every data cell of the column (for forms people fill in). */
  choices?: string[];
}

export interface Sheet {
  /** Tab name: at most 31 characters, none of \ / ? * [ ] : */
  name: string;
  title: string;
  /** Lines under the title: what this is, the period, how to read it. */
  notes: string[];
  columns: Column[];
  rows: (Cell | Value)[][];
}

export interface Workbook {
  sheets: Sheet[];
}

export const cell = (c: Cell | Value): Cell => (c !== null && typeof c === 'object' && !(c instanceof Date) ? c : { v: c });

/** Excel refuses some characters in tab names and anything over 31 characters. */
export const sheetName = (name: string) => name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim() || 'Sheet';

/** Rows of a sheet as objects keyed by column header: handy for tests and for reading a form back. */
export function asObjects(sheet: Sheet): Record<string, Value>[] {
  return sheet.rows.map((row) => Object.fromEntries(sheet.columns.map((c, i) => [c.header, cell(row[i] ?? null).v])));
}
