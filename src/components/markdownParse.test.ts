import { describe, expect, it } from 'vitest';
import guide from '../../docs/USER-GUIDE.md?raw';
import { headingId, parseMarkdown } from './markdownParse';

describe('guide markdown', () => {
  it('reads headings, paragraphs, lists, tables and quotes', () => {
    const blocks = parseMarkdown(['# Title', '', 'One', 'two.', '', '- a', '  more', '- b', '', '1. x', '2. y', '', '| H1 | H2 |', '| --- | --- |', '| c | d |', '', '> note', '> more'].join('\n'));
    expect(blocks).toEqual([
      { type: 'heading', level: 1, text: 'Title', id: 'guide-title' },
      { type: 'paragraph', text: 'One two.' },
      { type: 'list', ordered: false, items: ['a more', 'b'] },
      { type: 'list', ordered: true, items: ['x', 'y'] },
      { type: 'table', header: ['H1', 'H2'], rows: [['c', 'd']] },
      { type: 'quote', text: 'note more' },
    ]);
  });

  it('makes stable, unique anchors for the sections of the real guide', () => {
    expect(headingId('The **five** rules')).toBe('guide-the-five-rules');
    const sections = parseMarkdown(guide).flatMap((b) => (b.type === 'heading' && b.level === 2 ? [b.id] : []));
    expect(sections.length).toBeGreaterThanOrEqual(12);
    expect(new Set(sections).size).toBe(sections.length);
    expect(sections).toContain('guide-limitations');
  });

  it('the guide uses only syntax the reader understands', () => {
    // Anything unsupported would show up as stray symbols in a paragraph.
    for (const b of parseMarkdown(guide)) {
      if (b.type === 'paragraph') expect(b.text).not.toMatch(/^(#{4,}|```|---|\d+\)|<)/);
      if (b.type === 'table') for (const row of b.rows) expect(row).toHaveLength(b.header.length);
    }
  });
});
