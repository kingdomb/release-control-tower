import { describe, expect, it } from 'vitest';
import { emptyDataset } from '../../domain/types';
import { evaluate } from '../../engine/evaluate';
import { generateSeed } from '../seed/generate';
import { autoMap, CSV_TEMPLATE, FIELDS, missingRequired } from './fields';
import { jsonTemplate, parseCsv, parseFile, parseJson } from './parse';
import { importRows, parseWhen } from './rows';

const NY = 'America/New_York';

function runCsv(csv: string, opts: { mode?: 'add' | 'replace'; base?: ReturnType<typeof emptyDataset>; timeZone?: string } = {}) {
  const parsed = parseCsv(csv);
  if (parsed.kind !== 'rows') throw new Error(parsed.kind);
  return importRows(parsed.rows, autoMap(parsed.headers), opts.base ?? emptyDataset(), { timeZone: opts.timeZone ?? NY, mode: opts.mode ?? 'replace' });
}

const HEAD = 'title,team,product,environment,start,end,change_class,rollback_plan,test_plan';

describe('import: template', () => {
  it('the downloadable CSV template auto-maps every field and imports cleanly', () => {
    const parsed = parseCsv(CSV_TEMPLATE);
    expect(parsed.kind).toBe('rows');
    if (parsed.kind !== 'rows') return;
    const mapping = autoMap(parsed.headers);
    expect(Object.values(mapping).every(Boolean)).toBe(true);
    expect(Object.keys(mapping)).toHaveLength(FIELDS.length);
    const res = importRows(parsed.rows, mapping, emptyDataset(), { timeZone: NY, mode: 'replace' });
    expect(res.errors).toEqual([]);
    expect(res.imported).toBe(3);
    expect(res.dataset.teams.map((t) => t.name).sort()).toEqual(['Order Management', 'Web']);
    expect(res.dataset.environments.map((e) => e.kind).sort()).toEqual(['prod', 'staging-uat']);
    expect(res.dataset.dependencies).toEqual([{ releaseId: 'REL-102', dependsOnReleaseId: 'REL-101' }]);
    expect(res.dataset.milestones).toEqual([{ id: 'ms-refunds-go-live', name: 'Refunds go-live', dueAt: '2026-03-14T18:00:00.000Z' }]);
    expect(res.dataset.releases.find((r) => r.id === 'REL-102')!.milestoneId).toBe('ms-refunds-go-live');
    expect(res.dataset.releases.find((r) => r.id === 'REL-101')).not.toHaveProperty('milestoneId');
  });

  it('interprets local times in the chosen zone, keeps explicit offsets, and makes all-day ends exclusive', () => {
    const { dataset } = runCsv(CSV_TEMPLATE);
    const r = (id: string) => dataset.releases.find((x) => x.id === id)!;
    expect(r('REL-101').startAt).toBe('2026-03-10T13:00:00.000Z'); // 09:00 New York (EDT) = 13:00Z
    expect(r('REL-102').startAt).toBe('2026-03-14T14:00:00.000Z');
    expect(r('REL-103')).toMatchObject({ allDay: true, startAt: '2026-03-16', endAt: '2026-03-17' });
  });

  it('the JSON template is a valid dataset with windows', () => {
    const t = jsonTemplate();
    const parsed = parseJson(JSON.stringify(t));
    expect(parsed).toMatchObject({ kind: 'dataset', errors: [] });
    expect(t.windows.map((w) => w.kind).sort()).toEqual(['blackout', 'freeze', 'maintenance']);
    expect(() => evaluate(t, { timeZone: NY })).not.toThrow();
  });
});

