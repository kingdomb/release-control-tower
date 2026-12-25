import { useState } from 'react';
import { defaultSettings, type WorkingTime } from '../../domain/types';
import type { Part } from './TeamsTab';

const DAYS: [number, string][] = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
];
const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Whether spare time is counted round the clock or only in working hours, and what those hours are. */
export function WorkingTimeTab({ ds, timeZone, onCommit }: Part & { timeZone: string }) {
  const saved = (ds.settings ?? defaultSettings()).workingTime;
  const [wt, setWt] = useState<WorkingTime>(saved);
  const valid = wt.endHour > wt.startHour && (!wt.enabled || wt.days.length > 0);
  const changed = JSON.stringify(wt) !== JSON.stringify(saved);
  const toggle = (d: number) => setWt({ ...wt, days: wt.days.includes(d) ? wt.days.filter((x) => x !== d) : [...wt.days, d].sort() });

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onCommit({ ...ds, settings: { ...(ds.settings ?? defaultSettings()), workingTime: wt } }, wt.enabled ? 'Count spare time in working hours' : 'Count spare time round the clock');
      }}
    >
      <p className="text-ink-soft">
        Spare time is how much later a release could finish before its milestone is missed. By default it counts every hour, day and night. Turn
        this on to count only the hours people are at work: a release that finishes on Friday at 17:00 with a milestone on Monday at 10:00 then has
        1 hour of spare time, not 65.
      </p>
      <label className="flex min-h-[44px] items-center gap-2">
        <input type="checkbox" className="h-5 w-5" checked={wt.enabled} onChange={(e) => setWt({ ...wt, enabled: e.target.checked })} />
        Count spare time in working hours only
      </label>

      <fieldset disabled={!wt.enabled} className="space-y-3 rounded border border-rule p-3 disabled:opacity-60">
        <legend className="px-1 font-medium">Working hours</legend>
        <div role="group" aria-label="Working days" className="flex flex-wrap gap-x-4 gap-y-1">
          {DAYS.map(([d, label]) => (
            <label key={d} className="flex min-h-[44px] items-center gap-1.5">
              <input type="checkbox" className="h-5 w-5" checked={wt.days.includes(d)} onChange={() => toggle(d)} />
              {label}
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="wt-from">
              Work begins at
            </label>
            <select id="wt-from" className="field" value={wt.startHour} onChange={(e) => setWt({ ...wt, startHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {hour(h)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="wt-to">
              Work finishes at
            </label>
            <select id="wt-to" className="field" value={wt.endHour} onChange={(e) => setWt({ ...wt, endHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h}>
                  {hour(h)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-ink-soft">Hours are in your time zone ({timeZone.replace(/_/g, ' ')}). Public holidays are not known to the app and count as working days.</p>
      </fieldset>
      {!valid && <p className="text-alert">Choose at least one working day, and a finish time after the begin time.</p>}
      <button type="submit" className="btn btn-primary" disabled={!valid || !changed}>
        Save working time
      </button>
      {!changed && <p className="text-xs text-ink-soft">Saved. Milestones, release details, the what-if box and the CAB agenda all use this setting.</p>}
    </form>
  );
}
