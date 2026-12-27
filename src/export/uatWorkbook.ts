import { UAT_LABEL, uatStatus, type UatState } from '../data/uat';
import { formatRange, toInterval } from '../domain/time';
import type { Dataset, Release } from '../domain/types';
import type { Cell, Sheet, Tone, Workbook } from './sheets';

/**
 * UAT as spreadsheets: a form to send to testers and read back in, and a summary of a round
 * to attach wherever the official record is kept.
 */
export const FORM_HEADERS = ['Journey ID', 'Release', 'Scheduled', 'Journey', 'Tester', 'Result', 'Tested on', 'Reference', 'Notes'] as const;
const RESULT_CHOICES = ['Pass', 'Fail', 'Blocked', 'Not run'];

const RESULT_TONE: Record<string, Tone | undefined> = { pass: 'good', fail: 'bad', blocked: 'warn', 'not-run': 'muted' };
const STATE: Record<UatState, { word: string; tone?: Tone }> = {
  'signed-off': { word: 'Signed off', tone: 'good' },
  'awaiting-signoff': { word: 'Passed, not signed off', tone: 'warn' },
  outstanding: { word: 'Still to run', tone: 'warn' },
  failed: { word: 'Failed', tone: 'bad' },
  'no-journeys': { word: 'Nothing recorded', tone: 'bad' },
  'not-needed': { word: 'Not needed', tone: 'muted' },
};
export const UAT_STATE_LABEL = Object.fromEntries(Object.entries(STATE).map(([k, v]) => [k, v.word])) as Record<UatState, string>;

const when = (r: Release, tz: string) => formatRange(toInterval(r, tz), tz);
const byStart = (tz: string) => (a: Release, b: Release) => toInterval(a, tz).start - toInterval(b, tz).start;

/** A form listing every journey of the given releases, for testers to fill in and send back. */
export function buildUatForm(ds: Dataset, releases: Release[], timeZone: string): Workbook {
  const sorted = [...releases].sort(byStart(timeZone));
  return {
    sheets: [
      {
        name: 'UAT results',
        title: 'User acceptance testing: results form',
        notes: [
          'Fill in Tester, Result, Tested on, Reference and Notes for each journey you tested, then send this file back.',
          'Result must be one of: Pass, Fail, Blocked, Not run. Tested on is a date, written like 2026-03-10.',
          'Reference is where the evidence is, for example the ServiceNow record number. Please leave Journey ID as it is.',
          'To report a journey that is not listed, add a row with the Release and Journey filled in and Journey ID left blank.',
        ],
        columns: [
          { header: 'Journey ID', width: 26 },
          { header: 'Release', width: 40, wrap: true },
          { header: 'Scheduled', width: 26 },
          { header: 'Journey', width: 36, wrap: true },
          { header: 'Tester', width: 22 },
          { header: 'Result', width: 12, choices: RESULT_CHOICES },
          { header: 'Tested on', width: 14 },
          { header: 'Reference', width: 18 },
          { header: 'Notes', width: 44, wrap: true },
        ],
        rows: sorted.flatMap((r) =>
          uatStatus(ds, r).journeys.map((j) => [
            { v: j.id, tone: 'muted' as Tone },
            r.title,
            when(r, timeZone),
            { v: j.name, bold: true },
            j.tester,
            { v: UAT_LABEL[j.result], tone: RESULT_TONE[j.result] },
            j.testedOn ?? '',
            j.reference ?? '',
            j.notes ?? '',
          ]),
        ),
      },
    ],
  };
}

