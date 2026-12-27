import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { emptyDataset, type Dataset, type Release, type UatJourney } from '../domain/types';
import { evaluate } from '../engine/evaluate';
import { asObjects } from '../export/sheets';
import { buildUatForm, buildUatSummary } from '../export/uatWorkbook';
import { readXlsx, writeXlsx } from '../export/xlsx';
import { applyUatRows, isUatHeader, needsUat, uatReleases, uatStatus, uatSummary } from './uat';

const release = (over: Partial<Release> = {}): Release => ({
  id: 'r1',
  productId: 'p',
  title: 'Orders API 2.4',
  environmentId: 'prod',
  status: 'approved',
  changeClass: 'normal',
  startAt: '2026-10-10T14:00:00.000Z',
  endAt: '2026-10-10T16:00:00.000Z',
  ...over,
});
const journey = (id: string, result: UatJourney['result'], over: Partial<UatJourney> = {}): UatJourney => ({ id, releaseId: 'r1', name: `Journey ${id}`, tester: 'Sam', result, ...over });

const data = (releases: Release[], uatJourneys: UatJourney[] = []): Dataset => ({
  ...emptyDataset(),
  teams: [{ id: 't', name: 'Team' }],
  products: [{ id: 'p', name: 'Product', teamId: 't' }],
  environments: [
    { id: 'stg', name: 'Staging/UAT', kind: 'staging-uat' },
    { id: 'prod', name: 'Production', kind: 'prod' },
  ],
  releases,
  // Complete paperwork, so the only thing left to flag is UAT.
  changeRequests: releases.map((r) => ({ releaseId: r.id, description: 'd', impactRisk: 'Low', implementationPlan: 'i', rollbackPlan: 'r', testPlan: 't' })),
  uatJourneys,
});
const warnings = (ds: Dataset) => evaluate(ds, { timeZone: 'UTC' }).filter((c) => c.rule === 'uat-signoff');

describe('when UAT is expected', () => {
  it('is for a Normal change to Production that has not run yet', () => {
    const ds = data([release()]);
    expect(needsUat(ds, release())).toBe(true);
    expect(needsUat(ds, release({ changeClass: 'standard' }))).toBe(false);
    expect(needsUat(ds, release({ changeClass: 'emergency' }))).toBe(false);
    expect(needsUat(ds, release({ environmentId: 'stg' }))).toBe(false);
    expect(needsUat(ds, release({ status: 'completed' }))).toBe(false);
    expect(needsUat(ds, release({ status: 'cancelled' }))).toBe(false);
    expect(needsUat(ds, release({ uatNotNeeded: true }))).toBe(false);
  });

  it('a round holds releases that need UAT and any others that have journeys', () => {
    const ds = data([release(), release({ id: 'r2', environmentId: 'stg' }), release({ id: 'r3', changeClass: 'standard' })], [journey('a', 'pass', { releaseId: 'r2' })]);
    expect(uatReleases(ds).map((r) => r.id)).toEqual(['r1', 'r2']);
  });
});

describe('where a release stands', () => {
  const state = (js: UatJourney[], over: Partial<Release> = {}) => {
    const r = release(over);
    const s = uatStatus(data([r], js), r);
    return [s.state, uatSummary(s, r)];
  };

  it('moves from nothing recorded, through results, to signed off', () => {
    expect(state([])).toEqual(['no-journeys', 'No journeys recorded']);
    expect(state([journey('a', 'pass'), journey('b', 'not-run'), journey('c', 'blocked')])).toEqual(['outstanding', '2 still to run, 1 of 3 journeys passed']);
    expect(state([journey('a', 'pass'), journey('b', 'fail'), journey('c', 'not-run')])).toEqual(['failed', '1 failed, 1 of 3 journeys passed']);
    expect(state([journey('a', 'pass'), journey('b', 'pass')])).toEqual(['awaiting-signoff', 'All 2 passed, waiting for sign-off']);
    expect(state([journey('a', 'pass')], { uatSignedOffBy: 'Product owner', uatSignedOffOn: '2026-10-09' })).toEqual(['signed-off', 'Signed off by Product owner on 2026-10-09 (1 of 1 journey passed)']);
  });

  it('a sign-off is an acceptance, even with a failure on record', () => {
    expect(state([journey('a', 'fail')], { uatSignedOffBy: 'Product owner' })[0]).toBe('signed-off');
  });

  it('is not needed where UAT does not apply, unless journeys were recorded anyway', () => {
    expect(state([], { changeClass: 'standard' })[0]).toBe('not-needed');
    expect(state([], { uatNotNeeded: true })).toEqual(['not-needed', 'Marked as not needing UAT']);
    expect(state([journey('a', 'not-run')], { changeClass: 'standard' })[0]).toBe('outstanding');
  });
});