describe('import: bad rows are rejected with clear messages', () => {
  const csv = [
    HEAD,
    'Good one,Web,Storefront,prod,2026-03-10 09:00,2026-03-10 10:00,standard,,',
    ',Web,Storefront,prod,2026-03-10 09:00,2026-03-10 10:00,standard,,',
    'Bad env,Web,Storefront,moon,2026-03-10 09:00,2026-03-10 10:00,standard,,',
    'Bad date,Web,Storefront,dev,10/03/2026,2026-03-10 10:00,standard,,',
    'Backwards,Web,Storefront,dev,2026-03-10 12:00,2026-03-10 10:00,standard,,',
    'Bad class,Web,Storefront,dev,2026-03-10 09:00,2026-03-10 10:00,urgent,,',
    'Impossible day,Web,Storefront,dev,2026-02-30,2026-03-01,standard,,',
  ].join('\n');
  const res = runCsv(csv);

  it('imports the valid row and rejects each bad row', () => {
    expect(res.imported).toBe(1);
    expect(res.dataset.releases.map((r) => r.title)).toEqual(['Good one']);
  });

  it('names the line and the exact problem', () => {
    expect(res.errors.map((e) => e.message)).toEqual([
      'Row 3: title is empty.',
      'Row 4: environment "moon" is not dev, staging/UAT, or prod.',
      'Row 5: start "10/03/2026" is not a date (use 2026-03-10T14:00Z, 2026-03-10 09:00, or 2026-03-10).',
      'Row 6: end "2026-03-10 10:00" is not after start "2026-03-10 12:00".',
      'Row 7: change class "urgent" is not standard, normal, or emergency.',
      'Row 8: start "2026-02-30" is not a date (use 2026-03-10T14:00Z, 2026-03-10 09:00, or 2026-03-10).',
    ]);
  });

  it('rejects unknown dependencies and duplicate IDs', () => {
    const r = runCsv(
      [
        'id,' + HEAD,
        'A,One,Web,Storefront,dev,2026-03-10 09:00,2026-03-10 10:00,standard,,',
        'A,Two,Web,Storefront,dev,2026-03-11 09:00,2026-03-11 10:00,standard,,',
      ].join('\n') + '\n',
    );
    expect(r.errors.map((e) => e.message)).toEqual(['Row 3: ID "A" appears on more than one row.']);
    const parsed = parseCsv('title,team,product,environment,start,end,depends_on\nX,Web,S,dev,2026-03-10 09:00,2026-03-10 10:00,Ghost\n');
    if (parsed.kind !== 'rows') throw new Error();
    const d = importRows(parsed.rows, autoMap(parsed.headers), emptyDataset(), { timeZone: NY, mode: 'replace' });
    expect(d.errors[0]!.message).toBe('Row 2: depends on "Ghost", which is not in the file or the current data.');
  });

  it('reports every problem on a row at once', () => {
    const r = runCsv(`${HEAD}\n,,,,,,,,\nx,,p,dev,2026-03-10 09:00,2026-03-10 10:00,,,\n`);
    // A fully blank row is skipped but still counted, so row numbers match the spreadsheet.
    expect(r.errors.map((e) => e.message)).toEqual(['Row 3: team is empty.']);
    const multi = runCsv(`${HEAD}\n,,,moon,soon,later,odd,,\n`);
    expect(multi.errors.map((e) => e.message)).toEqual([
      'Row 2: title is empty; team is empty; product is empty; environment "moon" is not dev, staging/UAT, or prod; start "soon" is not a date (use 2026-03-10T14:00Z, 2026-03-10 09:00, or 2026-03-10); end "later" is not a date (use 2026-03-10T14:00Z, 2026-03-10 09:00, or 2026-03-10); change class "odd" is not standard, normal, or emergency.',
    ]);
  });
});

