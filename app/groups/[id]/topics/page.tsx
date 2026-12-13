import { ClipboardList, MessageCircleQuestion, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { startQuiz } from '@/app/quiz-actions';
import { askQuestion } from '@/app/study-actions';
import { SubmitButton } from '@/components/submit-button';
import { mastery, type Scored } from '@/lib/quiz';
import { requireUser } from '@/lib/supabase-server';
import { rankTopics, type Asked } from '@/lib/topics';
import { AnalyseButton } from './analyse-button';

export const maxDuration = 60;

export default async function Topics({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const [{ data: papers }, { data: rows, error }, { data: me }] = await Promise.all([
    supabase.from('documents').select('*').eq('group_id', id).eq('kind', 'past_paper').order('created_at'),
    supabase.from('past_questions').select('document_id, topic, question, marks, page').eq('group_id', id).order('id').limit(1000),
    supabase.from('group_members').select('role').eq('group_id', id).eq('user_id', user.id).maybeSingle(),
  ]);
  const { data: attempts } = await supabase.from('attempts').select('topic, marks, score')
    .eq('group_id', id).order('id', { ascending: false }).limit(300);
  const mine = new Map(mastery((attempts ?? []) as Scored[]).map((m) => [m.name.toLowerCase(), m.percent]));
  const topics = rankTopics((rows ?? []) as Asked[]);
  const titles = new Map((papers ?? []).map((p) => [p.id as string, p.title as string]));
  const read = new Set((rows ?? []).map((r) => r.document_id)).size;

  return (
    <>
      <h2 className="page-title">What gets <em>asked</em></h2>
      <p className="muted">Topics from your past papers, most frequent first. It is a guide to priorities, not a prediction.</p>
      {error && <p className="alert">Topics are not set up. Run supabase/phase3.sql in the Supabase SQL Editor.</p>}

      <h3 className="sub">Past papers</h3>
      <ul className="list">
        {papers?.map((p) => (
          <li key={p.id} className="item">
            <span className="badge past_paper"><ClipboardList size={18} /></span>
            <span className="grow">
              <a className="title" href={`/documents/${p.id}`}>{p.title}</a>
              <span className="muted block">{p.analysed_at ? 'Read' : 'Not read yet'}</span>
            </span>
            {(p.uploaded_by === user.id || me?.role === 'admin') && <AnalyseButton documentId={p.id} again={!!p.analysed_at} />}
          </li>
        ))}
        {papers?.length === 0 && (
          <li className="empty">
            No past papers yet. <Link href={`/groups/${id}/material`}>Upload one</Link> and choose “Past paper” as its type.
          </li>
        )}
      </ul>

      {topics.length > 0 && <h3 className="sub">Ranking from {read} {read === 1 ? 'paper' : 'papers'}</h3>}
      <ol className="ranking">
        {topics.map((t, i) => (
          <li key={t.name}>
            <details>
              <summary>
                <span className="rank">{i + 1}</span>
                <span className="grow">
                  <span className="title">{t.name}</span>
                  <span className="bar" aria-hidden><span style={{ width: `${(t.papers / read) * 100}%` }} /></span>
                </span>
                <span className="stats">
                  <strong>{t.papers} of {read}</strong>
                  <em>{t.marks > 0 ? `${t.marks} marks` : `${t.questions.length} asked`}</em>
                  {mine.has(t.name.toLowerCase()) && <em>you: {mine.get(t.name.toLowerCase())}%</em>}
                </span>
              </summary>
              <ul>
                {t.questions.map((q, n) => (
                  <li key={n}>
                    {q.question}
                    <em>
                      {titles.get(q.document_id)}{q.page ? `, p. ${q.page}` : ''}{q.marks !== null ? ` · ${q.marks} marks` : ''}
                    </em>
                  </li>
                ))}
              </ul>
              <div className="topic-actions">
              <form action={startQuiz}>
                <input type="hidden" name="groupId" value={id} />
                <input type="hidden" name="topic" value={t.name} />
                <SubmitButton pending="Writing…"><SquarePen size={15} /> Quiz me</SubmitButton>
              </form>
              <form action={askQuestion}>
                <input type="hidden" name="groupId" value={id} />
                <input type="hidden" name="question" value={`Explain ${t.name} with the key points to write in an exam`} />
                <SubmitButton className="btn" pending="Thinking…"><MessageCircleQuestion size={15} /> Teach me this</SubmitButton>
              </form>
              </div>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
}
