import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { DAY, formatDuration, formatShort, HOUR } from '../domain/time';
import type { Dataset, DoraBaseline } from '../domain/types';
import { change, QUICK_RESTORE_HOURS, type DoraSummary, type MetricKey, type Outcomes } from '../dora/metrics';
import { CHART } from '../dora/palette';
import { COLLECTIVE, doraBreakdown, doraReport, type DoraScope } from '../dora/report';
import { buildDoraWorkbook, doraFileName } from '../export/doraWorkbook';
import { downloadBytes, writeXlsx, XLSX_MIME } from '../export/xlsx';
import { BarChart, PieChart, type Bar, type Slice } from './DoraCharts';

interface Props {
  ds: Dataset;
  timeZone: string;
  /** True while the synthetic demo is loaded: the deployment history is then invented. */
  isDemo: boolean;
  onCommit: (dataset: Dataset, label: string) => void;
  onClose: () => void;
}

interface MetricDef {
  key: MetricKey;
  name: string;
  short: string;
  measures: string;
  how: string;
  better: string;
  /** Axis title for the bar graph. */
  unit: string;
  /** Value as plotted (days for lead time, percent for failure rate). */
  plot: (v: number) => number;
  axis: (plotted: number) => string;
  text: (v: number | null) => string;
}

const hours = (v: number | null) => (v === null ? 'Not recorded' : formatDuration(v * HOUR));

const METRICS: MetricDef[] = [
  {
    key: 'frequency',
    name: 'Deployment Frequency',
    short: 'Frequency',
    measures: 'How often changes reach production. A measure of speed.',
    how: 'Completed Production releases in the period, divided by the number of weeks.',
    better: 'Higher',
    unit: 'Deployments in the week',
    plot: (v) => v,
    axis: (v) => String(v),
    text: (v) => (v === null ? 'None' : `${v.toFixed(1)} per week`),
  },
  {
    key: 'leadTime',
    name: 'Lead Time for Changes',
    short: 'Lead time',
    measures: 'How long a change waits between being written and running in production. A measure of speed.',
    how: 'Time from "Work began" to the end of the release; the middle value (median) of those recorded.',
    better: 'Lower',
    unit: 'Median lead time, in days',
    plot: (v) => v / 24,
    axis: (v) => String(v),
    text: hours,
  },
  {
    key: 'mttr',
    name: 'Mean Time to Recovery (MTTR)',
    short: 'MTTR',
    measures: 'How long service takes to come back after a deployment breaks it. A measure of stability.',
    how: 'Time from the end of a failed release to "Service restored", averaged over the failures.',
    better: 'Lower',
    unit: 'Mean time to recovery, in hours',
    plot: (v) => v,
    axis: (v) => String(v),
    text: hours,
  },
  {
    key: 'failureRate',
    name: 'Change Failure Rate',
    short: 'Failure rate',
    measures: 'How many deployments cause a failure in production. A measure of stability.',
    how: 'Releases marked "caused a failure" divided by all completed Production releases.',
    better: 'Lower',
    unit: 'Deployments that failed, %',
    plot: (v) => v * 100,
    axis: (v) => `${v}%`,
    text: (v) => (v === null ? 'Not recorded' : `${Math.round(v * 100)}%`),
  },
];

const VERDICT = {
  better: { word: 'Better', arrow: '▲', tone: 'text-go' },
  worse: { word: 'Worse', arrow: '▼', tone: 'text-alert' },
  same: { word: 'No change', arrow: '■', tone: 'text-ink-soft' },
  unknown: { word: '', arrow: '', tone: 'text-ink-soft' },
};

/** Weeks begin Monday 00:00 UTC, so their dates are written in UTC to stay on the Monday. */
const dateOnly = (ms: number) => formatShort(ms, 'UTC').replace(/, \d\d:\d\d$/, '');
const range = (from: number, to: number) => `${dateOnly(from)} – ${dateOnly(to - DAY)}`;

const slices = (o: Outcomes): Slice[] => [
  { name: 'Succeeded', value: o.succeeded, color: CHART.good },
  { name: `Failed, restored within ${QUICK_RESTORE_HOURS} hours`, value: o.failedQuick, color: CHART.warn },
  { name: `Failed, took longer than ${QUICK_RESTORE_HOURS} hours`, value: o.failedSlow, color: CHART.bad },
];

