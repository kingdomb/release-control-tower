import { useMemo, useState } from 'react';
import { DAY, formatDuration, formatShort, HOUR } from '../domain/time';
import { change, inRange, outcomes, QUICK_RESTORE_HOURS, summarize, weekly, type DoraSummary, type MetricKey } from '../dora/metrics';
import { BASELINE_WEEKS, mockDora, TRACKED_WEEKS } from '../dora/mock';
import { CHART } from '../dora/palette';
import { BarChart, PieChart, type Bar, type Slice } from './DoraCharts';

interface Props {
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

const hours = (v: number | null) => (v === null ? 'none to measure' : formatDuration(v * HOUR));

const METRICS: MetricDef[] = [
  {
    key: 'frequency',
    name: 'Deployment Frequency',
    short: 'Frequency',
    measures: 'How often changes reach production. A measure of speed.',
    how: 'Production deployments in the period, divided by the number of weeks.',
    better: 'Higher',
    unit: 'Deployments in the week',
    plot: (v) => v,
    axis: (v) => String(v),
    text: (v) => (v === null ? 'none' : `${v.toFixed(1)} per week`),
  },
  {
    key: 'leadTime',
    name: 'Lead Time for Changes',
    short: 'Lead time',
    measures: 'How long a change waits between being written and running in production. A measure of speed.',
    how: 'Time from first commit to production for each deployment; the middle value (median).',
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
    how: 'Time from failure to service restored, averaged over the failed deployments.',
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
    how: 'Failed deployments divided by all deployments.',
    better: 'Lower',
    unit: 'Deployments that failed, %',
    plot: (v) => v * 100,
    axis: (v) => `${v}%`,
    text: (v) => (v === null ? 'none to measure' : `${Math.round(v * 100)}%`),
  },
];

const VERDICT = {
  better: { word: 'Better', arrow: '▲', tone: 'text-go' },
  worse: { word: 'Worse', arrow: '▼', tone: 'text-alert' },
  same: { word: 'No change', arrow: '■', tone: 'text-ink-soft' },
  unknown: { word: 'Not comparable', arrow: '', tone: 'text-ink-soft' },
};

/** Weeks begin Monday 00:00 UTC, so their dates are written in UTC to stay on the Monday. */
const dateOnly = (ms: number) => formatShort(ms, 'UTC').replace(/, \d\d:\d\d$/, '');

/**
 * DORA metrics: the four measures of release speed and stability, for a baseline period and
 * the period tracked since. The deployment history is mock data (see src/dora/mock.ts).
 */
export function DoraView({ onClose }: Props) {
  const data = useMemo(() => mockDora(), []);
  const [metric, setMetric] = useState<MetricKey>('frequency');

  const view = useMemo(() => {
    const before = inRange(data.deployments, data.baselineStart, data.trackedStart);
    const since = inRange(data.deployments, data.trackedStart, data.end);
    return {
      before,
      since,
      baseline: summarize(before, BASELINE_WEEKS),
      tracked: summarize(since, TRACKED_WEEKS),
      weeks: weekly(data.deployments, data.baselineStart, BASELINE_WEEKS + TRACKED_WEEKS),
    };
  }, [data]);

  const def = METRICS.find((m) => m.key === metric)!;
  // The week bars show that week's own figure; for frequency that is its count of deployments.
  const weekText = (m: MetricDef, w: DoraSummary) => (m.key === 'frequency' ? `${w.deployments} deployment${w.deployments === 1 ? '' : 's'}` : m.text(w[m.key]));
  const bars: Bar[] = view.weeks.map((w, i) => {
    const raw = w[metric];
    return {
      label: dateOnly(w.start).replace(/^\w+ /, ''),
      value: raw === null ? null : def.plot(raw),
      text: weekText(def, w),
      group: i < BASELINE_WEEKS ? 'baseline' : 'tracked',
    };
  });
  const baselineValue = view.baseline[metric];
  const pie = (deps: typeof view.before): Slice[] => {
    const o = outcomes(deps);
    return [
      { name: 'Succeeded', value: o.succeeded, color: CHART.good },
      { name: `Failed, restored within ${QUICK_RESTORE_HOURS} hours`, value: o.failedQuick, color: CHART.warn },
      { name: `Failed, took longer than ${QUICK_RESTORE_HOURS} hours`, value: o.failedSlow, color: CHART.bad },
    ];
  };
  const range = (from: number, to: number) => `${dateOnly(from)} – ${dateOnly(to - DAY)}`;

  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-rule bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn" onClick={onClose}>
            Back to calendar
          </button>
          <button type="button" className="btn ml-auto" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-5xl px-4 py-6 print:px-0 print:py-0">
        <header className="border-b-2 border-ink pb-3">
          <h1 className="font-cond text-3xl font-semibold">DORA metrics</h1>
          <p className="text-lg">Release velocity and stability: before and since.</p>
        </header>

        <p className="mt-4 rounded border border-amber/50 bg-amber-tint p-3 text-sm" role="note">
          <strong>Mock data.</strong> Every number on this page is invented sample data that shows what improvement looks like. It is not read from
          your schedule and does not change when you edit releases.
        </p>

        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            <dt className="inline font-semibold">Baseline: </dt>
            <dd className="inline">
              {BASELINE_WEEKS} weeks, {range(data.baselineStart, data.trackedStart)}. Before releases were planned on a shared calendar.
            </dd>
          </div>
          <div>
            <dt className="inline font-semibold">Tracked: </dt>
            <dd className="inline">
              {TRACKED_WEEKS} weeks, {range(data.trackedStart, data.end)}. Since tracking began.
            </dd>
          </div>
        </dl>

        <section className="mt-6" aria-labelledby="dora-summary">
          <h2 id="dora-summary" className="font-cond text-xl font-semibold">
            The four metrics
          </h2>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m) => {
              const c = change(m.key, view.baseline[m.key], view.tracked[m.key]);
              const v = VERDICT[c.verdict];
              return (
                <li key={m.key} className="rounded border border-rule p-3" data-metric={m.key}>
                  <h3 className="text-sm font-semibold">{m.name}</h3>
                  <p className="mt-1 font-cond text-3xl font-semibold leading-tight">{m.text(view.tracked[m.key])}</p>
                  <p className="text-sm text-ink-soft">Baseline: {m.text(view.baseline[m.key])}</p>
                  <p className={`mt-1 text-sm font-semibold ${v.tone}`}>
                    {v.arrow && <span aria-hidden="true">{v.arrow} </span>}
                    {v.word}
                    {c.ratio !== null && c.verdict !== 'same' && (
                      <span>
                        : {c.ratio > 0 ? 'up' : 'down'} {Math.abs(Math.round(c.ratio * 100))}%
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">{m.better} is better.</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-8" aria-labelledby="dora-trend">
          <h2 id="dora-trend" className="font-cond text-xl font-semibold">
            Week by week
          </h2>
          <div role="group" aria-label="Metric to chart" className="no-print mt-2 flex flex-wrap gap-1">
            {METRICS.map((m) => (
              <button key={m.key} type="button" className="btn" aria-pressed={metric === m.key} onClick={() => setMetric(m.key)}>
                {m.short}
              </button>
            ))}
          </div>
          <h3 className="mt-3 text-sm font-semibold">
            {def.name}, by week <span className="font-normal text-ink-soft">({def.better.toLowerCase()} is better)</span>
          </h3>
          <div className="mt-1">
            <BarChart
              title={`${def.name} by week`}
              unit={def.unit}
              bars={bars}
              reference={baselineValue === null ? null : { value: def.plot(baselineValue), text: def.text(baselineValue) }}
              format={def.axis}
            />
          </div>
        </section>

        <section className="mt-8" aria-labelledby="dora-outcomes">
          <h2 id="dora-outcomes" className="font-cond text-xl font-semibold">
            How deployments turned out
          </h2>
          <p className="text-sm text-ink-soft">Each pie is every production deployment in the period.</p>
          <div className="mt-3 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">Baseline</h3>
              <PieChart title="Deployment outcomes in the baseline period" slices={pie(view.before)} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Tracked</h3>
              <PieChart title="Deployment outcomes in the tracked period" slices={pie(view.since)} />
            </div>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="dora-defs">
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

        <details className="mt-8">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-cond text-xl font-semibold">Weekly figures as a table</summary>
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
                {view.weeks.map((w, i) => (
                  <tr key={w.start} className="border-b border-rule">
                    <th scope="row" className="py-1 pr-3 font-normal">{dateOnly(w.start)}</th>
                    <td className="py-1 pr-3">{i < BASELINE_WEEKS ? 'Baseline' : 'Tracked'}</td>
                    <td className="py-1 pr-3">{w.deployments}</td>
                    <td className="py-1 pr-3">{METRICS[1]!.text(w.leadTime)}</td>
                    <td className="py-1 pr-3">{w.failed}</td>
                    <td className="py-1 pr-3">{METRICS[3]!.text(w.failureRate)}</td>
                    <td className="py-1">{METRICS[2]!.text(w.mttr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </article>
    </div>
  );
}