describe('import: mapping and modes', () => {
  it('auto-maps common header spellings and lists unmapped required fields', () => {
    const m = autoMap(['Release Name', 'Squad', 'Service', 'Env', 'Start Time', 'End Time', 'Backout Plan']);
    expect(m).toMatchObject({ title: 'Release Name', team: 'Squad', product: 'Service', environment: 'Env', start: 'Start Time', end: 'End Time', rollbackPlan: 'Backout Plan' });
    expect(missingRequired(m)).toEqual([]);
    expect(missingRequired(autoMap(['title']))).toEqual(['Team', 'Product', 'Environment', 'Start', 'End']);
  });

  it('honours a manual mapping for unrecognised headers', () => {
    const parsed = parseCsv('Thing,Group,Svc,Where,From,Until\nA,Web,S,production,2026-03-10T14:00Z,2026-03-10T15:00Z\n');
    if (parsed.kind !== 'rows') throw new Error();
    const mapping = { ...autoMap(parsed.headers), title: 'Thing', team: 'Group', product: 'Svc', environment: 'Where', end: 'Until' };
    const res = importRows(parsed.rows, mapping, emptyDataset(), { timeZone: NY, mode: 'replace' });
    expect(res.errors).toEqual([]);
    expect(res.dataset.releases[0]).toMatchObject({ title: 'A', startAt: '2026-03-10T14:00:00.000Z' });
  });

  it('adds to existing data, reusing teams and environments by name, and updates rows by ID', () => {
    const base = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    const res = runCsv(
      `id,${HEAD}\nrel-p8-data-stg,Data Lake Pipelines schema v9 → Staging/UAT,Data Platform,Data Lake Pipelines,staging,2026-12-01 09:00,2026-12-01 10:00,normal,Restore snapshot,Row counts\nNEW-1,Brand new,Data Platform,Data Lake Pipelines,dev,2026-12-02 09:00,2026-12-02 10:00,standard,,\n`,
      { mode: 'add', base },
    );
    expect(res.errors).toEqual([]);
    expect(res.dataset.releases).toHaveLength(base.releases.length + 1);
    expect(res.dataset.teams).toHaveLength(15);
    expect(res.dataset.environments).toHaveLength(3);
    expect(res.dataset.changeRequests.find((c) => c.releaseId === 'rel-p8-data-stg')!.rollbackPlan).toBe('Restore snapshot');
    expect(base.releases.find((r) => r.id === 'rel-p8-data-stg')!.startAt).not.toBe('2026-12-01T14:00:00.000Z'); // input untouched
  });

  it('replace mode starts from empty', () => {
    const base = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    const res = runCsv(CSV_TEMPLATE, { mode: 'replace', base });
    expect(res.dataset.releases).toHaveLength(3);
    expect(res.dataset.windows).toEqual([]);
  });
});

describe('import: files and JSON', () => {
  it('rejects unsupported files and malformed JSON with a reason', () => {
    expect(parseFile('plan.xlsx', '')).toEqual({ kind: 'error', message: '"plan.xlsx" is not a .csv or .json file.' });
    expect(parseFile('x.json', '{oops')).toMatchObject({ kind: 'error', message: expect.stringContaining('not valid JSON') });
    expect(parseFile('x.json', '42')).toMatchObject({ kind: 'error' });
    expect(parseFile('x.csv', '')).toMatchObject({ kind: 'error', message: expect.stringContaining('header row') });
  });

  it('treats a JSON array of objects as rows for the mapping step', () => {
    const parsed = parseFile('x.json', JSON.stringify([{ title: 'A', team: 'T', product: 'P', environment: 'dev', start: '2026-03-10T14:00Z', end: '2026-03-10T15:00Z', config_items: ['DB', 'App'] }]));
    expect(parsed).toMatchObject({ kind: 'rows', rows: [{ config_items: 'DB; App' }] });
  });

  it('validates a full dataset JSON and drops bad releases with reasons', () => {
    const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    const broken = {
      ...ds,
      releases: [...ds.releases, { ...ds.releases[0]!, id: 'x1', productId: 'nope' }, { ...ds.releases[0]!, id: 'x2', endAt: ds.releases[0]!.startAt }],
    };
    const parsed = parseJson(JSON.stringify(broken));
    expect(parsed.kind).toBe('dataset');
    if (parsed.kind !== 'dataset') return;
    expect(parsed.dataset.releases).toHaveLength(ds.releases.length);
    expect(parsed.errors).toEqual([
      'releases[80] ("x1") refers to unknown product "nope".',
      'releases[81] ("x2") has an invalid or empty time range.',
    ]);
  });

  it('round-trips the seed through JSON with identical conflicts', () => {
    const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    const parsed = parseJson(JSON.stringify(ds));
    if (parsed.kind !== 'dataset') throw new Error();
    expect(parsed.errors).toEqual([]);
    const ids = (d: typeof ds) => evaluate(d, { timeZone: 'UTC', withSuggestions: false }).map((c) => c.id);
    expect(ids(parsed.dataset)).toEqual(ids(ds));
  });
});