/**
 * DORA metrics: the four measures of release speed and stability, tracked against a baseline.
 * Deployments are the completed Production releases on the calendar plus any recorded history.
 */
export function DoraView({ ds, timeZone, isDemo, onCommit, onClose }: Props) {
  const [scope, setScope] = useState<DoraScope>(COLLECTIVE);
  const [compare, setCompare] = useState<'team' | 'product'>('team');
  const now = useMemo(() => Date.now(), []);
  const report = useMemo(() => doraReport(ds, timeZone, now, scope), [ds, timeZone, now, scope]);
  const rows = useMemo(() => doraBreakdown(ds, timeZone, now, compare), [ds, timeZone, now, compare]);
  const [metric, setMetric] = useState<MetricKey>('frequency');
  const scoped = !!(scope.teamId || scope.productId);
  const scopeName = scope.productId
    ? (ds.products.find((p) => p.id === scope.productId)?.name ?? 'this product')
    : scope.teamId
      ? (ds.teams.find((t) => t.id === scope.teamId)?.name ?? 'this team')
      : 'Everything together';
  const scopeValue = scope.productId ? `p:${scope.productId}` : scope.teamId ? `t:${scope.teamId}` : '';
  const pickScope = (v: string) => setScope(v.startsWith('p:') ? { teamId: null, productId: v.slice(2) } : v.startsWith('t:') ? { teamId: v.slice(2), productId: null } : COLLECTIVE);
  const { tracked, baseline } = report;

  // While printing (which is also how a PDF is saved) the page becomes a report: every chart, and the weekly table opened.
  const [printing, setPrinting] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  const savePdf = () => {
    // The browser suggests the page title as the file name.
    const title = document.title;
    document.title = doraFileName(scopeName, now, 'pdf').replace(/\.pdf$/, '');
    flushSync(() => setPrinting(true));
    window.print();
    document.title = title;
    setPrinting(false);
  };
  const exportExcel = async () => {
    setExporting(true);
    setExportError(null);
    try {
      downloadBytes(doraFileName(scopeName, now, 'xlsx'), XLSX_MIME, await writeXlsx(buildDoraWorkbook(ds, timeZone, now, scope, isDemo)));
    } catch (e) {
      setExportError(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  };

  const def = METRICS.find((m) => m.key === metric)!;
  // A week's bar shows that week's own figure; for frequency that is its count of deployments.
  const weekText = (m: MetricDef, w: DoraSummary) => (m.key === 'frequency' ? `${w.deployments} deployment${w.deployments === 1 ? '' : 's'}` : m.text(w[m.key]));
  const barsFor = (m: MetricDef): Bar[] =>
    report.weeks.map((w) => {
      const raw = w[m.key];
      return { label: dateOnly(w.start).replace(/^\w+ /, ''), value: raw === null ? null : m.plot(raw), text: weekText(m, w), group: w.period };
    });
  const hasWeeks = report.weeks.length > 0;
  const chart = (m: MetricDef) => {
    const b = baseline?.summary[m.key] ?? null;
    return <BarChart title={`${m.name} by week`} unit={m.unit} bars={barsFor(m)} reference={b === null ? null : { value: m.plot(b), text: m.text(b) }} format={m.axis} whole={m.key === 'frequency'} />;
  };

  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-rule bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn" onClick={onClose}>
            Back to calendar
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={exportExcel} disabled={exporting}>
              {exporting ? 'Preparing…' : 'Export to Excel'}
            </button>
            <button type="button" className="btn btn-primary" onClick={savePdf}>
              Save as PDF
            </button>
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-5xl px-4 py-6 print:px-0 print:py-0">
        <header className="border-b-2 border-ink pb-3">
          <h1 className="font-cond text-3xl font-semibold">DORA metrics</h1>
          <p className="text-lg">Release velocity and stability, against your baseline.</p>
          <p className="hidden text-sm text-ink-soft print:block">
            Report for <strong className="text-ink">{scopeName}</strong>, generated {formatShort(now, timeZone)} ({timeZone.replace(/_/g, ' ')}).
          </p>
        </header>
        {exportError && (
          <p className="no-print mt-3 rounded border border-alert/50 bg-alert-tint p-3 text-sm" role="alert">
            <strong>The Excel file could not be made.</strong> {exportError}
          </p>
        )}
        <p className="no-print mt-3 text-xs text-ink-soft">
          <strong>Save as PDF</strong> opens the print window: choose “Save as PDF” as the printer. <strong>Export to Excel</strong> downloads a
          formatted workbook with a summary, by team, by product, week by week, and every deployment.
        </p>

        {isDemo ? (
          <p className="mt-4 rounded border border-amber/50 bg-amber-tint p-3 text-sm" role="note">
            <strong>Demo data.</strong> This deployment history is invented, like the rest of the demo, to show what improvement looks like. Choose{' '}
            <strong>Go live</strong> in the banner on the calendar to clear it and track your own.
          </p>
        ) : (
          <p className="mt-4 rounded border border-rule bg-console p-3 text-sm" role="note">
            <strong>Live data.</strong> Worked out from {report.deployments.length} deployment{report.deployments.length === 1 ? '' : 's'}: every
            Production release whose status is Completed{ds.deployments.length ? `, plus ${ds.deployments.length} from imported history` : ''}.
          </p>
        )}

        <div className="no-print mt-4 grid gap-3 sm:grid-cols-[minmax(0,22rem)_1fr] sm:items-end">
          <div>
            <label className="label" htmlFor="dora-scope">
              Show the metrics for
            </label>
            <select id="dora-scope" className="field" value={scopeValue} onChange={(e) => pickScope(e.target.value)}>
              <option value="">Everything together (collective)</option>
              {ds.teams.length > 0 && (
                <optgroup label="One team">
                  {ds.teams.map((t) => (
                    <option key={t.id} value={`t:${t.id}`}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {ds.products.length > 0 && (
                <optgroup label="One product">
                  {ds.products.map((p) => (
                    <option key={p.id} value={`p:${p.id}`}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          {scoped && (
            <p className="text-sm text-ink-soft">
              Showing <strong className="text-ink">{scopeName}</strong> only.{' '}
              {ds.dora.baseline ? 'The baseline figures you entered describe everything together, so they are not used for one team or product.' : ''}
            </p>
          )}
        </div>
        <h2 className="mt-4 hidden font-cond text-2xl font-semibold print:block">{scopeName}</h2>

        {!tracked && !scoped && (
          <section className="mt-4 rounded border border-dashed border-rule p-4 text-sm" aria-labelledby="dora-start">
            <h2 id="dora-start" className="font-cond text-xl font-semibold">
              Nothing to measure yet
            </h2>
            <p className="mt-1">Each deployment is recorded on the calendar, on the release itself:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-6">
              <li>Open a Production release once it has run.</li>
              <li>
                Set <strong>Status</strong> to Completed.
              </li>
              <li>
                Under <strong>How it went</strong>, say when work began, whether it caused a failure, and when service was restored.
              </li>
              <li>Preview and save. It is counted here straight away.</li>
            </ol>
            <p className="mt-2">Enter your starting figures under “Baseline settings” below to have something to compare against.</p>
          </section>
        )}

        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            <dt className="inline font-semibold">Baseline: </dt>
            <dd className="inline">
              {!baseline
                ? 'Not set.'
                : baseline.source === 'entered'
                  ? 'The figures you entered.'
                  : `${baseline.weeks} week${baseline.weeks === 1 ? '' : 's'} of history, ${range(baseline.from, baseline.to)}, before tracking began.`}
            </dd>
          </div>
          <div>
            <dt className="inline font-semibold">Tracked: </dt>
            <dd className="inline">
              {scoped && !tracked
                ? `No deployments recorded for ${scopeName} yet.`
                : tracked
                ? `${tracked.weeks} week${tracked.weeks === 1 ? '' : 's'}, ${range(tracked.from, tracked.to)}, ${tracked.summary.deployments} deployment${tracked.summary.deployments === 1 ? '' : 's'}.`
                : 'No deployments recorded yet.'}
            </dd>
          </div>
        </dl>

        <section className="mt-6 break-inside-avoid" aria-labelledby="dora-summary">
          <h2 id="dora-summary" className="font-cond text-xl font-semibold">
            The four metrics{scoped ? `: ${scopeName}` : ''}
          </h2>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m) => {
              const now = tracked ? tracked.summary[m.key] : null;
              const was = baseline ? baseline.summary[m.key] : null;
              const c = change(m.key, was, now);
              const v = VERDICT[c.verdict];
              return (
                <li key={m.key} className="rounded border border-rule p-3" data-metric={m.key}>
                  <h3 className="text-sm font-semibold">{m.name}</h3>
                  <p className="mt-1 font-cond text-3xl font-semibold leading-tight">{tracked ? m.text(now) : 'No data yet'}</p>
                  <p className="text-sm text-ink-soft">Baseline: {baseline ? m.text(was) : 'not set'}</p>
                  {v.word && (
                    <p className={`mt-1 text-sm font-semibold ${v.tone}`}>
                      {v.arrow && <span aria-hidden="true">{v.arrow} </span>}
                      {v.word}
                      {c.ratio !== null && c.verdict !== 'same' && (
                        <span>
                          : {c.ratio > 0 ? 'up' : 'down'} {Math.abs(Math.round(c.ratio * 100))}%
                        </span>
                      )}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-ink-soft">{m.better} is better.</p>
                </li>
              );
            })}
          </ul>
        </section>

        {!scoped && <BaselineSettings key={JSON.stringify(ds.dora)} ds={ds} hasHistory={baseline?.source === 'history'} onCommit={onCommit} />}

        <section className="mt-8" aria-labelledby="dora-compare">
          <h2 id="dora-compare" className="font-cond text-xl font-semibold">
            Compare
          </h2>
          <div role="group" aria-label="Compare by" className="no-print mt-2 flex flex-wrap gap-1">
            <button type="button" className="btn" aria-pressed={compare === 'team'} onClick={() => setCompare('team')}>
              By team
            </button>
            <button type="button" className="btn" aria-pressed={compare === 'product'} onClick={() => setCompare('product')}>
              By product
            </button>
          </div>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">No deployments recorded yet.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[46rem] border-collapse text-left text-sm tabular-nums" data-compare={compare}>
                <caption className="pb-1 text-left text-xs text-ink-soft">
                  Tracked period, one row per {compare}. An arrow compares with that {compare}'s own history before tracking began, when there is any.
                  Select a name to see its charts.
                </caption>
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th scope="col" className="py-1.5 pr-3 font-semibold">{compare === 'team' ? 'Team' : 'Product'}</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Deployments</th>
                    {METRICS.map((m) => (
                      <th key={m.key} scope="col" className="py-1.5 pr-3 font-semibold">
                        {m.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const value = r.id === null ? null : compare === 'team' ? `t:${r.id}` : `p:${r.id}`;
                    return (
                      <tr key={r.id ?? 'none'} className={`border-b border-rule align-top ${value && value === scopeValue ? 'bg-approach-tint/60' : ''}`}>
                        <th scope="row" className="py-1 pr-3 font-medium">
                          {value ? (
                            <button type="button" className="min-h-[32px] text-left underline decoration-rule underline-offset-2 hover:decoration-ink" onClick={() => pickScope(value)}>
                              {r.name}
                            </button>
                          ) : (
                            r.name
                          )}
                        </th>
                        <td className="py-1.5 pr-3">{r.tracked?.deployments ?? 0}</td>
                        {METRICS.map((m) => {
                          const c = change(m.key, r.baseline ? r.baseline[m.key] : null, r.tracked ? r.tracked[m.key] : null);
                          const v = VERDICT[c.verdict];
                          return (
                            <td key={m.key} className="py-1.5 pr-3">
                              {r.tracked ? m.text(r.tracked[m.key]) : '–'}
                              {v.word && c.verdict !== 'same' && (
                                <span className={`block text-xs font-semibold ${v.tone}`}>
                                  <span aria-hidden="true">{v.arrow} </span>
                                  {v.word}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {hasWeeks && (
          <section className="mt-8" aria-labelledby="dora-trend">
            <h2 id="dora-trend" className="font-cond text-xl font-semibold">
              Week by week
            </h2>
            {printing ? (
              // The report shows all four, since nobody can press a button on paper.
              METRICS.map((m) => (
                <div key={m.key} className="mt-4 break-inside-avoid" data-print-chart={m.key}>
                  <h3 className="text-sm font-semibold">
                    {m.name}, by week <span className="font-normal text-ink-soft">({m.better.toLowerCase()} is better)</span>
                  </h3>
                  <div className="mt-1">{chart(m)}</div>
                </div>
              ))
            ) : (
              <>
                <div role="group" aria-label="Metric to chart" className="mt-2 flex flex-wrap gap-1">
                  {METRICS.map((m) => (
                    <button key={m.key} type="button" className="btn" aria-pressed={metric === m.key} onClick={() => setMetric(m.key)}>
                      {m.short}
                    </button>
                  ))}
                </div>
                <h3 className="mt-3 text-sm font-semibold">
                  {def.name}, by week <span className="font-normal text-ink-soft">({def.better.toLowerCase()} is better)</span>
                </h3>
                <div className="mt-1">{chart(def)}</div>
              </>
            )}
          </section>
        )}

        {tracked && (
          <section className="mt-8 break-inside-avoid" aria-labelledby="dora-outcomes">
            <h2 id="dora-outcomes" className="font-cond text-xl font-semibold">
              How deployments turned out
            </h2>
            <p className="text-sm text-ink-soft">Each pie is every production deployment in the period.</p>
            <div className="mt-3 grid gap-6 md:grid-cols-2">
              {baseline?.source === 'history' && (
                <div>
                  <h3 className="text-sm font-semibold">Baseline</h3>
                  <PieChart title="Deployment outcomes in the baseline period" slices={slices(baseline.outcomes)} />
                </div>
              )}
              <div>
                <h3 className="text-sm font-semibold">Tracked</h3>
                <PieChart title="Deployment outcomes in the tracked period" slices={slices(tracked.outcomes)} />
              </div>
            </div>
          </section>
        )}

        <section className="mt-8 break-inside-avoid" aria-labelledby="dora-defs">
          <h2 id="dora-defs" className="font-cond text-xl font-semibold">
            What each metric means
          </h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">Metric</th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">What it tells you</th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">How it is worked out here</th>
                  <th scope="col" className="py-1.5 font-semibold">Better</th>
                </tr>
              </thead>
              <tbody>
                {METRICS.map((m) => (
                  <tr key={m.key} className="border-b border-rule align-top">
                    <th scope="row" className="py-1.5 pr-3 font-medium">{m.name}</th>
                    <td className="py-1.5 pr-3">{m.measures}</td>
                    <td className="py-1.5 pr-3">{m.how}</td>
                    <td className="py-1.5">{m.better}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {report.weeks.length > 0 && (
          <details className="mt-8" open={printing || tableOpen} onToggle={(e) => !printing && setTableOpen((e.currentTarget as HTMLDetailsElement).open)}>
            <summary className="disclosure flex min-h-[44px] cursor-pointer items-center border-b border-rule font-cond text-xl font-semibold">Weekly figures as a table</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Week beginning</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Period</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Deployments</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Median lead time</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Failed</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Failure rate</th>
                    <th scope="col" className="py-1.5 font-semibold">MTTR</th>
                  </tr>
                </thead>
                <tbody>
                  {report.weeks.map((w) => (
                    <tr key={w.start} className="border-b border-rule">
                      <th scope="row" className="py-1 pr-3 font-normal">{dateOnly(w.start)}</th>
                      <td className="py-1 pr-3">{w.period === 'baseline' ? 'Baseline' : 'Tracked'}</td>
                      <td className="py-1 pr-3">{w.deployments}</td>
                      <td className="py-1 pr-3">{w.deployments ? METRICS[1]!.text(w.leadTime) : '–'}</td>
                      <td className="py-1 pr-3">{w.failed}</td>
                      <td className="py-1 pr-3">{w.deployments ? METRICS[3]!.text(w.failureRate) : '–'}</td>
                      <td className="py-1">{w.failed ? METRICS[2]!.text(w.mttr) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </article>
    </div>
  );
}

interface Fields {
  start: string;
  frequency: string;
  leadDays: string;
  failurePct: string;
  mttrHours: string;
}

const toFields = (ds: Dataset): Fields => {
  const b = ds.dora.baseline;
  return {
    start: ds.dora.trackingStart ? ds.dora.trackingStart.slice(0, 10) : '',
    frequency: b ? String(b.frequency) : '',
    leadDays: b ? String(Math.round((b.leadTimeHours / 24) * 100) / 100) : '',
    failurePct: b ? String(Math.round(b.failureRate * 1000) / 10) : '',
    mttrHours: b ? String(b.mttrHours) : '',
  };
};

/** Where the comparison comes from: a date tracking began, and optionally the figures from before it. */
function BaselineSettings({ ds, hasHistory, onCommit }: { ds: Dataset; hasHistory: boolean; onCommit: Props['onCommit'] }) {
  const [f, setF] = useState<Fields>(() => toFields(ds));
  const set = (patch: Partial<Fields>) => setF({ ...f, ...patch });
  const nums = [f.frequency, f.leadDays, f.failurePct, f.mttrHours].map((v) => (v.trim() === '' ? null : Number(v)));
  const filled = nums.filter((n) => n !== null).length;
  const valid = nums.every((n) => n === null || (Number.isFinite(n) && n >= 0)) && (nums[2] === null || nums[2]! <= 100);
  // All four figures, or none: a half-entered baseline would compare some tiles and not others.
  const ok = valid && (filled === 0 || filled === 4);

  const save = () => {
    const baseline: DoraBaseline | null =
      filled === 4 ? { frequency: nums[0]!, leadTimeHours: nums[1]! * 24, failureRate: nums[2]! / 100, mttrHours: nums[3]! } : null;
    onCommit({ ...ds, dora: { trackingStart: f.start ? new Date(`${f.start}T00:00:00Z`).toISOString() : null, baseline } }, 'Change DORA baseline settings');
  };

  return (
    <details className="no-print mt-6 rounded border border-rule" open={!ds.dora.baseline && !hasHistory}>
      <summary className="disclosure flex min-h-[44px] cursor-pointer items-center px-3 font-cond text-lg font-semibold">Baseline settings</summary>
      <form
        className="border-t border-rule p-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save();
        }}
      >
        <p className="max-w-prose text-ink-soft">
          The baseline is what the tracked figures are compared with. Enter the figures from before you began, if you know them.
          {hasHistory ? ' Leave them blank to use the deployment history from before the tracking date instead.' : ''}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label" htmlFor="dora-start-date">
              Tracking began on
            </label>
            <input id="dora-start-date" type="date" className="field" value={f.start} onChange={(e) => set({ start: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="dora-b-frequency">
              Deployments per week
            </label>
            <input id="dora-b-frequency" inputMode="decimal" className="field" value={f.frequency} onChange={(e) => set({ frequency: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="dora-b-lead">
              Lead time, in days
            </label>
            <input id="dora-b-lead" inputMode="decimal" className="field" value={f.leadDays} onChange={(e) => set({ leadDays: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="dora-b-failure">
              Failure rate, %
            </label>
            <input id="dora-b-failure" inputMode="decimal" className="field" value={f.failurePct} onChange={(e) => set({ failurePct: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="dora-b-mttr">
              Time to recovery, in hours
            </label>
            <input id="dora-b-mttr" inputMode="decimal" className="field" value={f.mttrHours} onChange={(e) => set({ mttrHours: e.target.value })} />
          </div>
        </div>
        {!ok && <p className="mt-2 text-alert">Fill in all four figures with numbers (failure rate from 0 to 100), or leave all four blank.</p>}
        <p className="mt-2 text-xs text-ink-soft">Leave the date blank to track every deployment you record.</p>
        <button type="submit" className="btn btn-primary mt-3" disabled={!ok}>
          Save baseline settings
        </button>
      </form>
    </details>
  );
}
