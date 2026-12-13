import { CircleCheck, Send } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { startQuiz, submitQuiz } from '@/app/quiz-actions';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';

export const maxDuration = 60;

export default async function TakeQuiz({ params, searchParams }: {
  params: Promise<{ id: string; quizId: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id, quizId } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireUser();
  const { data: rows } = await supabase.from('attempts').select('*').eq('quiz_id', quizId).eq('group_id', id).order('id');
  if (!rows?.length) notFound();

  const marked = rows.every((r) => r.score !== null);
  const got = rows.reduce((sum, r) => sum + Number(r.score ?? 0), 0);
  const total = rows.reduce((sum, r) => sum + r.marks, 0);

  return (
    <>
      <Link href={`/groups/${id}/quiz`} className="muted">← All quizzes</Link>
      <h2 className="page-title">{rows[0].topic}</h2>
      {marked && <p className="score"><CircleCheck size={22} /> You scored <strong>{got} of {total}</strong></p>}
      {error && <p className="alert" role="alert">{error}</p>}

      <form action={submitQuiz}>
        <input type="hidden" name="groupId" value={id} />
        <input type="hidden" name="quizId" value={quizId} />
        <ol className="quiz">
          {rows.map((r, i) => (
            <li key={r.id}>
              <p className="ask-line"><span className="rank">{i + 1}</span><span className="grow">{r.question}</span>
                <em>{marked ? `${Number(r.score)} / ${r.marks}` : `${r.marks} marks`}</em></p>
              {marked ? (
                <>
                  <p className="yours">{r.answer || <em>Not answered</em>}</p>
                  <p className="feedback">{r.feedback}</p>
                  <details><summary>Model answer</summary><p>{r.model_answer}</p></details>
                </>
              ) : (
                <textarea name={`answer-${r.id}`} rows={5} maxLength={6000} defaultValue={r.answer ?? ''}
                  aria-label={`Answer to question ${i + 1}`} placeholder="Write your answer…" />
              )}
            </li>
          ))}
        </ol>
        {!marked && <SubmitButton pending="Marking… please wait"><Send size={15} /> Submit for marking</SubmitButton>}
      </form>

      {marked && (
        <form action={startQuiz}>
          <input type="hidden" name="groupId" value={id} />
          <input type="hidden" name="topic" value={rows[0].topic} />
          <SubmitButton pending="Writing…">Try {rows[0].topic} again</SubmitButton>
        </form>
      )}
    </>
  );
}
