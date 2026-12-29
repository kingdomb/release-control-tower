import { ATTENTION_DAYS, type AttentionItem } from '../data/attention';
import type { Id } from '../domain/types';

interface Props {
  items: AttentionItem[];
  onOpenRelease: (id: Id) => void;
  onOpenMilestones: () => void;
}

const KIND: Record<AttentionItem['kind'], string> = { outcome: 'Outcome', review: 'Review', release: 'Release', milestone: 'Milestone' };

/**
 * One line at the top of the calendar saying how much needs looking at today. Opened, it lists
 * each thing with a button that goes to it. It is a summary of what the app already knows.
 */
export function AttentionBar({ items, onOpenRelease, onOpenMilestones }: Props) {
  const overdue = items.filter((i) => i.level === 'overdue').length;
  const soon = items.length - overdue;
  if (!items.length) {
    return (
      <section aria-label="Needs attention" className="no-print mb-3 rounded border border-rule bg-white px-3 py-2 text-sm">
        <p data-attention-total="0">
          <strong>Needs attention:</strong> nothing overdue, and nothing in the next {ATTENTION_DAYS} days that is not ready.
        </p>
      </section>
    );
  }
  return (
    <section aria-label="Needs attention" className="no-print mb-3 rounded border border-rule bg-white text-sm">
      <details>
        <summary className="disclosure flex min-h-[44px] cursor-pointer flex-wrap items-center px-3 py-2">
          <strong>Needs attention</strong>
          <span data-attention-total={items.length} className={`inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full px-2 font-semibold text-white ${overdue ? 'bg-alert' : 'bg-ink'}`}>
            {items.length}
          </span>
          <span className="text-ink-soft">
            {overdue} overdue · {soon} in the next {ATTENTION_DAYS} days
          </span>
        </summary>
        <ul className="divide-y divide-rule border-t border-rule" aria-label="Things that need attention">
          {items.map((i) => (
            <li key={i.id} data-attention={i.id} data-level={i.level} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span className={`rounded border px-1.5 py-0.5 text-xs font-semibold ${i.tone === 'bad' ? 'border-alert/50 bg-alert-tint text-alert' : 'border-amber/60 bg-amber-tint text-ink'}`}>
                {i.badge}
              </span>
              <span className="min-w-0 flex-1 basis-64">
                <span className="text-ink-soft">{KIND[i.kind]}: </span>
                <strong>{i.title}</strong>
                <span className="block text-ink-soft">{i.text}</span>
              </span>
              <button type="button" className="btn" onClick={() => (i.releaseId ? onOpenRelease(i.releaseId) : onOpenMilestones())}>
                {i.releaseId ? 'Open release' : 'Open milestones'}
                <span className="sr-only">for {i.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
