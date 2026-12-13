'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { extractText, getDocumentProxy } from 'unpdf';
import { coachPrompt, NOT_COVERED } from '@/lib/ai';
import { isContents, isOverview } from '@/lib/citations';
import { toPassages } from '@/lib/passages';
import { requireUser } from '@/lib/supabase-server';
import { parseQuestions } from '@/lib/topics';
import { aiFor, NO_KEY } from '@/lib/user-ai';

export type Source = { n: number; title: string; page: number | null; documentId: string; text: string };

type Hit = { document_id: string; title: string; page: number | null; content: string };

/** The first passages of the newest files, shared out so six fit. */
async function openings(supabase: Awaited<ReturnType<typeof requireUser>>['supabase'], groupId: string) {
  const { data: docs } = await supabase.from('documents').select('id, title').eq('group_id', groupId)
    .not('indexed_at', 'is', null).order('created_at', { ascending: false }).limit(3);
  const each = Math.ceil(6 / (docs?.length || 1));
  const lists = await Promise.all((docs ?? []).map(async (d) => {
    const { data } = await supabase.from('chunks').select('page, content').eq('document_id', d.id)
      .order('ordinal').limit(each + 6);
    return (data ?? []).filter((c) => !isContents(c.content)).slice(0, each)
      .map((c): Hit => ({ document_id: d.id, title: d.title, page: c.page, content: c.content }));
  }));
  return lists.flat();
}

/** Reads a stored file, splits it into passages and saves them for search. */
export async function prepareDocument(documentId: string): Promise<string> {
  const { supabase, user } = await requireUser();
  const { data: doc } = await supabase
    .from('documents').select('id, group_id, title, storage_path').eq('id', documentId).maybeSingle();
  if (!doc) return 'That file no longer exists.';
  const { data: file } = await supabase.storage.from('materials').download(doc.storage_path);
  if (!file) return 'Could not read the file from storage.';

  let pages: { page: number | null; text: string }[];
  try {
    if (doc.storage_path.endsWith('.pdf')) {
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      const { text } = await extractText(pdf, { mergePages: false });
      pages = text.map((t, i) => ({ page: i + 1, text: t }));
    } else {
      pages = [{ page: null, text: await file.text() }];
    }
  } catch {
    return 'This file could not be read. Is it a valid, unlocked PDF?';
  }

  const passages = toPassages(pages);
  if (!passages.length) return 'No selectable text found. Scanned pages are not supported yet.';
  if (passages.length > 600) return 'This file is too long to search. Split it into smaller parts.';

  let vectors: number[][] = [];
  let note = '';
  const ai = await aiFor(user.id);
  if (ai) {
    try {
      vectors = await ai.embedPassages(doc.title, passages.map((p) => p.content));
    } catch (error) {
      note = ` Keyword search only, because ${(error as Error).message}.`;
    }
  }

  const { error } = await supabase.rpc('replace_passages', {
    doc: doc.id,
    passages: passages.map((p, i) => ({ ...p, embedding: vectors[i] ? JSON.stringify(vectors[i]) : null })),
  });
  if (error) {
    console.error('replace_passages failed', error);
    return 'Could not prepare the file. Only its uploader or an admin can, and supabase/phase2.sql must be run.';
  }
  revalidatePath(`/groups/${doc.group_id}`, 'layout');
  return `Ready to search.${note}`;
}

