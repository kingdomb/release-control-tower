import { formatDuration, formatRange } from '../domain/time';
import type { Id } from '../domain/types';
import type { MilestonePlan, MilestoneStatus } from '../engine/milestones';
import { MILESTONE_STATUS } from '../views/model';

const TONE = {
  go: 'border-go/50 bg-go-tint text-go',
  amber: 'border-amber/60 bg-amber-tint text-ink',
  alert: 'border-alert/50 bg-alert-tint text-alert',
  muted: 'border-rule bg-console text-ink-soft',
};

/** Status as words in a tinted box, so it never relies on colour alone. */
export function StatusChip({ status }: { status: MilestoneStatus }) {
  const s = MILESTONE_STATUS[status];
  return <span className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-xs font-semibold ${TONE[s.tone]}`}>{s.label}</span>;
}

interface StepsProps {
  plan: MilestonePlan;
  timeZone: string;
  title: (id: Id) => string;
  /** Row to point out as "this release". */
  currentId?: Id;
  onOpenRelease?: (id: Id) => void;
  onUnassign?: (id: Id) => void;
}

/** Every release a milestone needs, in schedule order, with its spare time. */
export function PlanSteps({ plan, timeZone, title, currentId, onOpenRelease, onUnassign }: StepsProps) {
  if (!plan.steps.length) return null;
  let n = 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-ink text-xs text-ink-soft">
            <th scope="col" className="py-1 pr-2 font-semibold">
              Release
            </th>
            <th scope="col" className="py-1 pr-2 font-semibold">
              Scheduled
            </th>
            <th scope="col" className="py-1 pr-2 font-semibold">
              Spare time
            </th>
            {onUnassign && <th scope="col" className="py-1 font-semibold" />}
          </tr>
        </thead>
        <tbody>
          {plan.steps.map((s) => {
            const step = s.critical ? ++n : null;
            const name = title(s.releaseId);
            return (
              <tr key={s.releaseId} className={`border-b border-rule align-top ${s.releaseId === currentId ? 'bg-approach-tint/60' : ''}`}>
                <td className="py-1.5 pr-2">
                  <span className="flex items-start gap-1.5">
                    <span className="chain-badge mt-0.5 shrink-0" data-critical={step ? true : undefined} aria-hidden="true">
                      {step ?? '·'}
                    </span>
                    <span className="min-w-0">
                      {onOpenRelease ? (
                        <button type="button" className="text-left underline decoration-rule underline-offset-2 hover:decoration-ink" onClick={() => onOpenRelease(s.releaseId)}>
                          {name}
                        </button>
                      ) : (
                        <span>{name}</span>
                      )}
                      <span className="block text-xs text-ink-soft">
                        {[step ? `Critical path, step ${step}` : null, s.deliverable ? 'must be finished for this milestone' : null, s.releaseId === currentId ? 'this release' : null]
                          .filter(Boolean)
                          .join(' · ') || 'Needed first; has room'}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="py-1.5 pr-2 tabular-nums">{formatRange(s.iv, timeZone)}</td>
                <td className={`whitespace-nowrap py-1.5 pr-2 tabular-nums ${s.floatMs < 0 ? 'font-semibold text-alert' : s.critical ? 'font-semibold' : ''}`}>
                  {s.floatMs < 0 ? `${formatDuration(s.floatMs)} too late` : formatDuration(s.floatMs)}
                </td>
                {onUnassign && (
                  <td className="py-1 text-right">
                    {s.deliverable && (
                      <button type="button" className="btn" onClick={() => onUnassign(s.releaseId)} aria-label={`Unassign ${name}`}>
                        Unassign
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
