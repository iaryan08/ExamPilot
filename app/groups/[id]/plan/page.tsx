import { CalendarDays, CircleCheck, MessageCircleQuestion, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { savePlan } from '@/app/plan-actions';
import { startQuiz } from '@/app/quiz-actions';
import { askQuestion } from '@/app/study-actions';
import { SubmitButton } from '@/components/submit-button';
import { addDays, dateKey, daysBetween, prioritise, schedule, SESSION_MINUTES, type Candidate } from '@/lib/plan';
import { mastery, type Scored } from '@/lib/quiz';
import { requireUser } from '@/lib/supabase-server';
import { rankTopics, type Asked } from '@/lib/topics';

export const maxDuration = 60;

const SHOWN_DAYS = 14;
const label = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export default async function Plan({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const [{ data: plan, error: loadError }, { data: asked }, { data: attempts }] = await Promise.all([
    supabase.from('study_plans').select('exam_date, minutes').eq('group_id', id).eq('user_id', user.id).maybeSingle(),
    supabase.from('past_questions').select('document_id, topic, question, marks, page').eq('group_id', id).limit(1000),
    supabase.from('attempts').select('topic, marks, score, created_at').eq('group_id', id)
      .order('id', { ascending: false }).limit(300),
  ]);

  // Topics come from past papers, plus anything you have been quizzed on.
  const past = (asked ?? []) as Asked[];
  const totalPapers = new Set(past.map((q) => q.document_id)).size;
  const mine = mastery((attempts ?? []) as Scored[]);
  const scores = new Map(mine.map((m) => [m.name.toLowerCase(), m.percent]));
  const candidates: Candidate[] = rankTopics(past).map((t) => ({
    name: t.name, papers: t.papers, marks: t.marks, mastery: scores.get(t.name.toLowerCase()) ?? null,
  }));
  const known = new Set(candidates.map((c) => c.name.toLowerCase()));
  for (const m of mine) {
    if (!known.has(m.name.toLowerCase())) candidates.push({ name: m.name, papers: 0, marks: 0, mastery: m.percent });
  }

  const today = dateKey(new Date());
  const left = plan ? daysBetween(today, plan.exam_date) : null;
  const days = left !== null && left >= 0
    ? schedule(prioritise(candidates, totalPapers), Math.min(Math.max(left, 1), SHOWN_DAYS), Math.floor(plan!.minutes / SESSION_MINUTES))
    : [];
  const doneToday = new Set((attempts ?? [])
    .filter((a) => a.score !== null && dateKey(new Date(a.created_at)) === today)
    .map((a) => (a.topic as string).toLowerCase()));

  return (
    <>
      <h2 className="page-title">Your <em>plan</em></h2>
      <p className="muted">
        Topics that are asked often, carry more marks and are weak for you come first. Only you can see it.
      </p>
      {error && <p className="alert" role="alert">{error}</p>}
      {loadError && <p className="alert">Plans are not set up. Run supabase/phase5.sql in the Supabase SQL Editor.</p>}

      <form action={savePlan} className="plan-form">
        <input type="hidden" name="groupId" value={id} />
        <label>Exam date<input type="date" name="examDate" min={today} defaultValue={plan?.exam_date ?? ''} required /></label>
        <label>Time a day
          <select name="minutes" defaultValue={plan?.minutes ?? 60}>
            {[30, 60, 90, 120, 180, 240].map((m) => (
              <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`}</option>
            ))}
          </select>
        </label>
        <SubmitButton pending="Saving…"><CalendarDays size={15} /> {plan ? 'Update' : 'Make my plan'}</SubmitButton>
      </form>

      {left !== null && left < 0 && <p className="empty">That exam date has passed. Set the next one.</p>}
      {plan && left !== null && left >= 0 && candidates.length === 0 && (
        <p className="empty">
          Nothing to plan from yet. <Link href={`/groups/${id}/topics`}>Read a past paper</Link> or{' '}
          <Link href={`/groups/${id}/quiz`}>take a quiz</Link>.
        </p>
      )}

      {candidates.length > 0 && days.length > 0 && (
        <>
          <p className="countdown">
            {left === 0 ? <strong>Your exam is today. Good luck.</strong>
              : <><strong>{left} {left === 1 ? 'day' : 'days'}</strong> to go</>}
          </p>
          <h3 className="sub">Today</h3>
          <ul className="list">
            {days[0].map((t) => {
              const done = doneToday.has(t.name.toLowerCase());
              return (
                <li key={t.name} className={`item ${done ? 'done' : ''}`}>
                  <span className="grow">
                    <span className="title">{t.name}</span>
                    <span className="muted block">
                      {[
                        t.papers ? `asked in ${t.papers} of ${totalPapers} papers` : '',
                        t.marks ? `${t.marks} marks` : '',
                        t.mastery === null ? 'not tested yet' : `you: ${t.mastery}%`,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {done && <span className="tick"><CircleCheck size={16} /> Quizzed today</span>}
                  <span className="actions">
                    <form action={askQuestion}>
                      <input type="hidden" name="groupId" value={id} />
                      <input type="hidden" name="question" value={`Explain ${t.name} with the key points to write in an exam`} />
                      <SubmitButton className="btn" pending="Thinking…"><MessageCircleQuestion size={15} /> Learn</SubmitButton>
                    </form>
                    <form action={startQuiz}>
                      <input type="hidden" name="groupId" value={id} />
                      <input type="hidden" name="topic" value={t.name} />
                      <SubmitButton pending="Writing…"><SquarePen size={15} /> Quiz me</SubmitButton>
                    </form>
                  </span>
                </li>
              );
            })}
          </ul>

          {days.length > 1 && <h3 className="sub">Coming up</h3>}
          <ol className="days">
            {days.slice(1).map((day, i) => (
              <li key={i}>
                <time dateTime={addDays(today, i + 1)}>{label(addDays(today, i + 1))}</time>
                <span>{day.map((t) => t.name).join(', ')}</span>
              </li>
            ))}
          </ol>
          {left! > SHOWN_DAYS && <p className="muted">Showing the next {SHOWN_DAYS} days.</p>}
        </>
      )}
    </>
  );
}
