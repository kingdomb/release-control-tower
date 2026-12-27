import type { Dataset } from '../domain/types';
import { change, type DoraSummary, type MetricKey } from '../dora/metrics';
import { doraBreakdown, doraReport, type DoraScope } from '../dora/report';
import type { Cell, Column, Sheet, Tone, Value, Workbook } from './sheets';

/**
 * The DORA page as a spreadsheet: a summary, the comparison by team and by product, the weekly
 * figures, and the deployments everything is worked out from. Numbers are real numbers (so they
 * can be sorted, charted and summed); colour is always backed by a word in the cell.
 */
const day = (ms: number) => new Date(ms);
const TONE: Record<string, Tone | undefined> = { better: 'good', worse: 'bad', same: 'muted', unknown: undefined };
const WORD: Record<string, string> = { better: 'Better', worse: 'Worse', same: 'No change', unknown: '' };

interface Metric {
  key: MetricKey;
  name: string;
  short: string;
  /** Column heading, with the unit. */
  column: string;
  better: string;
  /** Value in the unit of the column. */
  value: (s: DoraSummary | null) => number | null;
  format: string;
}

const METRICS: Metric[] = [
  { key: 'frequency', name: 'Deployment Frequency', short: 'Frequency', column: 'Deployments per week', better: 'Higher', value: (s) => s?.frequency ?? null, format: '0.0' },
  { key: 'leadTime', name: 'Lead Time for Changes', short: 'Lead time', column: 'Lead time (days, median)', better: 'Lower', value: (s) => (s?.leadTime == null ? null : s.leadTime / 24), format: '0.0' },
  { key: 'mttr', name: 'Mean Time to Recovery (MTTR)', short: 'Recovery', column: 'Time to recovery (hours, mean)', better: 'Lower', value: (s) => s?.mttr ?? null, format: '0.0' },
  { key: 'failureRate', name: 'Change Failure Rate', short: 'Failure rate', column: 'Failure rate', better: 'Lower', value: (s) => s?.failureRate ?? null, format: '0%' },
];

const verdict = (m: Metric, before: DoraSummary | null, now: DoraSummary | null): { change: Value; word: Cell } => {
  const c = change(m.key, before ? before[m.key] : null, now ? now[m.key] : null);
  return { change: c.ratio, word: { v: WORD[c.verdict]!, tone: TONE[c.verdict], bold: c.verdict === 'better' || c.verdict === 'worse' } };
};

