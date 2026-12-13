import { PencilLine, Target } from 'lucide-react';
import Link from 'next/link';
import { startQuiz } from '@/app/quiz-actions';
import { SubmitButton } from '@/components/submit-button';
import { mastery, type Scored } from '@/lib/quiz';
import { requireUser } from '@/lib/supabase-server';

export const maxDuration = 60;

type Row = Scored & { quiz_id: string; created_at: string };

export default async function Quiz({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireUser();
  const [{ data, error: loadError }, { data: asked }] = await Promise.all([
    supabase.from('attempts').select('quiz_id, topic, marks, score, created_at').eq('group_id', id)
      .order('id', { ascending: false }).limit(300),
    supabase.from('past_questions').select('topic').eq('group_id', id).limit(1000),
  ]);
  const rows = (data ?? []) as Row[];
  const weak = mastery(rows);
  const suggestions = [...new Set((asked ?? []).map((a) => a.topic as string))].sort();
  const quizzes = [...new Map(rows.map((r) => [r.quiz_id, r])).values()].slice(0, 10);

  return (
    <>
      <h2 className="page-title">Test <em>yourself</em></h2>
      <p className="muted">Three written questions in your exam’s style. Only you can see your answers and scores.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {loadError && <p className="alert">Quizzes are not set up. Run supabase/phase4.sql in the Supabase SQL Editor.</p>}

      <form action={startQuiz} className="inline">
        <input type="hidden" name="groupId" value={id} />
        <input name="topic" list="topics" placeholder="Topic, e.g. Normalization" aria-label="Topic" maxLength={80} required autoComplete="off" />
        <datalist id="topics">{suggestions.map((t) => <option key={t} value={t} />)}</datalist>
        <SubmitButton pending="Writing…"><PencilLine size={15} /> Start</SubmitButton>
      </form>

      {weak.length > 0 && <h3 className="sub">Your topics, weakest first</h3>}
      <ul className="list">
        {weak.map((t) => (
          <li key={t.name} className="item">
            <span className="grow">
              <span className="title">{t.name}</span>
              <span className={`bar ${t.percent < 50 ? 'low' : ''}`} aria-hidden><span style={{ width: `${t.percent}%` }} /></span>
            </span>
            <strong>{t.percent}%</strong>
            <form action={startQuiz}>
              <input type="hidden" name="groupId" value={id} />
              <input type="hidden" name="topic" value={t.name} />
              <SubmitButton className="btn" pending="Writing…"><Target size={15} /> Practise</SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      {quizzes.length > 0 && <h3 className="sub">Recent quizzes</h3>}
      <ul className="list">
        {quizzes.map((q) => (
          <li key={q.quiz_id}>
            <Link href={`/groups/${id}/quiz/${q.quiz_id}`} className="item">
              <span className="title grow">{q.topic}</span>
              <span className="muted">
                {q.score === null ? 'Not marked yet' : 'Marked'} · {new Date(q.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
