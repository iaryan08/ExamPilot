export type Question = { topic: string; question: string; marks: number | null; page: number | null };

/** Reads the AI's JSON and keeps only well-formed questions. Throws if it is not JSON. */
export function parseQuestions(reply: string): Question[] {
  const data: unknown = JSON.parse(reply.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  const list = Array.isArray(data) ? data : (data as { questions?: unknown })?.questions;
  if (!Array.isArray(list)) throw new Error('no question list');
  const out: Question[] = [];
  for (const item of list) {
    const topic = String(item?.topic ?? '').trim().slice(0, 80);
    const question = String(item?.question ?? '').trim().slice(0, 1000);
    if (!topic || !question) continue;
    const marks = typeof item.marks === 'number' && item.marks >= 0 && item.marks <= 100 ? item.marks : null;
    const page = Number.isInteger(item.page) && item.page > 0 && item.page < 10000 ? item.page : null;
    out.push({ topic, question, marks, page });
  }
  return out.slice(0, 200);
}

export type Asked = Question & { document_id: string };
export type Topic = { name: string; papers: number; marks: number; questions: Asked[] };

/** Most papers first, then most marks, then most questions. */
export function rankTopics(rows: Asked[]): Topic[] {
  const groups = new Map<string, Asked[]>();
  for (const row of rows) {
    const key = row.topic.toLowerCase().replace(/\s+/g, ' ');
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()]
    .map((questions) => ({
      name: questions[0].topic,
      papers: new Set(questions.map((q) => q.document_id)).size,
      marks: questions.reduce((sum, q) => sum + Number(q.marks ?? 0), 0),
      questions,
    }))
    .sort((a, b) => b.papers - a.papers || b.marks - a.marks || b.questions.length - a.questions.length
      || a.name.localeCompare(b.name));
}
