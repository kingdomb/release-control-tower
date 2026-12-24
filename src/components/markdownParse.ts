/**
 * A small Markdown reader for the user guide. It understands exactly what the guide uses:
 * headings (#, ##, ###), paragraphs, bullet and numbered lists (one level), tables, and
 * block quotes. Inline formatting is handled by the renderer.
 */
export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; header: string[]; rows: string[][] };

export const headingId = (text: string) =>
  `guide-${text
    .toLowerCase()
    .replace(/[`*]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

const BULLET = /^[-*] +/;
const NUMBER = /^\d+\. +/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  // Lines that continue the current block: not blank and not the start of another kind of block.
  const continues = (line: string | undefined) =>
    line !== undefined && line.trim() !== '' && !/^(#{1,3} |\||> ?)/.test(line) && !BULLET.test(line) && !NUMBER.test(line);

  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const heading = /^(#{1,3}) +(.*)$/.exec(line);
    if (heading) {
      const text = heading[2]!.trim();
      blocks.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3, text, id: headingId(text) });
      i += 1;
      continue;
    }
    if (line.startsWith('|')) {
      const table: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('|')) table.push(lines[i++]!);
      // The second line of a table is the |---|---| rule.
      const body = table.filter((_, n) => n !== 1);
      blocks.push({ type: 'table', header: cells(body[0]!), rows: body.slice(1).map(cells) });
      continue;
    }
    if (line.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('>')) quote.push(lines[i++]!.replace(/^> ?/, ''));
      blocks.push({ type: 'quote', text: quote.join(' ') });
      continue;
    }
    if (BULLET.test(line) || NUMBER.test(line)) {
      const ordered = NUMBER.test(line);
      const marker = ordered ? NUMBER : BULLET;
      const items: string[] = [];
      while (i < lines.length && marker.test(lines[i]!)) {
        let item = lines[i++]!.replace(marker, '');
        // Indented lines belong to the item above them.
        while (i < lines.length && /^ {2,}\S/.test(lines[i]!)) item += ` ${lines[i++]!.trim()}`;
        items.push(item);
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    const para: string[] = [line.trim()];
    i += 1;
    while (continues(lines[i])) para.push(lines[i++]!.trim());
    blocks.push({ type: 'paragraph', text: para.join(' ') });
  }
  return blocks;
}
