import { dateToUtc, dayKey, formatShort, parseDateOnly, toInterval } from '../domain/time';
import type { Dataset, Release } from '../domain/types';
import { milestonePlans } from '../engine/milestones';

/** A batch of releases looked at together: all of them, one week's, or one milestone's. */
export interface Round {
  id: string;
  label: string;
  releases: Release[];
}

/** Midnight on the Monday of the week containing `t`, in `timeZone`. */
export function mondayOf(t: number, timeZone: string): number {
  const [y, m, d] = parseDateOnly(dayKey(t, timeZone))!;
  const back = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return dateToUtc(new Date(Date.UTC(y, m - 1, d - back)).toISOString().slice(0, 10), timeZone);
}

/**
 * The ways `releases` can be batched: everything (named by `everything`), each week that has
 * any, and each milestone whose path includes any. Counts are shown in the labels.
 */
export function roundsOf(ds: Dataset, releases: Release[], timeZone: string, everything: string): Round[] {
  const all = [...releases].sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);
  const out: Round[] = [{ id: 'all', label: `${everything} (${all.length})`, releases: all }];
  const weeks = new Map<number, Release[]>();
  for (const r of all) {
    const monday = mondayOf(toInterval(r, timeZone).start, timeZone);
    weeks.set(monday, [...(weeks.get(monday) ?? []), r]);
  }
  for (const [monday, list] of [...weeks].sort((a, b) => a[0] - b[0])) {
    out.push({ id: `week:${monday}`, label: `Going out the week of ${formatShort(monday, timeZone).replace(/, \d\d:\d\d$/, '')} (${list.length})`, releases: list });
  }
  for (const plan of milestonePlans(ds, { timeZone })) {
    const list = all.filter((r) => plan.steps.some((s) => s.releaseId === r.id));
    if (list.length) out.push({ id: `ms:${plan.milestone.id}`, label: `For milestone: ${plan.milestone.name} (${list.length})`, releases: list });
  }
  return out;
}

export const roundName = (r: Round) => r.label.replace(/ \(\d+\)$/, '');
