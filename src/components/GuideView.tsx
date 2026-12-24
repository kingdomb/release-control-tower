import { useMemo } from 'react';
import guide from '../../docs/USER-GUIDE.md?raw';
import { Markdown } from './Markdown';
import { parseMarkdown } from './markdownParse';

/**
 * The user guide as a page of the app. The text is docs/USER-GUIDE.md, bundled at build time,
 * so the guide in the repository and the guide in the app cannot drift apart.
 */
export function GuideView({ onClose }: { onClose: () => void }) {
  const sections = useMemo(() => parseMarkdown(guide).flatMap((b) => (b.type === 'heading' && b.level === 2 ? [b] : [])), []);
  return (
    <div className="min-h-dvh bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-rule bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-2">
          <button type="button" className="btn" onClick={onClose}>
            Back to calendar
          </button>
          <button type="button" className="btn ml-auto" onClick={() => window.print()}>
            Print guide
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-4xl px-4 py-6 text-[0.95rem] leading-relaxed print:px-0 print:py-0">
        <nav aria-label="Guide contents" className="no-print mb-6 rounded border border-rule bg-console p-3">
          <h2 className="font-cond text-lg font-semibold">Contents</h2>
          <ol className="mt-1 grid list-decimal gap-x-6 pl-6 sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-flex min-h-[32px] items-center text-approach underline underline-offset-2">
                  {s.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <Markdown source={guide} />
      </article>
    </div>
  );
}
