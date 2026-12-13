const LEADERS = /(?:\.[ \t]?){5,}/g;
const MARK = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

/** A table of contents matches many questions but explains nothing. */
export const isContents = (text: string) => (text.match(LEADERS)?.length ?? 0) >= 3;

/** Questions about a whole file need its opening pages, not a word match. */
export const isOverview = (question: string) =>
  /summar|overview|\b(this|the) (document|file|pdf|report|paper|notes?)\b.*\babout\b|\bwhat('s| is) (this|it) about\b|\babout (this|the) (document|file|pdf|report|paper|notes?)\b/i.test(question);

/** Undoes the line breaks a PDF puts in the middle of sentences. */
export const tidy = (text: string) => text.replace(LEADERS, ' ').replace(/\s+/g, ' ').trim();

export type Part = string | number[];

/**
 * Splits an answer at its [n] marks and renumbers them 1, 2, 3 in reading order.
 * `used` lists the original source numbers, in that new order.
 */
export function readCitations(answer: string, sourceNumbers: number[]) {
  const used: number[] = [];
  const parts: Part[] = [];
  let from = 0;
  for (const match of answer.matchAll(MARK)) {
    const numbers = match[1].split(',').map(Number).filter((n) => sourceNumbers.includes(n));
    if (!numbers.length) continue;
    parts.push(answer.slice(from, match.index).replace(/[ \t]+$/, ''));
    parts.push(numbers.map((n) => {
      if (!used.includes(n)) used.push(n);
      return used.indexOf(n) + 1;
    }));
    from = match.index + match[0].length;
  }
  parts.push(answer.slice(from));
  return { parts, used };
}

/** Removes the text that two neighbouring passages share. */
export function joinNeighbours(before: string, cited: string, after: string) {
  const overlap = (a: string, b: string) => {
    for (let n = Math.min(200, a.length, b.length); n > 20; n--) if (a.endsWith(b.slice(0, n))) return n;
    return 0;
  };
  return {
    before: tidy(before.slice(0, before.length - overlap(before, cited))),
    cited: tidy(cited),
    after: tidy(after.slice(overlap(cited, after))),
  };
}