export async function askQuestion(form: FormData) {
  const { supabase, user } = await requireUser();
  const groupId = String(form.get('groupId') ?? '');
  const question = String(form.get('question') ?? '').trim().slice(0, 1000);
  let chatId = String(form.get('chatId') ?? '');
  const home = `/groups/${encodeURIComponent(groupId)}`;
  const failed = (path: string) => redirect(`${path}?error=${encodeURIComponent('Could not save your question.')}`);
  if (!question) redirect(chatId ? `${home}/chats/${encodeURIComponent(chatId)}` : home);

  let history: { role: string; content: string }[] = [];
  if (chatId) {
    // Row rules return the chat only to its owner.
    const { data: chat } = await supabase.from('chats').select('id').eq('id', chatId).eq('group_id', groupId).maybeSingle();
    if (!chat) redirect(home);
    const { data } = await supabase.from('messages').select('role, content').eq('chat_id', chatId)
      .order('id', { ascending: false }).limit(4);
    history = (data ?? []).reverse();
  } else {
    const { data, error } = await supabase.from('chats')
      .insert({ group_id: groupId, title: question.slice(0, 80) }).select('id').single();
    if (error) failed(home);
    chatId = data!.id;
  }
  const chatPath = `${home}/chats/${encodeURIComponent(chatId)}`;
  const { error: saveError } = await supabase.from('messages').insert({ chat_id: chatId, role: 'user', content: question });
  if (saveError) failed(chatPath);

  // A follow-up like "explain that more" also searches with the previous question.
  const previous = history.findLast((m) => m.role === 'user')?.content ?? '';
  const searchText = `${previous} ${question}`.trim();
  let vector: number[] | null = null;
  const ai = await aiFor(user.id);
  if (ai) {
    try { vector = await ai.embedQuestion(searchText); } catch { /* keyword search still works */ }
  }
  const { data: hits, error: searchError } = await supabase.rpc('search_chunks', {
    gid: groupId, query: searchText, query_embedding: vector ? JSON.stringify(vector) : null, match_count: 12,
  });

  let found: Hit[] = ((hits ?? []) as Hit[]).filter((h) => !isContents(h.content));
  if (!searchError && isOverview(question)) found = [...(await openings(supabase, groupId)), ...found];
  const sources: Source[] = found
    .filter((h, i) => found.findIndex((o) => o.content === h.content) === i)
    .slice(0, 6)
    .map((h, i) => ({ n: i + 1, title: h.title, page: h.page, documentId: h.document_id, text: h.content }));

  let reply: string;
  if (searchError) {
    console.error('search_chunks failed', searchError);
    reply = 'Search failed. Check that supabase/phase2.sql has been run.';
  } else if (!sources.length) {
    reply = "I couldn't find this in your group's material. Try other words, or add a file that covers it.";
  } else if (!ai) {
    reply = 'AI answers need an API key (“API key” at the top). These are the closest passages from your material.';
  } else {
    const prompt = coachPrompt(history, sources, question);
    try {
      reply = await ai.answer(prompt);
    } catch (error) {
      reply = `No AI answer, because ${(error as Error).message}. These are the closest passages.`;
    }
  }

  await supabase.from('messages').insert({ chat_id: chatId, role: 'assistant', content: reply.slice(0, 20000), sources: reply === NOT_COVERED ? [] : sources });
  revalidatePath(home, 'layout');
  redirect(chatPath);
}

export async function deleteChat(form: FormData) {
  const { supabase } = await requireUser();
  const home = `/groups/${encodeURIComponent(String(form.get('groupId') ?? ''))}`;
  await supabase.from('chats').delete().eq('id', String(form.get('chatId') ?? ''));
  revalidatePath(home, 'layout');
  redirect(home);
}

/** Has the AI list the questions of one past paper and saves them for ranking. */
export async function analysePaper(documentId: string): Promise<string> {
  const { supabase, user } = await requireUser();
  const ai = await aiFor(user.id);
  if (!ai) return NO_KEY;
  const { data: doc } = await supabase
    .from('documents').select('id, group_id, storage_path').eq('id', documentId).eq('kind', 'past_paper').maybeSingle();
  if (!doc) return 'That past paper no longer exists.';
  const { data: file } = await supabase.storage.from('materials').download(doc.storage_path);
  if (!file) return 'Could not read the file from storage.';
  const { data: known } = await supabase.from('past_questions').select('topic')
    .eq('group_id', doc.group_id).neq('document_id', doc.id);

  const paper = doc.storage_path.endsWith('.pdf')
    ? { inline_data: { mime_type: 'application/pdf', data: Buffer.from(await file.arrayBuffer()).toString('base64') } }
    : { text: await file.text() };
  let questions;
  try {
    questions = parseQuestions(await ai.listQuestions(paper, [...new Set((known ?? []).map((k) => k.topic as string))].slice(0, 100)));
  } catch (error) {
    console.error('analysePaper failed', error);
    const message = (error as Error).message;
    return `Could not read the paper${/limit|error \d/.test(message) ? `, because ${message}` : ''}. Try again.`;
  }
  if (!questions.length) return 'No questions were found in this file.';

  const { error } = await supabase.rpc('replace_questions', { doc: doc.id, questions });
  if (error) {
    console.error('replace_questions failed', error);
    return 'Could not save. Only the uploader or an admin can, and supabase/phase3.sql must be run.';
  }
  revalidatePath(`/groups/${doc.group_id}/topics`);
  return `Found ${questions.length} questions.`;
}
