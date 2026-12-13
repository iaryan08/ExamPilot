import { isContents } from './citations.ts';

export type Passage = { page: number | null; content: string };

const SIZE = 1000;
const OVERLAP = 150;

/** Cuts each page into overlapping pieces, breaking between words where possible. */
export function toPassages(pages: { page: number | null; text: string }[]): Passage[] {
  const out: Passage[] = [];
  for (const { page, text } of pages) {
    const clean = text.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    let start = 0;
    while (start < clean.length) {
      let end = Math.min(start + SIZE, clean.length);
      if (end < clean.length) {
        const space = clean.lastIndexOf(' ', end);
        if (space > start + SIZE / 2) end = space;
      }
      const content = clean.slice(start, end).trim();
      if (content && !isContents(content)) out.push({ page, content });
      if (end >= clean.length) break;
      start = end - OVERLAP;
    }
  }
  return out;
}