describe('the UAT warning', () => {
  it('is raised for each stage short of sign-off, at the lowest severity, and says it does not stop the release', () => {
    const cases: [UatJourney[], string, string][] = [
      [[], 'low', '"Orders API 2.4" has no UAT results recorded. This is a warning; it does not stop the release.'],
      [[journey('a', 'pass'), journey('b', 'not-run')], 'low', '"Orders API 2.4" has 1 of 2 UAT journeys still to run. This is a warning; it does not stop the release.'],
      [[journey('a', 'fail'), journey('b', 'pass')], 'medium', '"Orders API 2.4" has 1 failed UAT journey out of 2. This is a warning; it does not stop the release.'],
      [[journey('a', 'pass')], 'low', '"Orders API 2.4" passed all 1 UAT journey but is not signed off. This is a warning; it does not stop the release.'],
    ];
    for (const [js, severity, message] of cases) {
      const found = warnings(data([release()], js));
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ id: 'uat-signoff:r1', severity, message, releaseIds: ['r1'] });
      expect(found[0]!.suggestions).toEqual([{ kind: 'action', releaseId: 'r1', label: 'Record the UAT results and sign off in the release details, or mark it as not needing UAT' }]);
    }
  });

  it('goes away with a sign-off, with "not needed", and for releases UAT does not apply to', () => {
    expect(warnings(data([release({ uatSignedOffBy: 'Product owner' })], [journey('a', 'pass')]))).toEqual([]);
    expect(warnings(data([release({ uatNotNeeded: true })]))).toEqual([]);
    expect(warnings(data([release({ changeClass: 'standard' }), release({ id: 'r2', environmentId: 'stg' }), release({ id: 'r3', status: 'completed' })]))).toEqual([]);
  });

  it('never affects where a release can be moved to', () => {
    // A move suggestion for some other conflict must not be blocked by missing UAT.
    const ds = data([release(), release({ id: 'r2', title: 'Clash', changeClass: 'standard' })]);
    const overlap = evaluate(ds, { timeZone: 'UTC' }).find((c) => c.rule === 'time-overlap')!;
    expect(overlap.suggestions.some((s) => s.kind === 'reschedule')).toBe(true);
  });
});

describe('reading results back in', () => {
  const ds = () => data([release(), release({ id: 'r2', title: 'Billing 3.1' })], [journey('a', 'not-run', { name: 'Place an order', tester: '' }), journey('b', 'not-run', { name: 'Take a payment' })]);

  it('recognises a results table by its headings, however they are spelled', () => {
    expect(isUatHeader(['Journey ID', 'Release', 'Journey', 'Result'])).toBe(true);
    expect(isUatHeader(['Number', 'Short description', 'State', 'Assigned to'])).toBe(true);
    expect(isUatHeader(['User acceptance testing: results form'])).toBe(false);
    expect(isUatHeader(['Journey', 'Tester'])).toBe(false);
  });

  it('updates a journey matched by its ID, keeping what the row leaves blank', () => {
    const res = applyUatRows(ds(), [{ 'Journey ID': 'b', Result: 'Pass', 'Tested on': '2026-10-08', Reference: 'UAT-17', Notes: 'Fine', Tester: '' }]);
    expect(res).toMatchObject({ updated: 1, added: 0, errors: [] });
    expect(res.dataset.uatJourneys.find((j) => j.id === 'b')).toEqual({ id: 'b', releaseId: 'r1', name: 'Take a payment', tester: 'Sam', result: 'pass', testedOn: '2026-10-08', reference: 'UAT-17', notes: 'Fine' });
  });

  it('matches by journey name when there is no ID, and understands the words other systems use', () => {
    const res = applyUatRows(ds(), [
      { 'Short description': 'place an order', State: 'Closed Complete', 'Assigned to': 'Alex', Number: 'TASK0012' },
      { 'Short description': 'Take a payment', State: 'Work in progress' },
    ]);
    // The second row says "not run", which is what is already recorded, so only one journey changed.
    expect(res).toMatchObject({ updated: 1, errors: [] });
    expect(res.dataset.uatJourneys.find((j) => j.id === 'a')).toMatchObject({ result: 'pass', tester: 'Alex', reference: 'TASK0012' });
    expect(res.dataset.uatJourneys.find((j) => j.id === 'b')!.result).toBe('not-run');
  });

  it('adds a journey nobody listed, when the row names a release in the schedule', () => {
    const res = applyUatRows(ds(), [{ Release: 'Billing 3.1', Journey: 'Download an invoice', Result: 'Fail', Tester: 'Jo' }]);
    expect(res).toMatchObject({ updated: 0, added: 1, errors: [] });
    expect(res.dataset.uatJourneys.at(-1)).toMatchObject({ id: 'uat-download-an-invoice', releaseId: 'r2', name: 'Download an invoice', result: 'fail', tester: 'Jo' });
  });

  it('reports every row it cannot use, with the row number and the reason, and still applies the rest', () => {
    const res = applyUatRows(ds(), [
      { 'Journey ID': 'a', Result: 'Passed' },
      { 'Journey ID': 'a', Result: 'Maybe' },
      { 'Journey ID': 'zzz', Result: 'Pass' },
      { Journey: 'Unknown journey', Result: 'Pass' },
      { Release: 'No such release', Journey: 'Anything', Result: 'Pass' },
      { Journey: '', Result: '' },
    ]);
    expect(res.updated).toBe(1);
    expect(res.errors).toEqual([
      'Row 3: result "Maybe" is not Pass, Fail, Blocked or Not run.',
      'Row 4: no journey has the ID "zzz", and the row names no release to add it to.',
      'Row 5: "Unknown journey" is not a listed journey and the row names no release.',
      'Row 6: "Anything" is not a listed journey and "No such release" is not a release in the schedule.',
    ]);
  });

  it('asks for more when two journeys share a name and the row does not say which release', () => {
    const base = ds();
    base.uatJourneys.push(journey('c', 'not-run', { releaseId: 'r2', name: 'Place an order' }));
    expect(applyUatRows(base, [{ Journey: 'Place an order', Result: 'Pass' }]).errors).toEqual(['Row 2: more than one journey is called "Place an order". Add the Journey ID or the release.']);
    expect(applyUatRows(base, [{ Journey: 'Place an order', Release: 'Billing 3.1', Result: 'Pass' }]).dataset.uatJourneys.find((j) => j.id === 'c')!.result).toBe('pass');
  });
});

