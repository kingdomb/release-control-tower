import type { Dataset, Id, Release, UatJourney, UatResult } from '../domain/types';
import { slug, uniqueId } from './edit';

/**
 * User acceptance testing (UAT): the user journeys checked before a release goes to
 * Production, who checked each, and how it went. This is a working checklist; the
 * organisation's own system (ServiceNow or similar) stays the official record.
 */
export const UAT_RESULTS: UatResult[] = ['pass', 'fail', 'blocked', 'not-run'];
export const UAT_LABEL: Record<UatResult, string> = { pass: 'Pass', fail: 'Fail', blocked: 'Blocked', 'not-run': 'Not run' };

/**
 * Where a release stands on UAT.
 * - not-needed: not a Normal change to Production, or marked as not needing UAT.
 * - signed-off: someone has accepted the results.
 * - no-journeys: nothing recorded yet.
 * - failed: at least one journey failed.
 * - outstanding: some journeys are blocked or not run.
 * - awaiting-signoff: every journey passed, but nobody has signed off.
 */
export type UatState = 'not-needed' | 'signed-off' | 'no-journeys' | 'failed' | 'outstanding' | 'awaiting-signoff';

export interface UatStatus {
  state: UatState;
  journeys: UatJourney[];
  counts: Record<UatResult, number>;
}

/** UAT is expected for a Normal change to Production that has not already run. */
export function needsUat(ds: Dataset, r: Release): boolean {
  if (r.uatNotNeeded || r.changeClass !== 'normal' || r.status === 'completed' || r.status === 'cancelled') return false;
  return ds.environments.find((e) => e.id === r.environmentId)?.kind === 'prod';
}

export function uatStatus(ds: Dataset, r: Release): UatStatus {
  const journeys = (ds.uatJourneys ?? []).filter((j) => j.releaseId === r.id);
  const counts: Record<UatResult, number> = { pass: 0, fail: 0, blocked: 0, 'not-run': 0 };
  for (const j of journeys) counts[j.result] += 1;
  const state: UatState = r.uatSignedOffBy?.trim()
    ? 'signed-off'
    : !needsUat(ds, r) && journeys.length === 0
      ? 'not-needed'
      : journeys.length === 0
        ? 'no-journeys'
        : counts.fail
          ? 'failed'
          : counts.blocked || counts['not-run']
            ? 'outstanding'
            : 'awaiting-signoff';
  return { state, journeys, counts };
}

/** One line on where a release stands, for lists and agendas. */
export function uatSummary(s: UatStatus, r: Release): string {
  const n = s.journeys.length;
  const of = `${s.counts.pass} of ${n} journey${n === 1 ? '' : 's'} passed`;
  switch (s.state) {
    case 'not-needed':
      return r.uatNotNeeded ? 'Marked as not needing UAT' : 'Not needed';
    case 'signed-off':
      return `Signed off by ${r.uatSignedOffBy}${r.uatSignedOffOn ? ` on ${r.uatSignedOffOn}` : ''}${n ? ` (${of})` : ''}`;
    case 'no-journeys':
      return 'No journeys recorded';
    case 'failed':
      return `${s.counts.fail} failed, ${of}`;
    case 'outstanding':
      return `${s.counts.blocked + s.counts['not-run']} still to run, ${of}`;
    case 'awaiting-signoff':
      return `All ${n} passed, waiting for sign-off`;
  }
}

/** Releases that belong in a UAT round: those expected to have UAT, and any that already have journeys. */
export function uatReleases(ds: Dataset): Release[] {
  const withJourneys = new Set((ds.uatJourneys ?? []).map((j) => j.releaseId));
  return ds.releases.filter((r) => r.status !== 'cancelled' && (needsUat(ds, r) || withJourneys.has(r.id)));
}

export function newJourney(ds: Dataset, releaseId: Id, name: string, taken: Id[] = []): UatJourney {
  const id = uniqueId(`uat-${slug(name)}`, [...(ds.uatJourneys ?? []).map((j) => j.id), ...taken]);
  return { id, releaseId, name: name.trim(), tester: '', result: 'not-run' };
}

// ---------- reading results back in ----------