/** Where a UAT round stands: one line per release, every journey, and who still owes a result. */
export function buildUatSummary(ds: Dataset, releases: Release[], timeZone: string, now: number, roundName: string, isDemo: boolean): Workbook {
  const sorted = [...releases].sort(byStart(timeZone));
  const made = `Generated ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC${isDemo ? '. DEMO DATA: these results are invented.' : '.'}`;
  const status = new Map(sorted.map((r) => [r.id, uatStatus(ds, r)]));

  const summary: Sheet = {
    name: 'Summary',
    title: `UAT summary: ${roundName}`,
    notes: [made, 'One row per release. Green is signed off; amber still needs results or a signature; red has a failure or nothing recorded.'],
    columns: [
      { header: 'Release', width: 40, wrap: true },
      { header: 'Scheduled', width: 26 },
      { header: 'UAT status', width: 22 },
      { header: 'Journeys', width: 10, format: '0' },
      { header: 'Passed', width: 9, format: '0' },
      { header: 'Failed', width: 9, format: '0' },
      { header: 'Blocked', width: 9, format: '0' },
      { header: 'Not run', width: 9, format: '0' },
      { header: 'Signed off by', width: 20 },
      { header: 'Signed off on', width: 14 },
    ],
    rows: sorted.map((r) => {
      const s = status.get(r.id)!;
      const st = STATE[s.state];
      const count = (n: number, tone: Tone): Cell => (n ? { v: n, tone, bold: true } : { v: n });
      return [
        { v: r.title, bold: true },
        when(r, timeZone),
        { v: st.word, tone: st.tone, bold: true },
        s.journeys.length,
        s.counts.pass,
        count(s.counts.fail, 'bad'),
        count(s.counts.blocked, 'warn'),
        count(s.counts['not-run'], 'warn'),
        r.uatSignedOffBy ?? '',
        r.uatSignedOffOn ?? '',
      ];
    }),
  };

  const journeys: Sheet = {
    name: 'Journeys',
    title: `UAT journeys: ${roundName}`,
    notes: [made, uatSummaryLine(sorted.map((r) => status.get(r.id)!))],
    columns: [
      { header: 'Release', width: 40, wrap: true },
      { header: 'Journey', width: 36, wrap: true },
      { header: 'Tester', width: 22 },
      { header: 'Result', width: 12 },
      { header: 'Tested on', width: 14 },
      { header: 'Reference', width: 18 },
      { header: 'Notes', width: 44, wrap: true },
    ],
    rows: sorted.flatMap((r) =>
      status.get(r.id)!.journeys.map((j) => [r.title, { v: j.name, bold: true }, j.tester, { v: UAT_LABEL[j.result], tone: RESULT_TONE[j.result], bold: j.result === 'fail' }, j.testedOn ?? '', j.reference ?? '', j.notes ?? '']),
    ),
  };

  const chase: Sheet = {
    name: 'To chase',
    title: `Results still owed: ${roundName}`,
    notes: [made, 'Every journey that has not passed, grouped by tester. An empty Tester means nobody is assigned.'],
    columns: [
      { header: 'Tester', width: 22 },
      { header: 'Release', width: 40, wrap: true },
      { header: 'Scheduled', width: 26 },
      { header: 'Journey', width: 36, wrap: true },
      { header: 'Result', width: 12 },
    ],
    rows: sorted
      .flatMap((r) => status.get(r.id)!.journeys.filter((j) => j.result !== 'pass').map((j) => ({ r, j })))
      .sort((a, b) => a.j.tester.localeCompare(b.j.tester))
      .map(({ r, j }) => [{ v: j.tester || '(nobody assigned)', bold: true }, r.title, when(r, timeZone), j.name, { v: UAT_LABEL[j.result], tone: RESULT_TONE[j.result] }]),
  };

  return { sheets: [summary, journeys, chase] };
}

const uatSummaryLine = (all: ReturnType<typeof uatStatus>[]) => {
  const total = all.reduce((n, s) => n + s.journeys.length, 0);
  const passed = all.reduce((n, s) => n + s.counts.pass, 0);
  return `${passed} of ${total} journeys passed across ${all.length} release${all.length === 1 ? '' : 's'}; ${all.filter((s) => s.state === 'signed-off').length} signed off.`;
};