describe('UAT spreadsheets', () => {
  const ds = data(
    [release(), release({ id: 'r2', title: 'Billing 3.1', startAt: '2026-10-09T14:00:00.000Z', endAt: '2026-10-09T15:00:00.000Z', uatSignedOffBy: 'Product owner', uatSignedOffOn: '2026-10-08' })],
    [journey('a', 'fail', { name: 'Place an order', notes: 'Card declined' }), journey('b', 'not-run', { name: 'Take a payment', tester: '' }), journey('c', 'pass', { releaseId: 'r2', name: 'Download an invoice' })],
  );

  it('the form lists every journey, earliest release first, with a drop-down for the result', () => {
    const form = buildUatForm(ds, ds.releases, 'UTC').sheets[0]!;
    expect(asObjects(form).map((r) => [r['Journey ID'], r.Release, r.Journey, r.Result])).toEqual([
      ['c', 'Billing 3.1', 'Download an invoice', 'Pass'],
      ['a', 'Orders API 2.4', 'Place an order', 'Fail'],
      ['b', 'Orders API 2.4', 'Take a payment', 'Not run'],
    ]);
    expect(form.columns.find((c) => c.header === 'Result')!.choices).toEqual(['Pass', 'Fail', 'Blocked', 'Not run']);
  });

  it('a form filled in by a tester and sent back updates the results', async () => {
    const file = await writeXlsx(buildUatForm(ds, ds.releases, 'UTC'));
    // The tester opens it, fills in two rows, and saves.
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file);
    const ws = wb.worksheets[0]!;
    ws.eachRow((row) => {
      if (row.getCell(1).value === 'b') {
        row.getCell(5).value = 'Alex';
        row.getCell(6).value = 'Pass';
        row.getCell(7).value = '2026-10-09';
        row.getCell(8).value = 'TASK0042';
      }
      if (row.getCell(1).value === 'a') row.getCell(6).value = 'Pass';
    });
    // Excel also records the drop-down on the result cells.
    expect(ws.getRow(8).getCell(6).dataValidation).toMatchObject({ type: 'list', formulae: ['"Pass,Fail,Blocked,Not run"'] });
    const rows = await readXlsx((await wb.xlsx.writeBuffer()) as ArrayBuffer, isUatHeader);
    expect(rows).toHaveLength(3);

    const res = applyUatRows(ds, rows);
    // Three rows came back; the third was left as it was.
    expect(res).toMatchObject({ updated: 2, added: 0, errors: [] });
    expect(res.dataset.uatJourneys.find((j) => j.id === 'b')).toMatchObject({ result: 'pass', tester: 'Alex', testedOn: '2026-10-09', reference: 'TASK0042' });
    expect(res.dataset.uatJourneys.find((j) => j.id === 'a')).toMatchObject({ result: 'pass', notes: 'Card declined' });
    expect(uatStatus(res.dataset, ds.releases[0]!).state).toBe('awaiting-signoff');
  });

  it('the summary has a row per release, every journey, and who is still owed a result', () => {
    const book = buildUatSummary(ds, ds.releases, 'UTC', Date.parse('2026-10-07T12:00:00Z'), 'Every release with UAT', false);
    expect(book.sheets.map((s) => s.name)).toEqual(['Summary', 'Journeys', 'To chase']);
    expect(asObjects(book.sheets[0]!).map((r) => [r.Release, r['UAT status'], r.Journeys, r.Passed, r.Failed, r['Not run'], r['Signed off by']])).toEqual([
      ['Billing 3.1', 'Signed off', 1, 1, 0, 0, 'Product owner'],
      ['Orders API 2.4', 'Failed', 2, 0, 1, 1, ''],
    ]);
    expect(book.sheets[1]!.notes[1]).toBe('1 of 3 journeys passed across 2 releases; 1 signed off.');
    expect(asObjects(book.sheets[2]!).map((r) => [r.Tester, r.Journey, r.Result])).toEqual([
      ['(nobody assigned)', 'Take a payment', 'Not run'],
      ['Sam', 'Place an order', 'Fail'],
    ]);
    for (const s of book.sheets) for (const row of s.rows) expect(row).toHaveLength(s.columns.length);
  });
});
