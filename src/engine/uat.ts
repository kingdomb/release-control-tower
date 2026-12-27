import { needsUat, uatStatus } from '../data/uat';
import { label, type EvalContext } from './context';
import { conflictId, type RawConflict, type Rule } from './rule';

/**
 * Check 6: a Normal change to Production should have its user acceptance testing signed off
 * before it runs. It is a warning, the lowest severity (medium if a journey failed): like
 * every other check it never stops a release, it makes sure the gap is seen.
 */
export const uatSignoff: Rule = (ctx: EvalContext) => {
  const out: RawConflict[] = [];
  const releases = ctx.focusId ? ctx.active.filter((r) => r.id === ctx.focusId) : ctx.active;
  for (const r of releases) {
    if (!needsUat(ctx.ds, r)) continue;
    const s = uatStatus(ctx.ds, r);
    if (s.state === 'signed-off' || s.state === 'not-needed') continue;
    const n = s.journeys.length;
    const what =
      s.state === 'no-journeys'
        ? 'has no UAT results recorded'
        : s.state === 'failed'
          ? `has ${s.counts.fail} failed UAT journey${s.counts.fail === 1 ? '' : 's'} out of ${n}`
          : s.state === 'outstanding'
            ? `has ${s.counts.blocked + s.counts['not-run']} of ${n} UAT journeys still to run`
            : `passed all ${n} UAT journey${n === 1 ? '' : 's'} but is not signed off`;
    out.push({
      id: conflictId('uat-signoff', r.id),
      rule: 'uat-signoff',
      releaseIds: [r.id],
      relatedIds: [],
      severity: s.state === 'failed' ? 'medium' : 'low',
      message: `${label(ctx, r.id)} ${what}. This is a warning; it does not stop the release.`,
    });
  }
  return out;
};
