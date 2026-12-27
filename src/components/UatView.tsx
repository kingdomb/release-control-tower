import Papa from 'papaparse';
import { useMemo, useRef, useState } from 'react';
import { applyUatRows, isUatHeader, UAT_LABEL, UAT_RESULTS, uatReleases, uatStatus, uatSummary, type UatState, type UatStatus } from '../data/uat';
import { dateToUtc, dayKey, formatRange, formatShort, parseDateOnly, toInterval } from '../domain/time';
import type { Dataset, Id, Release, UatResult } from '../domain/types';
import { milestonePlans } from '../engine/milestones';
import { buildUatForm, buildUatSummary, UAT_STATE_LABEL } from '../export/uatWorkbook';
import { downloadBytes, readXlsx, writeXlsx, XLSX_MIME } from '../export/xlsx';

interface Props {
  ds: Dataset;
  timeZone: string;
  isDemo: boolean;
  onCommit: (dataset: Dataset, label: string) => void;
  onOpenRelease: (id: Id) => void;
  onClose: () => void;
}

const TONE: Record<UatState, string> = {
  'signed-off': 'border-go/50 bg-go-tint text-go',
  'awaiting-signoff': 'border-amber/60 bg-amber-tint text-ink',
  outstanding: 'border-amber/60 bg-amber-tint text-ink',
  failed: 'border-alert/50 bg-alert-tint text-alert',
  'no-journeys': 'border-alert/50 bg-alert-tint text-alert',
  'not-needed': 'border-rule bg-console text-ink-soft',
};

