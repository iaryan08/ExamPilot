export type NewQuestion = { question: string; marks: number; model_answer: string };
export type Grade = { score: number; feedback: string };

function list(reply: string): Record<string, unknown>[] {
  const data: unknown = JSON.parse(reply.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  if (!Array.isArray(data)) throw new Error('no list');
  return data.map((item) => (item && typeof item === 'object' ? item : {}) as Record<string, unknown>);
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function parseQuiz(reply: string, count: number): NewQuestion[] {
  return list(reply)
    .map((q) => ({
      question: text(q.question, 1000),
      marks: Math.min(20, Math.max(1, Math.round(Number(q.marks) || 5))),
      model_answer: text(q.model_answer, 4000),
    }))
    .filter((q) => q.question && q.model_answer)
    .slice(0, count);
}

/** One grade per question, in order, with the score kept between 0 and that question's marks. */
export function parseGrades(reply: string, marks: number[]): Grade[] {
  const items = list(reply);
  if (items.length !== marks.length) throw new Error('wrong number of grades');
  return items.map((g, i) => {
    const score = Number(g.score);
    if (!Number.isFinite(score)) throw new Error('grade without a score');
    return { score: Math.round(Math.min(marks[i], Math.max(0, score)) * 2) / 2, feedback: text(g.feedback, 2000) };
  });
}

export type Scored = { topic: string; marks: number; score: number | null };

/** Share of marks earned per topic over its latest answers. `rows` must be newest first. */
export function mastery(rows: Scored[], latest = 6) {
  const topics = new Map<string, { name: string; got: number; of: number; answers: number }>();
  for (const row of rows) {
    if (row.score === null) continue;
    const key = row.topic.toLowerCase();
    const t = topics.get(key) ?? { name: row.topic, got: 0, of: 0, answers: 0 };
    if (t.answers < latest) {
      t.got += Number(row.score);
      t.of += row.marks;
      t.answers++;
    }
    topics.set(key, t);
  }
  return [...topics.values()]
    .map((t) => ({ name: t.name, percent: Math.round((t.got / t.of) * 100), answers: t.answers }))
    .sort((a, b) => a.percent - b.percent || a.name.localeCompare(b.name));
}
