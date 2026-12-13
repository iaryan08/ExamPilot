export const SESSION_MINUTES = 30;

export type Candidate = { name: string; papers: number; marks: number; mastery: number | null };
export type Priority = Candidate & { priority: number };

/**
 * frequency × marks × weakness, each between 0 and 1. A topic never drops to zero,
 * so well-known topics still come back for revision.
 */
export function prioritise(topics: Candidate[], totalPapers: number): Priority[] {
  const mostMarks = Math.max(0, ...topics.map((t) => t.marks));
  return topics
    .map((t) => {
      const frequency = totalPapers ? Math.max(t.papers / totalPapers, 0.25) : 1;
      const marks = mostMarks ? Math.max(t.marks / mostMarks, 0.25) : 1;
      // Never tested counts as fairly weak.
      const weakness = t.mastery === null ? 0.75 : Math.max(1 - t.mastery / 100, 0.15);
      return { ...t, priority: frequency * marks * weakness };
    })
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
}

/** Fills each day with different topics. Every time a topic is picked, its next turn gets less urgent. */
export function schedule(topics: Priority[], days: number, perDay: number): Priority[][] {
  const times = new Map<string, number>();
  const urgency = (t: Priority) => t.priority / (1 + (times.get(t.name) ?? 0));
  return Array.from({ length: days }, () => {
    const day: Priority[] = [];
    while (day.length < Math.min(perDay, topics.length)) {
      let best: Priority | undefined;
      for (const t of topics) if (!day.includes(t) && (!best || urgency(t) > urgency(best))) best = t;
      day.push(best!);
      times.set(best!.name, (times.get(best!.name) ?? 0) + 1);
    }
    return day;
  });
}

/** The calendar date in India, as YYYY-MM-DD. */
export const dateKey = (when: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(when);

export const addDays = (key: string, n: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
