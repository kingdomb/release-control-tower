import { useMemo, useState } from 'react';
import { DECISION, DEFAULT_CRITERIA, newId, readinessReleases, releaseReadiness, type Light } from '../data/readiness';
import { roundName, roundsOf } from '../data/rounds';
import { formatRange, formatShort, toInterval } from '../domain/time';
import type { Conflict, Dataset, Id, ReadinessReview } from '../domain/types';
import { milestonePlans } from '../engine/milestones';

interface Props {
  ds: Dataset;
  conflicts: Conflict[];
  timeZone: string;
  isDemo: boolean;
  onCommit: (dataset: Dataset, label: string) => void;
  onOpenRelease: (id: Id) => void;
  onClose: () => void;
}

// Each state has a word and a mark as well as a colour.
const LIGHT: Record<Light, { word: string; mark: string; cls: string }> = {
  ok: { word: 'Ready', mark: '✓', cls: 'border-go/50 bg-go-tint text-go' },
  warn: { word: 'Check', mark: '!', cls: 'border-amber/60 bg-amber-tint text-ink' },
  bad: { word: 'Not ready', mark: '✕', cls: 'border-alert/50 bg-alert-tint text-alert' },
};
const DECISION_CLS: Record<ReadinessReview['decision'], string> = {
  go: 'border-go/50 bg-go-tint text-go',
  delay: 'border-amber/60 bg-amber-tint text-ink',
  'no-go': 'border-alert/50 bg-alert-tint text-alert',
};

