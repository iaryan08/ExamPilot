'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Ai } from '@/lib/ai';
import { isContents } from '@/lib/citations';
import { parseGrades, parseQuiz } from '@/lib/quiz';
import { requireUser } from '@/lib/supabase-server';
import { aiFor, NO_KEY } from '@/lib/user-ai';

type Db = Awaited<ReturnType<typeof requireUser>>['supabase'];
const COUNT = 3;

async function passagesFor(supabase: Db, ai: Ai, groupId: string, topic: string) {
  let vector: number[] | null = null;
  try { vector = await ai.embedQuestion(topic); } catch { /* keyword search still works */ }
  const { data } = await supabase.rpc('search_chunks', {
    gid: groupId, query: topic, query_embedding: vector ? JSON.stringify(vector) : null, match_count: 12,
  });
  return ((data ?? []) as { title: string; page: number | null; content: string }[])
    .filter((h) => !isContents(h.content)).slice(0, 8)
    .map((h) => `(${h.title}${h.page ? `, page ${h.page}` : ''})\n${h.content}`).join('\n\n');
}

export async function startQuiz(form: FormData) {
  const { supabase, user } = await requireUser();
  const groupId = String(form.get('groupId') ?? '');
  const topic = String(form.get('topic') ?? '').trim().slice(0, 80);
  const home = `/groups/${encodeURIComponent(groupId)}/quiz`;
  const fail = (message: string): never => redirect(`${home}?error=${encodeURIComponent(message)}`);
  if (!topic) fail('Type a topic first.');
  const ai = await aiFor(user.id);
  if (!ai) return fail(NO_KEY);

  const passages = await passagesFor(supabase, ai, groupId, topic);
  if (!passages) fail(`Nothing about "${topic}" was found in your group's material.`);
  const { data: past } = await supabase.from('past_questions').select('question, marks')
    .eq('group_id', groupId).ilike('topic', topic.replace(/[\\%_]/g, '\\$&')).limit(5);

  let questions: ReturnType<typeof parseQuiz> = [];
  try {
    questions = parseQuiz(await ai.writeQuiz(topic, past ?? [], passages, COUNT), COUNT);
  } catch (error) {
    console.error('startQuiz failed', error);
  }
  if (!questions.length) fail('Could not write a quiz just now. The free AI limit may be used up.');

  const quizId = crypto.randomUUID();
  const { error } = await supabase.from('attempts')
    .insert(questions.map((q) => ({ ...q, quiz_id: quizId, group_id: groupId, topic })));
  if (error) {
    console.error('saving quiz failed', error);
    fail('Could not save the quiz. Has supabase/phase4.sql been run?');
  }
  redirect(`${home}/${quizId}`);
}

export async function submitQuiz(form: FormData) {
  const { supabase, user } = await requireUser();
  const groupId = String(form.get('groupId') ?? '');
  const quizId = String(form.get('quizId') ?? '');
  const path = `/groups/${encodeURIComponent(groupId)}/quiz/${encodeURIComponent(quizId)}`;
  const fail = (message: string): never => redirect(`${path}?error=${encodeURIComponent(message)}`);

  // Row rules return only your own quiz.
  const { data: rows } = await supabase.from('attempts')
    .select('id, topic, question, marks, model_answer, score').eq('quiz_id', quizId).eq('group_id', groupId).order('id');
  if (!rows?.length || rows.every((r) => r.score !== null)) redirect(path);

  const answers = rows.map((r) => String(form.get(`answer-${r.id}`) ?? '').trim().slice(0, 6000));
  // Save first, so nothing typed is lost if marking fails.
  await Promise.all(rows.map((r, i) => supabase.from('attempts').update({ answer: answers[i] }).eq('id', r.id)));
  const written = rows.map((r, i) => ({ ...r, answer: answers[i] })).filter((r) => r.answer);
  if (!written.length) fail('Write at least one answer.');
  const ai = await aiFor(user.id);
  if (!ai) return fail(`Your answers are saved. ${NO_KEY}`);

  let grades;
  try {
    const passages = await passagesFor(supabase, ai, groupId, rows[0].topic);
    grades = parseGrades(await ai.markAnswers(written, passages), written.map((r) => r.marks));
  } catch (error) {
    console.error('submitQuiz failed', error);
    fail('Your answers are saved, but marking failed. Try submitting again in a minute.');
  }

  await Promise.all(rows.map((r) => {
    const at = written.findIndex((w) => w.id === r.id);
    const grade = at >= 0 ? grades![at] : { score: 0, feedback: 'Not answered.' };
    return supabase.from('attempts').update(grade).eq('id', r.id);
  }));
  revalidatePath(`/groups/${groupId}`, 'layout');
  redirect(path);
}
