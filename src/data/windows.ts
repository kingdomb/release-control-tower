import type { Id, Window } from '../domain/types';
import { slug, uniqueId } from './edit';

/** The most weeks one repeat can make: two years of weekly windows. */
export const MAX_REPEAT_WEEKS = 104;

/** The same clock time `weeks` weeks later, in the browser's time zone (so 14:00 stays 14:00 across a clock change). */
export function weeksLater(iso: string, weeks: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + 7 * weeks);
  return d.toISOString();
}

/** One window per week, `count` of them, sharing a series id when there is more than one. */
export function weeklySeries(first: Omit<Window, 'id' | 'seriesId'>, count: number, taken: Id[]): Window[] {
  const n = Math.max(1, Math.min(MAX_REPEAT_WEEKS, Math.floor(count)));
  const ids = [...taken];
  const base = uniqueId(`win-${slug(first.name)}`, ids);
  const seriesId = n > 1 ? `series-${base}` : undefined;
  return Array.from({ length: n }, (_, i) => {
    const id = i === 0 ? base : uniqueId(`${base}-w${i + 1}`, ids);
    ids.push(id);
    return { ...first, id, startAt: weeksLater(first.startAt, i), endAt: weeksLater(first.endAt, i), ...(seriesId ? { seriesId } : {}) };
  });
}

/**
 * Apply an edit made to one window of a series to all of them: the same name, kind and scope,
 * the same shift in time, and the same new length.
 */
export function editSeries(windows: Window[], before: Window, after: Window): Window[] {
  const shift = Date.parse(after.startAt) - Date.parse(before.startAt);
  const length = Date.parse(after.endAt) - Date.parse(after.startAt);
  return windows.map((w) => {
    if (w.id === before.id) return after;
    if (!before.seriesId || w.seriesId !== before.seriesId) return w;
    const startAt = new Date(Date.parse(w.startAt) + shift).toISOString();
    return { ...w, kind: after.kind, name: after.name, scope: after.scope, startAt, endAt: new Date(Date.parse(startAt) + length).toISOString() };
  });
}
