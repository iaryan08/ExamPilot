import { BookOpenText, KeyRound, Lightbulb, ListTodo } from 'lucide-react';
import Link from 'next/link';
import { askQuestion } from '@/app/study-actions';
import { AskForm } from '@/components/ask-form';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';

export const maxDuration = 60;

const IDEAS = [
  { text: 'Summarise the newest notes', Icon: BookOpenText },
  { text: 'What are the key definitions?', Icon: KeyRound },
  { text: 'Which topics should I revise first?', Icon: ListTodo },
];

export default async function NewChat({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireUser();
  const [{ error: chatError }, { count }] = await Promise.all([
    supabase.from('chats').select('id').limit(1),
    supabase.from('documents').select('id', { count: 'exact', head: true }).eq('group_id', id).not('indexed_at', 'is', null),
  ]);

  return (
    <div className="welcome">
      {error && <p className="alert" role="alert">{error}</p>}
      {chatError && <p className="alert">Chats are not set up. Run supabase/phase2.sql in the Supabase SQL Editor.</p>}
      <Lightbulb size={32} className="mark" />
      <h2>What would you like to <em>understand</em>?</h2>
      <p className="muted">Answers come from your group’s files, with page numbers. Only you can see your chats.</p>
      <AskForm groupId={id} />
      {!chatError && !count ? (
        <p className="muted">No searchable files yet. <Link href={`/groups/${id}/material`}>Add or prepare material</Link>.</p>
      ) : (
        <div className="ideas">
          {IDEAS.map(({ text, Icon }) => (
            <form action={askQuestion} key={text}>
              <input type="hidden" name="groupId" value={id} />
              <input type="hidden" name="question" value={text} />
              <SubmitButton className="idea" pending="Thinking…"><Icon size={17} /> {text}</SubmitButton>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
