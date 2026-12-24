import type { Conflict, Release } from '../domain/types';
import type { ChainMark } from './model';

interface Props {
  release: Release;
  conflicts: Conflict[];
  focused?: boolean;
  draft?: boolean;
  timeLabel?: string;
  /** Set while a milestone's path is shown and this release is part of it. */
  mark?: ChainMark;
}

/** A release drawn as a flight-progress strip: change-class bar, title, conflict count. */
export function Strip({ release, conflicts, focused, draft, timeLabel, mark }: Props) {
  return (
    <div
      className="strip h-full"
      data-class={release.changeClass}
      data-conflict={conflicts.length > 0}
      data-focus={focused || undefined}
      data-draft={draft || undefined}
      data-chain={mark ? (mark.step ? 'critical' : 'member') : undefined}
    >
      <span className="strip-bar" aria-hidden="true" />
      <span className="strip-body">
        {mark?.step && (
          <span className="chain-badge shrink-0" data-critical aria-hidden="true">
            {mark.step}
          </span>
        )}
        {timeLabel && <span className="strip-time shrink-0 tabular-nums text-ink-soft">{timeLabel}</span>}
        <span className="strip-title">{release.title}</span>
        {conflicts.length > 0 && (
          <span
            className="ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-alert px-1 text-[0.7rem] font-semibold text-white"
            aria-hidden="true"
          >
            {conflicts.length}
          </span>
        )}
      </span>
    </div>
  );
}
