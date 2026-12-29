import type { ReactNode } from 'react';
import { parseMarkdown, type Block } from './markdownParse';

/**
 * Renders the subset of Markdown the user guide is written in (see markdownParse.ts), so the
 * file in docs/ and the page in the app are the same text. Raw HTML is never interpreted.
 */
export function Markdown({ source }: { source: string }) {
  return <>{parseMarkdown(source).map((b, i) => renderBlock(b, i))}</>;
}

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

/** Inline code, bold, italic and links. Everything else is plain text. */
function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="rounded bg-console px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{inline(part.slice(1, -1))}</em>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = link[2]!;
      const external = /^https?:\/\//.test(href);
      // Only web links and in-page anchors; anything else is shown as its text.
      if (!external && !href.startsWith('#')) return <span key={i}>{link[1]}</span>;
      // The guide's own headings carry a "guide-" prefix here, so "#bookings" (which is what works on GitHub) is pointed at it.
      const to = external || href.startsWith('#guide-') ? href : `#guide-${href.slice(1)}`;
      return (
        <a key={i} href={to} className="text-approach underline underline-offset-2" {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

function renderBlock(b: Block, key: number): ReactNode {
  switch (b.type) {
    case 'heading': {
      if (b.level === 1) {
        return (
          <h1 key={key} id={b.id} className="font-cond text-3xl font-semibold">
            {inline(b.text)}
          </h1>
        );
      }
      if (b.level === 2) {
        return (
          <h2 key={key} id={b.id} className="mt-8 scroll-mt-20 border-b border-rule pb-1 font-cond text-2xl font-semibold">
            {inline(b.text)}
          </h2>
        );
      }
      return (
        <h3 key={key} id={b.id} className="mt-5 scroll-mt-20 font-cond text-lg font-semibold">
          {inline(b.text)}
        </h3>
      );
    }
    case 'paragraph':
      return (
        <p key={key} className="mt-3">
          {inline(b.text)}
        </p>
      );
    case 'quote':
      return (
        <blockquote key={key} className="mt-3 rounded border border-amber/50 bg-amber-tint p-3">
          {inline(b.text)}
        </blockquote>
      );
    case 'list': {
      const items = b.items.map((item, i) => (
        <li key={i} className="pl-1">
          {inline(item)}
        </li>
      ));
      return b.ordered ? (
        <ol key={key} className="mt-3 list-decimal space-y-1.5 pl-6">
          {items}
        </ol>
      ) : (
        <ul key={key} className="mt-3 list-disc space-y-1.5 pl-6">
          {items}
        </ul>
      );
    }
    case 'table':
      return (
        <div key={key} className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink">
                {b.header.map((h, i) => (
                  <th key={i} scope="col" className="py-1.5 pr-3 font-semibold">
                    {inline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r} className="border-b border-rule align-top">
                  {row.map((cell, c) => (
                    <td key={c} className="py-1.5 pr-3">
                      {inline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