export function UatChip({ state }: { state: UatState }) {
  return <span className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-xs font-semibold ${TONE[state]}`}>{UAT_STATE_LABEL[state]}</span>;
}

/** Midnight on the Monday of the week containing `t`, in `timeZone`. */
function mondayOf(t: number, timeZone: string): number {
  const [y, m, d] = parseDateOnly(dayKey(t, timeZone))!;
  const back = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return dateToUtc(new Date(Date.UTC(y, m - 1, d - back)).toISOString().slice(0, 10), timeZone);
}

interface Round {
  id: string;
  label: string;
  releases: Release[];
}

/** Ways of batching releases into a UAT round: everything, one week's releases, or one milestone's. */
function rounds(ds: Dataset, timeZone: string): Round[] {
  const all = uatReleases(ds).sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);
  const out: Round[] = [{ id: 'all', label: `Every release with UAT (${all.length})`, releases: all }];
  const weeks = new Map<number, Release[]>();
  for (const r of all) {
    const monday = mondayOf(toInterval(r, timeZone).start, timeZone);
    weeks.set(monday, [...(weeks.get(monday) ?? []), r]);
  }
  for (const [monday, list] of [...weeks].sort((a, b) => a[0] - b[0])) {
    out.push({ id: `week:${monday}`, label: `Going out the week of ${formatShort(monday, timeZone).replace(/, \d\d:\d\d$/, '')} (${list.length})`, releases: list });
  }
  const ids = new Set(all.map((r) => r.id));
  for (const plan of milestonePlans(ds, { timeZone })) {
    const list = all.filter((r) => plan.steps.some((s) => s.releaseId === r.id) && ids.has(r.id));
    if (list.length) out.push({ id: `ms:${plan.milestone.id}`, label: `For milestone: ${plan.milestone.name} (${list.length})`, releases: list });
  }
  return out;
}

/**
 * A UAT round: the user journeys for a batch of releases going out together, how each went,
 * and who still owes a result. Results arrive by email, in a spreadsheet, or from the
 * organisation's own system, so they can be typed in here, or read in from a file.
 */
export function UatView({ ds, timeZone, isDemo, onCommit, onOpenRelease, onClose }: Props) {
  const all = useMemo(() => rounds(ds, timeZone), [ds, timeZone]);
  const [roundId, setRoundId] = useState('all');
  const round = all.find((r) => r.id === roundId) ?? all[0]!;
  const now = useMemo(() => Date.now(), []);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string; errors: string[] } | null>(null);

  const status = new Map<Id, UatStatus>(round.releases.map((r) => [r.id, uatStatus(ds, r)]));
  const list = [...status.values()];
  const journeys = list.reduce((n, s) => n + s.journeys.length, 0);
  const count = (k: UatResult) => list.reduce((n, s) => n + s.counts[k], 0);
  const signed = list.filter((s) => s.state === 'signed-off').length;
  const owed = round.releases
    .flatMap((r) => status.get(r.id)!.journeys.filter((j) => j.result !== 'pass').map((j) => ({ r, j })))
    .sort((a, b) => (a.j.tester || '~').localeCompare(b.j.tester || '~'));
  const roundName = round.label.replace(/ \(\d+\)$/, '');
  const stamp = new Date(now).toISOString().slice(0, 10);

  const setResult = (id: Id, result: UatResult) => {
    const j = (ds.uatJourneys ?? []).find((x) => x.id === id);
    if (!j) return;
    onCommit({ ...ds, uatJourneys: ds.uatJourneys.map((x) => (x.id === id ? { ...x, result } : x)) }, `UAT: "${j.name}" ${UAT_LABEL[result].toLowerCase()}`);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setOutcome(null);
    try {
      await action();
    } catch (e) {
      setOutcome({ ok: false, text: 'That did not work.', errors: [e instanceof Error ? e.message : String(e)] });
    } finally {
      setBusy(false);
    }
  };

  const importFile = (f: File | undefined) =>
    run(async () => {
      if (!f) return;
      let rows: Record<string, string>[];
      if (/\.xlsx$/i.test(f.name)) rows = await readXlsx(await f.arrayBuffer(), isUatHeader);
      else if (/\.(csv|txt)$/i.test(f.name)) {
        const parsed = Papa.parse<Record<string, string>>((await f.text()).replace(/^\uFEFF/, ''), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
        // The same test as for a spreadsheet: it must look like a table of results.
        rows = isUatHeader(parsed.meta.fields ?? []) ? parsed.data : [];
      } else {
        setOutcome({ ok: false, text: `“${f.name}” is not an Excel (.xlsx) or CSV file.`, errors: [] });
        return;
      }
      if (!rows.length) {
        setOutcome({ ok: false, text: `No results table was found in “${f.name}”. It needs a column for the journey (or its ID) and a column for the result.`, errors: [] });
        return;
      }
      const res = applyUatRows(ds, rows);
      const changed = res.updated + res.added;
      if (changed) onCommit(res.dataset, `Import UAT results from ${f.name}`);
      setOutcome({
        ok: changed > 0,
        text: `${res.updated} result${res.updated === 1 ? '' : 's'} updated${res.added ? `, ${res.added} new journey${res.added === 1 ? '' : 's'} added` : ''} from “${f.name}”.${res.errors.length ? ` ${res.errors.length} row${res.errors.length === 1 ? '' : 's'} could not be used:` : ''}`,
        errors: res.errors,
      });
      if (file.current) file.current.value = '';
    });

  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-rule bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn" onClick={onClose}>
            Back to calendar
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={busy || !journeys} onClick={() => run(async () => downloadBytes(`uat-form-${stamp}.xlsx`, XLSX_MIME, await writeXlsx(buildUatForm(ds, round.releases, timeZone))))}>
              Download form for testers
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => file.current?.click()}>
              Import results
            </button>
            <input ref={file} type="file" accept=".xlsx,.csv,.txt" className="sr-only" aria-label="Results file" tabIndex={-1} onChange={(e) => void importFile(e.target.files?.[0])} />
            <button
              type="button"
              className="btn"
              disabled={busy || !round.releases.length}
              onClick={() => run(async () => downloadBytes(`uat-summary-${stamp}.xlsx`, XLSX_MIME, await writeXlsx(buildUatSummary(ds, round.releases, timeZone, now, roundName, isDemo))))}
            >
              Export summary to Excel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Save as PDF
            </button>
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-5xl px-4 py-6 print:px-0 print:py-0">
        <header className="border-b-2 border-ink pb-3">
          <h1 className="font-cond text-3xl font-semibold">User acceptance testing</h1>
          <p className="text-lg">{roundName}</p>
          <p className="hidden text-sm text-ink-soft print:block">
            Generated {formatShort(now, timeZone)} ({timeZone.replace(/_/g, ' ')}).
          </p>
        </header>

        {isDemo && (
          <p className="mt-4 rounded border border-amber/50 bg-amber-tint p-3 text-sm" role="note">
            <strong>Demo data.</strong> These journeys, testers and results are invented.
          </p>
        )}
        <p className="no-print mt-3 max-w-prose text-sm text-ink-soft">
          Your working checklist for collecting UAT results before a release. A Normal change to Production with UAT not signed off is flagged as a
          warning; it is never stopped. The official record stays in your organisation's own system.
        </p>

        <div className="no-print mt-4 max-w-md">
          <label className="label" htmlFor="uat-round">
            Round
          </label>
          <select id="uat-round" className="field" value={round.id} onChange={(e) => setRoundId(e.target.value)}>
            {all.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        {outcome && (
          <div role={outcome.ok ? 'status' : 'alert'} className={`no-print mt-4 rounded border p-3 text-sm ${outcome.ok ? 'border-go/50 bg-go-tint' : 'border-alert/50 bg-alert-tint'}`}>
            <p>{outcome.text}</p>
            {outcome.errors.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {outcome.errors.slice(0, 20).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
                {outcome.errors.length > 20 && <li>…and {outcome.errors.length - 20} more.</li>}
              </ul>
            )}
          </div>
        )}

        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Round totals">
          <li className="rounded border border-rule p-3" data-uat-total="signed">
            <h2 className="text-sm font-semibold">Releases signed off</h2>
            <p className="mt-1 font-cond text-3xl font-semibold leading-tight">
              {signed} of {round.releases.length}
            </p>
          </li>
          <li className="rounded border border-rule p-3" data-uat-total="passed">
            <h2 className="text-sm font-semibold">Journeys passed</h2>
            <p className="mt-1 font-cond text-3xl font-semibold leading-tight">
              {count('pass')} of {journeys}
            </p>
            <p className="text-sm text-ink-soft">{journeys ? `${Math.round((count('pass') / journeys) * 100)}%` : 'None recorded'}</p>
          </li>
          <li className="rounded border border-rule p-3" data-uat-total="failed">
            <h2 className="text-sm font-semibold">Failed</h2>
            <p className={`mt-1 font-cond text-3xl font-semibold leading-tight ${count('fail') ? 'text-alert' : ''}`}>{count('fail')}</p>
          </li>
          <li className="rounded border border-rule p-3" data-uat-total="open">
            <h2 className="text-sm font-semibold">Still to run</h2>
            <p className="mt-1 font-cond text-3xl font-semibold leading-tight">{count('blocked') + count('not-run')}</p>
            <p className="text-sm text-ink-soft">
              {count('blocked')} blocked, {count('not-run')} not run
            </p>
          </li>
        </ul>

        <section className="mt-8" aria-labelledby="uat-releases">
          <h2 id="uat-releases" className="font-cond text-xl font-semibold">
            Releases in this round
          </h2>
          {round.releases.length === 0 ? (
            <p className="mt-2 rounded border border-dashed border-rule p-4 text-sm text-ink-soft">
              Nothing here yet. UAT is expected for every Normal change to Production. Open a release and add its journeys under “User acceptance
              testing”.
            </p>
          ) : (
            <ul className="mt-2 space-y-4">
              {round.releases.map((r) => {
                const s = status.get(r.id)!;
                return (
                  <li key={r.id} className="break-inside-avoid rounded border border-rule p-3" data-uat-release={r.id}>
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                          {r.title}
                          <UatChip state={s.state} />
                        </h3>
                        <p className="text-sm text-ink-soft">
                          {formatRange(toInterval(r, timeZone), timeZone)} · {uatSummary(s, r)}
                        </p>
                      </div>
                      <button type="button" className="btn no-print" onClick={() => onOpenRelease(r.id)} aria-label={`Open ${r.title}`}>
                        Open release
                      </button>
                    </div>
                    {s.journeys.length > 0 && (
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-ink text-xs text-ink-soft">
                              <th scope="col" className="py-1 pr-2 font-semibold">Journey</th>
                              <th scope="col" className="py-1 pr-2 font-semibold">Tester</th>
                              <th scope="col" className="py-1 pr-2 font-semibold">Result</th>
                              <th scope="col" className="py-1 pr-2 font-semibold">Tested on</th>
                              <th scope="col" className="py-1 font-semibold">Reference and notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {s.journeys.map((j) => (
                              <tr key={j.id} className="border-b border-rule align-top">
                                <td className="py-1.5 pr-2 font-medium">{j.name}</td>
                                <td className="py-1.5 pr-2">{j.tester || <span className="text-ink-soft">Nobody assigned</span>}</td>
                                <td className="py-1 pr-2">
                                  <select
                                    className="field no-print min-w-[7.5rem]"
                                    aria-label={`Result for ${j.name}, ${r.title}`}
                                    value={j.result}
                                    onChange={(e) => setResult(j.id, e.target.value as UatResult)}
                                  >
                                    {UAT_RESULTS.map((x) => (
                                      <option key={x} value={x}>
                                        {UAT_LABEL[x]}
                                      </option>
                                    ))}
                                  </select>
                                  <span className={`hidden print:inline ${j.result === 'fail' ? 'font-semibold text-alert' : ''}`}>{UAT_LABEL[j.result]}</span>
                                </td>
                                <td className="py-1.5 pr-2 tabular-nums">{j.testedOn ?? ''}</td>
                                <td className="py-1.5">
                                  {j.reference}
                                  {j.reference && j.notes ? ' · ' : ''}
                                  {j.notes}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mt-8 break-inside-avoid" aria-labelledby="uat-chase">
          <h2 id="uat-chase" className="font-cond text-xl font-semibold">
            Results still owed <span className="text-ink-soft">({owed.length})</span>
          </h2>
          {owed.length === 0 ? (
            <p className="mt-1 text-sm text-ink-soft">None. Every journey in this round has passed.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left text-sm" data-uat-owed>
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Tester</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Release</th>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Journey</th>
                    <th scope="col" className="py-1.5 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {owed.map(({ r, j }) => (
                    <tr key={j.id} className="border-b border-rule align-top">
                      <th scope="row" className="py-1.5 pr-3 font-medium">{j.tester || 'Nobody assigned'}</th>
                      <td className="py-1.5 pr-3">{r.title}</td>
                      <td className="py-1.5 pr-3">{j.name}</td>
                      <td className={`py-1.5 ${j.result === 'fail' ? 'font-semibold text-alert' : ''}`}>{UAT_LABEL[j.result]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