describe('parseWhen', () => {
  it('accepts the documented formats only', () => {
    expect(parseWhen('2026-03-10T14:00:00Z', 'UTC')).toEqual({ kind: 'instant', ms: Date.parse('2026-03-10T14:00:00Z') });
    expect(parseWhen('2026-03-10T09:00-05:00', 'UTC')).toEqual({ kind: 'instant', ms: Date.parse('2026-03-10T14:00:00Z') });
    expect(parseWhen('2026-03-10 09:00', 'Asia/Kolkata')).toEqual({ kind: 'instant', ms: Date.parse('2026-03-10T03:30:00Z') });
    expect(parseWhen('2026-03-10', 'UTC')).toEqual({ kind: 'date', date: '2026-03-10' });
    expect(parseWhen('2026-03-10T09:00', 'America/New_York')).toEqual({ kind: 'instant', ms: Date.parse('2026-03-10T13:00:00Z') });
    for (const bad of ['10/03/2026', 'tomorrow', '2026-13-01', '2026-03-10 25:00', '2026-03-10T14:00+5']) {
      expect(parseWhen(bad, 'UTC').kind, bad).toBe('invalid');
    }
  });
});

describe('import: milestones', () => {
  const head = 'id,title,team,product,environment,start,end,milestone,milestone_due';
  const row = (id: string, milestone = '', due = '') => `${id},Thing ${id},Team,Svc,dev,2026-03-10T14:00Z,2026-03-10T15:00Z,${milestone},${due}`;

  it('shares one milestone between rows; a plain due date means the end of that day', () => {
    const res = runCsv([head, row('A', 'Launch', '2026-03-12'), row('B', 'launch'), row('C')].join('\n'));
    expect(res.errors).toEqual([]);
    // End of 12 March in New York (EDT, UTC-4).
    expect(res.dataset.milestones).toEqual([{ id: 'ms-launch', name: 'Launch', dueAt: '2026-03-13T04:00:00.000Z' }]);
    expect(res.dataset.releases.map((r) => r.milestoneId)).toEqual(['ms-launch', 'ms-launch', undefined]);
  });

  it('rejects a row whose new milestone has no due date anywhere, or a due date with no milestone', () => {
    const res = runCsv([head, row('A', 'Launch'), row('B', '', '2026-03-12'), row('C', 'Other', 'soon')].join('\n'));
    expect(res.imported).toBe(0);
    expect(res.errors.map((e) => e.message)).toEqual([
      'Row 2: milestone "Launch" is new and has no due date; fill "milestone due" on at least one of its rows.',
      'Row 3: milestone due is set but milestone is empty.',
      'Row 4: milestone due "soon" is not a date (use 2026-03-10T14:00Z, 2026-03-10 09:00, or 2026-03-10).',
    ]);
  });

  it('an update keeps everything the file does not give', () => {
    const first = runCsv('id,title,team,product,environment,start,end,change_class,status,config_items,milestone,milestone_due,description,rollback_plan,test_plan\nR1,Orders 2.4,Orders,Orders API,prod,2026-03-10 09:00,2026-03-10 11:00,normal,approved,Orders DB,Go-live,2026-03-12,Refunds,Redeploy,Smoke').dataset;
    const recorded = {
      strategy: 'canary' as const, featureFlag: true, featureFlagName: 'refunds', ephemeral: true, gates: { sec: { status: 'passed' as const, reference: 'SEC-1' } },
      uatSignedOffBy: 'Sam', uatSignedOffOn: '2026-03-09', workStartedAt: '2026-03-01T09:00:00.000Z', failed: true, restoredAt: '2026-03-10T17:00:00.000Z', reviewedOn: '2026-03-11', reviewLessons: 'L', reviewActions: 'A',
    };
    const base = { ...first, releases: first.releases.map((r) => ({ ...r, ...recorded })), uatJourneys: [{ id: 'u1', releaseId: 'R1', name: 'Refund an order', tester: 'Sam', result: 'pass' as const }] };

    // Only the required columns, with a new time.
    const moved = runCsv('id,title,team,product,environment,start,end\nR1,Orders 2.4,Orders,Orders API,prod,2026-03-11 09:00,2026-03-11 11:00', { mode: 'add', base }).dataset;
    expect(moved.releases).toHaveLength(1);
    expect(moved.releases[0]).toEqual({ ...base.releases[0], startAt: '2026-03-11T13:00:00.000Z', endAt: '2026-03-11T15:00:00.000Z' });
    expect(moved.changeRequests).toEqual(base.changeRequests);
    expect(moved.uatJourneys).toEqual(base.uatJourneys);

    // Blank cells change nothing; filled cells do.
    const part = runCsv('id,title,team,product,environment,start,end,change_class,status,config_items,milestone,rollback_plan,test_plan\nR1,Orders 2.4,Orders,Orders API,prod,2026-03-10 09:00,2026-03-10 11:00,,completed,,,,Contract tests', { mode: 'add', base }).dataset;
    expect(part.releases[0]).toEqual({ ...base.releases[0], status: 'completed' });
    expect(part.changeRequests[0]).toMatchObject({ description: 'Refunds', rollbackPlan: 'Redeploy', testPlan: 'Contract tests' });
  });

  it('an update can turn a whole-day release into a timed one, and back', () => {
    const day = runCsv('id,title,team,product,environment,start,end\nR1,T,A,B,prod,2026-03-10,2026-03-10').dataset;
    expect(day.releases[0]!.allDay).toBe(true);
    const timed = runCsv('id,title,team,product,environment,start,end\nR1,T,A,B,prod,2026-03-10 09:00,2026-03-10 10:00', { mode: 'add', base: day }).dataset;
    expect(timed.releases[0]).not.toHaveProperty('allDay');
    expect(runCsv('id,title,team,product,environment,start,end\nR1,T,A,B,prod,2026-03-10,2026-03-10', { mode: 'add', base: timed }).dataset.releases[0]!.allDay).toBe(true);
  });

  it('reuses an existing milestone, and an update without the column keeps the link', () => {
    const first = runCsv([head, row('A', 'Launch', '2026-03-12T18:00Z')].join('\n')).dataset;
    const again = runCsv([head, row('B', 'Launch')].join('\n'), { mode: 'add', base: first });
    expect(again.errors).toEqual([]);
    expect(again.dataset.milestones).toHaveLength(1);
    const plain = 'id,title,team,product,environment,start,end\nA,Thing A2,Team,Svc,dev,2026-03-10T14:00Z,2026-03-10T15:00Z';
    const noColumn = runCsv(plain, { mode: 'add', base: again.dataset });
    expect(noColumn.dataset.releases.find((r) => r.id === 'A')).toMatchObject({ title: 'Thing A2', milestoneId: 'ms-launch' });
  });

  it('a dataset file drops invalid milestones and links to unknown ones, with a reason', () => {
    const ds = runCsv([head, row('A', 'Launch', '2026-03-12T18:00Z')].join('\n')).dataset;
    ds.releases[0]!.milestoneId = 'nope';
    ds.milestones.push({ id: 'bad', name: 'Bad', dueAt: 'whenever' });
    const parsed = parseJson(JSON.stringify(ds));
    expect(parsed.kind).toBe('dataset');
    if (parsed.kind !== 'dataset') return;
    expect(parsed.dataset.milestones.map((m) => m.id)).toEqual(['ms-launch']);
    expect(parsed.dataset.releases[0]).not.toHaveProperty('milestoneId');
    expect(parsed.errors).toHaveLength(2);
  });
});
