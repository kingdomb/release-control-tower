import { formatShort } from '../domain/time';
import type { Id } from '../domain/types';
import { label, type EvalContext } from './context';
import { findCycles } from './graph';
import { conflictId, type RawConflict, type Rule } from './rule';

/**
 * Rule 4: a release must not start before every release it depends on has finished.
 * Finishing exactly when the dependent starts is fine (half-open ranges).
 *
 * Releases that wait on each other in a circle can never satisfy this, whatever the dates, so
 * a circle is reported once as its own conflict instead of as hops that no move can fix.
 */
export const dependencyOrder: Rule = (ctx: EvalContext) => {
  const out: RawConflict[] = [];
  const tz = ctx.opts.timeZone;

  const cycles = findCycles(
    ctx.active.map((r) => r.id),
    ctx.ds.dependencies,
  );
  const cycleOf = new Map<Id, number>();
  cycles.forEach((cycle, i) => cycle.forEach((id) => cycleOf.set(id, i)));
  for (const cycle of cycles) {
    if (ctx.focusId && !cycle.includes(ctx.focusId)) continue;
    const names = cycle.map((id) => label(ctx, id));
    out.push({
      id: conflictId('dependency-order', 'cycle', ...[...cycle].sort()),
      rule: 'dependency-order',
      releaseIds: cycle,
      relatedIds: [],
      severity: 'high',
      message:
        cycle.length === 1
          ? `Circular dependency: ${names[0]} waits for itself. Remove that link.`
          : `Circular dependency: ${names.join(' waits for ')}, which waits for ${names[0]}. No dates can satisfy a circle; remove one of the links.`,
    });
  }

  for (const dep of ctx.ds.dependencies) {
    if (ctx.focusId && dep.releaseId !== ctx.focusId && dep.dependsOnReleaseId !== ctx.focusId) continue;
    const r = ctx.release(dep.releaseId);
    const d = ctx.release(dep.dependsOnReleaseId);
    if (!r || !d || r.status === 'cancelled' || d.status === 'cancelled') continue;
    const a = cycleOf.get(r.id);
    if (a !== undefined && a === cycleOf.get(d.id)) continue;
    const ir = ctx.interval(r);
    const id = ctx.interval(d);
    if (ir.start >= id.end) continue;
    out.push({
      id: conflictId('dependency-order', r.id, d.id),
      rule: 'dependency-order',
      releaseIds: [r.id, d.id],
      relatedIds: [],
      severity: 'high',
      message: `${label(ctx, r.id)} starts ${formatShort(ir.start, tz)} but depends on ${label(ctx, d.id)}, which does not finish until ${formatShort(id.end, tz)}.`,
      moveReleaseId: r.id,
    });
  }
  return out;
};
