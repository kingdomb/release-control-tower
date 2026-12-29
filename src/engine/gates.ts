import { gateStatus, needsGates, needsReview, reviewDueAt, reviewHeld } from '../data/readiness';
import { formatShort } from '../domain/time';
import { label, type EvalContext } from './context';
import { conflictId, type RawConflict, type Rule } from './rule';

/**
 * Check 7: a Normal change to Production should pass every release gate that has been set up
 * (accessibility, privacy, security and so on). A warning, like UAT: it never stops a release.
 */
export const releaseGates: Rule = (ctx: EvalContext) => {
  const out: RawConflict[] = [];
  const releases = ctx.focusId ? ctx.active.filter((r) => r.id === ctx.focusId) : ctx.active;
  for (const r of releases) {
    if (!needsGates(ctx.ds, r)) continue;
    const s = gateStatus(ctx.ds, r);
    if (s.state === 'passed' || s.state === 'none') continue;
    const list = s.state === 'failed' ? s.failed : s.open;
    out.push({
      id: conflictId('release-gates', r.id),
      rule: 'release-gates',
      releaseIds: [r.id],
      relatedIds: [],
      severity: s.state === 'failed' ? 'medium' : 'low',
      message: `${label(ctx, r.id)} has ${s.state === 'failed' ? 'failed' : 'not yet passed'} ${list.length === 1 ? 'a gate' : `${list.length} gates`}: ${list.map((g) => g.name).join(', ')}. This is a warning; it does not stop the release.`,
    });
  }
  return out;
};

/**
 * Check 8: once a Normal or Emergency change to Production has run, a review should be held
 * within 48 hours and its lessons written down. Flagged until that is recorded.
 */
export const postReleaseReview: Rule = (ctx: EvalContext) => {
  const out: RawConflict[] = [];
  const releases = ctx.focusId ? ctx.active.filter((r) => r.id === ctx.focusId) : ctx.active;
  for (const r of releases) {
    if (!needsReview(ctx.ds, r) || reviewHeld(r)) continue;
    out.push({
      id: conflictId('post-release-review', r.id),
      rule: 'post-release-review',
      releaseIds: [r.id],
      relatedIds: [],
      severity: r.failed ? 'medium' : 'low',
      message: `${label(ctx, r.id)} has run${r.failed ? ' and caused a failure' : ''}, and no post-release review is recorded. It is due by ${formatShort(reviewDueAt(r, ctx.opts.timeZone), ctx.opts.timeZone)}, 48 hours after it finished.`,
    });
  }
  return out;
};