/** Header spellings recognised when results come back in a spreadsheet, a CSV, or a ServiceNow export. */
const ALIASES: Record<'id' | 'journey' | 'release' | 'result' | 'tester' | 'date' | 'reference' | 'notes', string[]> = {
  id: ['journeyid', 'id', 'testid'],
  journey: ['journey', 'userjourney', 'test', 'testcase', 'testname', 'scenario', 'shortdescription', 'name'],
  release: ['release', 'releasetitle', 'change', 'changerequest', 'parent'],
  result: ['result', 'status', 'state', 'outcome'],
  tester: ['tester', 'testedby', 'assignedto', 'assignee', 'owner'],
  date: ['testedon', 'tested', 'date', 'completed', 'closed', 'updated'],
  reference: ['reference', 'ref', 'number', 'ticket', 'record'],
  notes: ['notes', 'comments', 'comment', 'worknotes', 'description'],
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const RESULT_WORDS: Record<string, UatResult> = {
  pass: 'pass', passed: 'pass', ok: 'pass', success: 'pass', successful: 'pass', closedcomplete: 'pass', complete: 'pass', completed: 'pass', accepted: 'pass', yes: 'pass',
  fail: 'fail', failed: 'fail', rejected: 'fail', closedincomplete: 'fail', defect: 'fail', no: 'fail',
  blocked: 'blocked', onhold: 'blocked', hold: 'blocked', waiting: 'blocked',
  notrun: 'not-run', notstarted: 'not-run', pending: 'not-run', open: 'not-run', new: 'not-run', inprogress: 'not-run', workinprogress: 'not-run', todo: 'not-run', '': 'not-run',
};

/** A date in a results file, as YYYY-MM-DD. Accepts ISO dates and date-times; anything else is left out. */
function dateOnly(raw: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const t = Date.parse(raw);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString().slice(0, 10);
}

export interface UatImport {
  dataset: Dataset;
  /** Journeys whose result or details changed. Rows that match what is already recorded are not counted. */
  updated: number;
  added: number;
  /** Rows that could not be used, each with the reason. */
  errors: string[];
}

/** True for a header row that looks like a table of UAT results. */
export const isUatHeader = (cells: string[]) => {
  const have = new Set(cells.map(norm));
  return ALIASES.result.some((a) => have.has(a)) && (ALIASES.journey.some((a) => have.has(a)) || ALIASES.id.some((a) => have.has(a)));
};

/**
 * Apply rows of results to the dataset. A row is matched to a journey by its Journey ID, or
 * else by release and journey name. A row for a known release that names a journey not yet
 * listed adds that journey, since results often arrive for tests nobody set up in advance.
 * `firstRow` is the spreadsheet row number of the first data row, for messages.
 */
export function applyUatRows(ds: Dataset, rows: Record<string, string>[], firstRow = 2): UatImport {
  const errors: string[] = [];
  let journeys = [...(ds.uatJourneys ?? [])];
  let updated = 0;
  let added = 0;
  const releaseBy = (ref: string) => {
    const key = ref.trim().toLowerCase();
    return key ? ds.releases.find((r) => r.id.toLowerCase() === key || r.title.toLowerCase() === key) : undefined;
  };

  rows.forEach((row, i) => {
    const line = firstRow + i;
    const get = (field: keyof typeof ALIASES) => {
      const header = Object.keys(row).find((h) => ALIASES[field].includes(norm(h)));
      return header ? String(row[header] ?? '').trim() : '';
    };
    const id = get('id');
    const name = get('journey');
    const releaseRef = get('release');
    if (!id && !name && !releaseRef && !get('result')) return; // a blank line

    const result = RESULT_WORDS[norm(get('result'))];
    if (!result) {
      errors.push(`Row ${line}: result "${get('result')}" is not Pass, Fail, Blocked or Not run.`);
      return;
    }

    let target = id ? journeys.find((j) => j.id === id) : undefined;
    const release = releaseBy(releaseRef);
    if (!target && name) {
      const same = journeys.filter((j) => j.name.toLowerCase() === name.toLowerCase() && (!release || j.releaseId === release.id));
      if (same.length === 1) target = same[0];
      else if (same.length > 1) {
        errors.push(`Row ${line}: more than one journey is called "${name}". Add the Journey ID or the release.`);
        return;
      }
    }
    const fields = {
      result,
      ...(get('tester') ? { tester: get('tester') } : {}),
      ...(dateOnly(get('date')) ? { testedOn: dateOnly(get('date')) } : {}),
      ...(get('reference') ? { reference: get('reference') } : {}),
      ...(get('notes') ? { notes: get('notes') } : {}),
    };
    if (target) {
      const t = target;
      const next = { ...t, ...fields };
      // A row that says what is already recorded is not a change (a whole form comes back, mostly untouched).
      if (JSON.stringify(next) !== JSON.stringify(t)) {
        journeys = journeys.map((j) => (j.id === t.id ? next : j));
        updated += 1;
      }
    } else if (release && name) {
      const fresh = newJourney({ ...ds, uatJourneys: journeys }, release.id, name);
      journeys.push({ ...fresh, ...fields });
      added += 1;
    } else {
      errors.push(
        id
          ? `Row ${line}: no journey has the ID "${id}"${releaseRef ? '' : ', and the row names no release to add it to'}.`
          : `Row ${line}: ${name ? `"${name}" is not a listed journey and ` : ''}${releaseRef ? `"${releaseRef}" is not a release in the schedule` : 'the row names no release'}.`,
      );
    }
  });
  return { dataset: { ...ds, uatJourneys: journeys }, updated, added, errors };
}