export function buildDoraWorkbook(ds: Dataset, timeZone: string, now: number, scope: DoraScope, isDemo: boolean): Workbook {
  const report = doraReport(ds, timeZone, now, scope);
  const scopeName = scope.productId
    ? (ds.products.find((p) => p.id === scope.productId)?.name ?? 'One product')
    : scope.teamId
      ? (ds.teams.find((t) => t.id === scope.teamId)?.name ?? 'One team')
      : 'Everything together';
  const made = `Generated ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC${isDemo ? '. DEMO DATA: these figures are invented.' : '.'}`;
  const baselineNote = !report.baseline
    ? 'Baseline: not set.'
    : report.baseline.source === 'entered'
      ? 'Baseline: figures entered by hand.'
      : `Baseline: ${report.baseline.weeks} weeks of history, ${day(report.baseline.from).toISOString().slice(0, 10)} to ${day(report.baseline.to - 1).toISOString().slice(0, 10)}.`;
  const trackedNote = report.tracked
    ? `Tracked: ${report.tracked.weeks} weeks, ${day(report.tracked.from).toISOString().slice(0, 10)} to ${day(report.tracked.to - 1).toISOString().slice(0, 10)}, ${report.tracked.summary.deployments} deployments.`
    : 'Tracked: no deployments recorded yet.';

  const base = report.baseline?.summary ?? null;
  const tracked = report.tracked?.summary ?? null;

  const summary: Sheet = {
    name: 'Summary',
    title: `DORA metrics: ${scopeName}`,
    notes: [made, baselineNote, trackedNote, 'Green means better than the baseline, red means worse. "Better" is higher for frequency and lower for the other three.'],
    columns: [
      { header: 'Metric', width: 32 },
      { header: 'Unit', width: 30 },
      { header: 'Baseline', width: 12, format: '0.00' },
      { header: 'Tracked', width: 12, format: '0.00' },
      { header: 'Change', width: 10, format: '+0%;-0%;0%' },
      { header: 'Verdict', width: 12 },
      { header: 'Better is', width: 10 },
    ],
    rows: METRICS.map((m) => {
      const v = verdict(m, base, tracked);
      return [{ v: m.name, bold: true }, m.column, m.value(base), m.value(tracked), v.change, v.word, m.better];
    }),
  };

  const compare = (by: 'team' | 'product'): Sheet => {
    const columns: Column[] = [{ header: by === 'team' ? 'Team' : 'Product', width: 28 }, { header: 'Deployments', width: 13, format: '0' }];
    for (const m of METRICS) columns.push({ header: m.column, width: 18, format: m.format }, { header: `${m.short} vs own history`, width: 14, wrap: true });
    return {
      name: by === 'team' ? 'By team' : 'By product',
      title: `DORA metrics by ${by}`,
      notes: [made, trackedNote, `One row per ${by} for the tracked period. The "vs own history" columns compare with that ${by}'s own deployments before tracking began.`],
      columns,
      rows: doraBreakdown(ds, timeZone, now, by).map((r) => [
        { v: r.name, bold: true },
        r.tracked?.deployments ?? 0,
        ...METRICS.flatMap((m) => [m.value(r.tracked), verdict(m, r.baseline, r.tracked).word]),
      ]),
    };
  };

  const weekly: Sheet = {
    name: 'Week by week',
    title: `Weekly figures: ${scopeName}`,
    notes: [made, 'Weeks begin on Monday (UTC). Grey rows are baseline weeks.'],
    columns: [
      { header: 'Week beginning', width: 16, format: 'dd mmm yyyy' },
      { header: 'Period', width: 11 },
      { header: 'Deployments', width: 13, format: '0' },
      { header: 'Lead time (days, median)', width: 16, format: '0.0' },
      { header: 'Failed', width: 9, format: '0' },
      { header: 'Failure rate', width: 12, format: '0%' },
      { header: 'Time to recovery (hours, mean)', width: 18, format: '0.0' },
    ],
    rows: report.weeks.map((w) => {
      const tone: Tone | undefined = w.period === 'baseline' ? 'muted' : undefined;
      const c = (v: Value): Cell => ({ v, tone });
      return [c(day(w.start)), c(w.period === 'baseline' ? 'Baseline' : 'Tracked'), c(w.deployments), c(w.leadTime === null ? null : w.leadTime / 24), c(w.failed), c(w.deployments ? w.failureRate : null), c(w.mttr)];
    }),
  };

  const productName = new Map(ds.products.map((p) => [p.id, p]));
  const teamName = new Map(ds.teams.map((t) => [t.id, t.name]));
  const releaseTitle = new Map(ds.releases.map((r) => [r.id, r.title]));
  const deployments: Sheet = {
    name: 'Deployments',
    title: `Deployments counted: ${scopeName}`,
    notes: [made, 'Every production deployment the figures are worked out from: completed Production releases, plus any recorded history.'],
    columns: [
      { header: 'Deployed (UTC)', width: 18, format: 'dd mmm yyyy hh:mm' },
      { header: 'Release', width: 38, wrap: true },
      { header: 'Product', width: 24 },
      { header: 'Team', width: 22 },
      { header: 'Period', width: 11 },
      { header: 'Lead time (hours)', width: 14, format: '0.0' },
      { header: 'Outcome', width: 12 },
      { header: 'Time to recovery (hours)', width: 16, format: '0.0' },
    ],
    rows: report.deployments.map((d) => {
      const product = d.productId ? productName.get(d.productId) : undefined;
      const at = Date.parse(d.at);
      return [
        day(at),
        releaseTitle.get(d.id) ?? '',
        product?.name ?? '',
        product ? (teamName.get(product.teamId) ?? '') : '',
        report.trackingStart !== null && at < report.trackingStart ? 'Baseline' : 'Tracked',
        d.leadTimeHours,
        d.failed ? { v: 'Failed', tone: 'bad', bold: true } : { v: 'Succeeded', tone: 'good' },
        d.restoreHours ?? null,
      ];
    }),
  };

  // The comparison sheets always cover every team and product, whatever is being looked at.
  return { sheets: [summary, compare('team'), compare('product'), weekly, deployments] };
}

export const doraFileName = (scopeName: string, now: number, ext: string) =>
  `dora-metrics-${scopeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${new Date(now).toISOString().slice(0, 10)}.${ext}`;
