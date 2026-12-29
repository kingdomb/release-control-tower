import { DAY, formatShort, toInterval } from '../domain/time';
import type { Conflict, Dataset, Id } from '../domain/types';
import type { MilestonePlan } from '../engine/milestones';
import { needsReview, readinessReleases, releaseReadiness, reviewDueAt, reviewHeld } from './readiness';

/** How far ahead "needs attention" looks. */
export const ATTENTION_DAYS = 7;

export interface AttentionItem {
  id: string;
  kind: 'outcome' | 'review' | 'release' | 'milestone';
  /** Overdue: the moment has passed. Soon: it falls inside the next ATTENTION_DAYS days. */
  level: 'overdue' | 'soon';
  /** Red for something that should not be waved through, amber for something to check. */
  tone: 'bad' | 'warn';
  /** The moment it is, or was, due. Items are listed in this order within their level. */
  at: number;
  /** One or two words for the label in front of the line. */
  badge: 'Overdue' | 'Due' | 'Not ready' | 'Check' | 'Late' | 'Tight';
  title: string;
  text: string;
  releaseId?: Id;
  milestoneId?: Id;
}

/**
 * What to look at today: things already overdue, and things in the next week that are not ready.
 * It adds no rules of its own. Every line comes from a check, a readiness line or a milestone
 * status the app already works out; this only picks the ones that are close in time.
 */
export function attention(ds: Dataset, conflicts: Conflict[], plans: MilestonePlan[], now: number, timeZone: string, days = ATTENTION_DAYS): AttentionItem[] {
  const until = now + days * DAY;
  const when = (t: number) => formatShort(t, timeZone);
  const out: AttentionItem[] = [];
  const prod = new Set(readinessReleases(ds).map((r) => r.id));

  for (const r of ds.releases) {
    if (r.status === 'cancelled') continue;
    const iv = toInterval(r, timeZone);

    if (r.status === 'completed') {
      // A review is owed from the moment the release is marked Completed until it is recorded.
      if (!needsReview(ds, r) || reviewHeld(r)) continue;
      const due = reviewDueAt(r, timeZone);
      const late = due < now;
      out.push({
        id: `review:${r.id}`,
        kind: 'review',
        level: late ? 'overdue' : 'soon',
        tone: late ? 'bad' : 'warn',
        at: due,
        badge: late ? 'Overdue' : 'Due',
        title: r.title,
        text: `Post-release review not recorded. It ${late ? 'was' : 'is'} due by ${when(due)}.`,
        releaseId: r.id,
      });
      continue;
    }

    if (iv.end < now) {
      // Its time has passed and nobody has said what happened.
      out.push({
        id: `outcome:${r.id}`,
        kind: 'outcome',
        level: 'overdue',
        tone: 'warn',
        at: iv.end,
        badge: 'Overdue',
        title: r.title,
        text: `Was due to finish ${when(iv.end)} and is still marked ${r.status}. Mark it Completed or Cancelled.`,
        releaseId: r.id,
      });
      continue;
    }

    if (iv.start > until) continue;
    const starts = iv.start <= now ? 'Running now' : `Begins ${when(iv.start)}`;
    if (prod.has(r.id)) {
      // Going to Production within the week: anything on its readiness lines that is not green.
      const ready = releaseReadiness(ds, r, conflicts, plans);
      if (ready.light === 'ok') continue;
      const open = ready.items.filter((i) => i.light !== 'ok');
      out.push({
        id: `release:${r.id}`,
        kind: 'release',
        level: 'soon',
        tone: ready.light === 'bad' ? 'bad' : 'warn',
        at: iv.start,
        badge: ready.light === 'bad' ? 'Not ready' : 'Check',
        title: r.title,
        text: `${starts}. ${ready.light === 'bad' ? 'Not ready' : 'Check'}: ${open.map((i) => `${i.label}: ${i.text}`).join('; ')}.`,
        releaseId: r.id,
      });
    } else {
      // Not Production: only its conflicts matter here.
      const mine = conflicts.filter((c) => c.releaseIds.includes(r.id));
      if (!mine.length) continue;
      const serious = mine.some((c) => c.severity === 'critical' || c.severity === 'high');
      out.push({
        id: `release:${r.id}`,
        kind: 'release',
        level: 'soon',
        tone: serious ? 'bad' : 'warn',
        at: iv.start,
        badge: serious ? 'Not ready' : 'Check',
        title: r.title,
        text: `${starts}. ${mine.length} conflict${mine.length === 1 ? '' : 's'} to settle first.`,
        releaseId: r.id,
      });
    }
  }

  for (const p of plans) {
    if (Number.isNaN(p.dueAt) || p.dueAt < now) continue;
    // A late milestone matters however far off it is; a tight one only when it is close.
    if (p.status === 'late' || p.status === 'cycle') {
      out.push({
        id: `milestone:${p.milestone.id}`,
        kind: 'milestone',
        level: 'soon',
        tone: 'bad',
        at: p.dueAt,
        badge: 'Late',
        title: p.milestone.name,
        text: p.status === 'late' ? `Milestone due ${when(p.dueAt)} is late by ${p.spare}.` : `Milestone due ${when(p.dueAt)} cannot be planned: its releases wait for each other in a circle.`,
        milestoneId: p.milestone.id,
      });
    } else if (p.status === 'tight' && p.dueAt <= until) {
      out.push({
        id: `milestone:${p.milestone.id}`,
        kind: 'milestone',
        level: 'soon',
        tone: 'warn',
        at: p.dueAt,
        badge: 'Tight',
        title: p.milestone.name,
        text: `Milestone due ${when(p.dueAt)} is tight: ${p.spare} to spare.`,
        milestoneId: p.milestone.id,
      });
    }
  }

  return out.sort((a, b) => (a.level === b.level ? a.at - b.at || a.id.localeCompare(b.id) : a.level === 'overdue' ? -1 : 1));
}