function Chip({ light, word }: { light: Light; word?: string }) {
  const l = LIGHT[light];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-semibold ${l.cls}`}>
      <span aria-hidden="true">{l.mark}</span>
      {word ?? l.word}
    </span>
  );
}

/**
 * The readiness review: every release still to go to Production in a batch, with the six
 * things a go/no-go meeting needs to see for each, the questions only people can answer, and
 * the decision recorded with who took it and why.
 */
export function ReadinessView({ ds, conflicts, timeZone, isDemo, onCommit, onOpenRelease, onClose }: Props) {
  const rounds = useMemo(() => roundsOf(ds, readinessReleases(ds), timeZone, 'Every release still to go to Production'), [ds, timeZone]);
  const [roundId, setRoundId] = useState('all');
  const round = rounds.find((r) => r.id === roundId) ?? rounds[0]!;
  const plans = useMemo(() => milestonePlans(ds, { timeZone }), [ds, timeZone]);
  const rows = useMemo(() => round.releases.map((r) => releaseReadiness(ds, r, conflicts, plans)), [round, ds, conflicts, plans]);
  const count = (l: Light) => rows.filter((r) => r.light === l).length;
  const blockers = rows.flatMap((r) => r.items.filter((i) => i.light === 'bad').map((i) => ({ release: r.release, item: i })));
  const name = roundName(round);

  const [met, setMet] = useState<boolean[]>(() => DEFAULT_CRITERIA.map(() => false));
  const [decision, setDecision] = useState<ReadinessReview['decision'] | ''>('');
  const [by, setBy] = useState('');
  const [notes, setNotes] = useState('');
  const valid = decision !== '' && by.trim() !== '' && round.releases.length > 0;
  const reviews = [...(ds.readinessReviews ?? [])].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));

  const record = () => {
    if (!valid || !decision) return;
    const review: ReadinessReview = {
      id: newId('review', (ds.readinessReviews ?? []).map((v) => v.id)),
      label: name,
      decision,
      decidedBy: by.trim(),
      decidedAt: new Date().toISOString(),
      notes: notes.trim(),
      criteria: DEFAULT_CRITERIA.map((c, i) => ({ name: c, met: met[i]! })),
      summary: { releases: rows.length, ready: count('ok'), attention: count('warn'), notReady: count('bad') },
    };
    onCommit({ ...ds, readinessReviews: [...(ds.readinessReviews ?? []), review] }, `Record ${DECISION[decision]} for ${name}`);
    setDecision('');
    setNotes('');
    setMet(DEFAULT_CRITERIA.map(() => false));
  };

  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-rule bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn" onClick={onClose}>
            Back to calendar
          </button>
          <button type="button" className="btn btn-primary ml-auto" onClick={() => window.print()}>
            Save as PDF
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-6xl px-4 py-6 print:px-0 print:py-0">
        <header className="border-b-2 border-ink pb-3">
          <h1 className="font-cond text-3xl font-semibold">Readiness review</h1>
          <p className="text-lg">{name}</p>
          <p className="hidden text-sm text-ink-soft print:block">
            Generated {formatShort(Date.now(), timeZone)} ({timeZone.replace(/_/g, ' ')}).
          </p>
        </header>

        {isDemo && (
          <p className="mt-4 rounded border border-amber/50 bg-amber-tint p-3 text-sm" role="note">
            <strong>Demo data.</strong> These releases, results and decisions are invented.
          </p>
        )}
        <p className="no-print mt-3 max-w-prose text-sm text-ink-soft">
          Everything a go/no-go meeting needs on one page. The app shows where each release stands; people answer the questions it cannot, and the
          decision is recorded. Nothing here stops a release: it makes sure the decision is taken with the facts in view.
        </p>

        <div className="no-print mt-4 max-w-md">
          <label className="label" htmlFor="ready-round">
            Reviewing
          </label>
          <select id="ready-round" className="field" value={round.id} onChange={(e) => setRoundId(e.target.value)}>
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <ul className="mt-5 grid gap-3 sm:grid-cols-3" aria-label="Readiness totals">
          {(['ok', 'warn', 'bad'] as Light[]).map((l) => (
            <li key={l} className="rounded border border-rule p-3" data-ready-total={l}>
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Chip light={l} />
              </h2>
              <p className="mt-1 font-cond text-3xl font-semibold leading-tight">
                {count(l)} of {rows.length}
              </p>
              <p className="text-sm text-ink-soft">{l === 'ok' ? 'Nothing to raise.' : l === 'warn' ? 'Something to ask about.' : 'Something that should not be waved through.'}</p>
            </li>
          ))}
        </ul>

        <section className="mt-8" aria-labelledby="ready-releases">
          <h2 id="ready-releases" className="font-cond text-xl font-semibold">
            Where each release stands
          </h2>
          {rows.length === 0 ? (
            <p className="mt-2 rounded border border-dashed border-rule p-4 text-sm text-ink-soft">No release in this batch is still to go to Production.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {rows.map((row) => (
                <li key={row.release.id} className="break-inside-avoid rounded border border-rule p-3" data-ready-release={row.release.id}>
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                        {row.release.title}
                        <Chip light={row.light} />
                      </h3>
                      <p className="text-sm text-ink-soft">{formatRange(toInterval(row.release, timeZone), timeZone)}</p>
                    </div>
                    <button type="button" className="btn no-print" onClick={() => onOpenRelease(row.release.id)} aria-label={`Open ${row.release.title}`}>
                      Open release
                    </button>
                  </div>
                  <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    {row.items.map((i) => (
                      <div key={i.key} className="flex items-start gap-2" data-ready-item={i.key} data-light={i.light}>
                        <dt className="flex shrink-0 items-center gap-1.5 font-medium">
                          <Chip light={i.light} word={i.label} />
                        </dt>
                        <dd className="min-w-0">{i.text}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8 break-inside-avoid" aria-labelledby="ready-blockers">
          <h2 id="ready-blockers" className="font-cond text-xl font-semibold">
            What stands in the way <span className="text-ink-soft">({blockers.length})</span>
          </h2>
          {blockers.length === 0 ? (
            <p className="mt-1 text-sm text-ink-soft">Nothing is marked “Not ready” in this batch.</p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm" data-ready-blockers>
              {blockers.map(({ release, item }) => (
                <li key={`${release.id}-${item.key}`}>
                  <strong>{release.title}</strong>, {item.label.toLowerCase()}: {item.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="no-print mt-8" aria-labelledby="ready-decide">
          <h2 id="ready-decide" className="font-cond text-xl font-semibold">
            Take the decision
          </h2>
          <form
            className="mt-2 space-y-4 rounded border border-rule bg-console p-3 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              record();
            }}
          >
            <fieldset>
              <legend className="font-medium">Asked in the room</legend>
              <p className="text-xs text-ink-soft">Things the calendar cannot know. Tick each one that is true.</p>
              <ul className="mt-1">
                {DEFAULT_CRITERIA.map((c, i) => (
                  <li key={c}>
                    <label className="flex min-h-[44px] items-center gap-2">
                      <input type="checkbox" className="h-5 w-5 shrink-0" checked={met[i]} onChange={(e) => setMet(met.map((m, j) => (j === i ? e.target.checked : m)))} />
                      {c}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            <fieldset>
              <legend className="font-medium">Decision</legend>
              <div className="mt-1 flex flex-wrap gap-x-6">
                {(['go', 'no-go', 'delay'] as const).map((d) => (
                  <label key={d} className="flex min-h-[44px] items-center gap-2">
                    <input type="radio" name="decision" className="h-5 w-5" checked={decision === d} onChange={() => setDecision(d)} />
                    {DECISION[d]}
                  </label>
                ))}
              </div>
              {decision === 'go' && (count('bad') > 0 || met.includes(false)) && (
                <p className="mt-1 rounded border border-amber/50 bg-amber-tint p-2" role="note">
                  You are recording a Go with {count('bad') > 0 ? `${count('bad')} release${count('bad') === 1 ? '' : 's'} marked “Not ready”` : ''}
                  {count('bad') > 0 && met.includes(false) ? ' and ' : ''}
                  {met.includes(false) ? `${met.filter((m) => !m).length} question${met.filter((m) => !m).length === 1 ? '' : 's'} unticked` : ''}. That is your call to make; say why in
                  the notes.
                </p>
              )}
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="ready-by">
                  Decided by
                </label>
                <input id="ready-by" className="field" value={by} onChange={(e) => setBy(e.target.value)} placeholder="Name or role" />
              </div>
              <div>
                <label className="label" htmlFor="ready-notes">
                  Why, and any conditions
                </label>
                <input id="ready-notes" className="field" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={!valid}>
              Record decision
            </button>
          </form>
        </section>

        <section className="mt-8" aria-labelledby="ready-history">
          <h2 id="ready-history" className="font-cond text-xl font-semibold">
            Decisions on record <span className="text-ink-soft">({reviews.length})</span>
          </h2>
          {reviews.length === 0 ? (
            <p className="mt-1 text-sm text-ink-soft">None yet.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm" aria-label="Decisions on record">
              {reviews.map((v) => (
                <li key={v.id} className="break-inside-avoid rounded border border-rule p-3">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-semibold ${DECISION_CLS[v.decision]}`}>{DECISION[v.decision]}</span>
                        {v.label}
                      </p>
                      <p className="text-ink-soft">
                        {formatShort(Date.parse(v.decidedAt), timeZone)} · decided by {v.decidedBy} · {v.summary.ready} of {v.summary.releases} ready,{' '}
                        {v.summary.attention} to check, {v.summary.notReady} not ready
                      </p>
                      {v.notes && <p className="mt-1">{v.notes}</p>}
                      <p className="mt-1 text-ink-soft">
                        {v.criteria.filter((c) => !c.met).length === 0
                          ? 'Every question asked in the room was answered yes.'
                          : `Not yet true: ${v.criteria
                              .filter((c) => !c.met)
                              .map((c) => c.name)
                              .join('; ')}.`}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn no-print"
                      aria-label={`Remove the ${DECISION[v.decision]} decision for ${v.label}`}
                      onClick={() => onCommit({ ...ds, readinessReviews: ds.readinessReviews.filter((x) => x.id !== v.id) }, `Remove a ${DECISION[v.decision]} decision`)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </div>
  );
}
