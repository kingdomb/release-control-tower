import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { generateSeed } from '../data/seed/generate';
import { COLLECTIVE, doraReport } from '../dora/report';
import { buildDoraWorkbook, doraFileName } from './doraWorkbook';
import { asObjects, cell, sheetName } from './sheets';
import { readXlsx, writeXlsx } from './xlsx';

const NOW = Date.parse('2026-10-07T12:00:00Z');
const ds = generateSeed({ anchor: new Date(NOW) });
const book = buildDoraWorkbook(ds, 'UTC', NOW, COLLECTIVE, true);
const sheet = (name: string) => book.sheets.find((s) => s.name === name)!;

describe('DORA workbook', () => {
  it('has a summary, both comparisons, the weeks and the deployments', () => {
    expect(book.sheets.map((s) => s.name)).toEqual(['Summary', 'By team', 'By product', 'Week by week', 'Deployments']);
    for (const s of book.sheets) for (const row of s.rows) expect(row).toHaveLength(s.columns.length);
  });

  it('summary carries the same figures as the page, as numbers, with a worded and coloured verdict', () => {
    const report = doraReport(ds, 'UTC', NOW);
    const rows = asObjects(sheet('Summary'));
    expect(rows.map((r) => r.Metric)).toEqual(['Deployment Frequency', 'Lead Time for Changes', 'Mean Time to Recovery (MTTR)', 'Change Failure Rate']);
    expect(rows[0]!.Tracked).toBeCloseTo(report.tracked!.summary.frequency);
    expect(rows[1]!.Baseline).toBeCloseTo(report.baseline!.summary.leadTime! / 24);
    expect(rows[3]!.Tracked).toBeCloseTo(report.tracked!.summary.failureRate!);
    expect(rows.every((r) => typeof r.Baseline === 'number' && typeof r.Tracked === 'number' && typeof r.Change === 'number')).toBe(true);
    for (const row of sheet('Summary').rows) expect(cell(row[5]!)).toMatchObject({ v: 'Better', tone: 'good' });
    expect(sheet('Summary').notes.join(' ')).toContain('DEMO DATA');
  });

  it('compares every team and every product', () => {
    expect(sheet('By team').rows).toHaveLength(15);
    expect(sheet('By product').rows).toHaveLength(22);
    const total = asObjects(sheet('By team')).reduce((n, r) => n + (r.Deployments as number), 0);
    expect(total).toBe(doraReport(ds, 'UTC', NOW).tracked!.summary.deployments);
  });

  it('lists 24 weeks with baseline weeks marked, and every deployment with its outcome', () => {
    const weeks = sheet('Week by week');
    expect(weeks.rows).toHaveLength(24);
    expect(weeks.rows.filter((r) => cell(r[0]!).tone === 'muted')).toHaveLength(12);
    expect(cell(weeks.rows[0]![0]!).v).toBeInstanceOf(Date);
    const deps = asObjects(sheet('Deployments'));
    expect(deps).toHaveLength(doraReport(ds, 'UTC', NOW).deployments.length);
    expect(new Set(deps.map((d) => d.Outcome))).toEqual(new Set(['Succeeded', 'Failed']));
    expect(deps.every((d) => d.Product && d.Team)).toBe(true);
  });

  it('narrows the summary, weeks and deployments to one team but still compares all', () => {
    const one = buildDoraWorkbook(ds, 'UTC', NOW, { teamId: 'team-checkout', productId: null }, false);
    expect(one.sheets[0]!.title).toBe('DORA metrics: Checkout');
    expect(new Set(asObjects(one.sheets[4]!).map((d) => d.Team))).toEqual(new Set(['Checkout']));
    expect(one.sheets[1]!.rows).toHaveLength(15);
    expect(one.sheets[0]!.notes.join(' ')).not.toContain('DEMO');
  });

  it('names files and tabs safely', () => {
    expect(doraFileName('Checkout and Cart', NOW, 'xlsx')).toBe('dora-metrics-checkout-and-cart-2026-10-07.xlsx');
    expect(sheetName('A/B: [very] long tab name that goes on and on')).toBe('A B   very  long tab name that');
  });
});

describe('Excel file', () => {
  it('is written with styles Excel understands and reads back with the same values', async () => {
    const data = await writeXlsx(book);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(data);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Summary', 'By team', 'By product', 'Week by week', 'Deployments']);

    const ws = wb.getWorksheet('Summary')!;
    const header = sheet('Summary').notes.length + 3;
    expect(ws.getCell(1, 1).value).toBe('DORA metrics: Everything together');
    expect(ws.getCell(1, 1).font?.bold).toBe(true);
    expect(ws.getRow(header).getCell(1).value).toBe('Metric');
    expect(ws.getRow(header).getCell(1).fill).toMatchObject({ pattern: 'solid', fgColor: { argb: 'FF18222F' } });
    // First data row: frequency, a number with a number format, and a green "Better".
    const first = ws.getRow(header + 1);
    expect(typeof first.getCell(4).value).toBe('number');
    expect(first.getCell(4).numFmt).toBe('0.00');
    expect(first.getCell(5).numFmt).toBe('+0%;-0%;0%');
    expect(first.getCell(6).value).toBe('Better');
    expect(first.getCell(6).fill).toMatchObject({ fgColor: { argb: 'FFE4F2EA' } });
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: header });
    expect(ws.autoFilter).toBeTruthy();

    const weeks = wb.getWorksheet('Week by week')!;
    const wh = sheet('Week by week').notes.length + 3;
    expect(weeks.getRow(wh + 1).getCell(1).value).toBeInstanceOf(Date);
    expect(weeks.getRow(wh + 1).getCell(1).fill).toMatchObject({ fgColor: { argb: 'FFF6F8FB' } });

    const rows = await readXlsx(data, (cells) => cells.includes('Metric') && cells.includes('Verdict'));
    expect(rows.map((r) => r.Metric)).toEqual(['Deployment Frequency', 'Lead Time for Changes', 'Mean Time to Recovery (MTTR)', 'Change Failure Rate']);
    expect(rows[0]!.Verdict).toBe('Better');
  });
});
