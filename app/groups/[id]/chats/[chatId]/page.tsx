import { Lock, Trash2 } from 'lucide-react';
import { notFound } from 'next/navigation';
import { deleteChat } from '@/app/study-actions';
import { AskForm } from '@/components/ask-form';
import { ChatView, type Message } from '@/components/chat-view';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';

export const maxDuration = 60;

export default async function Chat({ params, searchParams }: {
  params: Promise<{ id: string; chatId: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id, chatId } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireUser();
  const { data: chat } = await supabase.from('chats').select('title').eq('id', chatId).eq('group_id', id).maybeSingle();
  if (!chat) notFound();
  const { data: messages } = await supabase.from('messages').select('id, role, content, sources').eq('chat_id', chatId).order('id');

  const head = (
    <>
      <header className="chat-head">
        <span><strong>{chat.title}</strong> <em className="private"><Lock size={13} /> only you can see this</em></span>
        <form action={deleteChat}>
          <input type="hidden" name="groupId" value={id} />
          <input type="hidden" name="chatId" value={chatId} />
          <SubmitButton className="btn icon quiet" pending="…"><Trash2 size={16} aria-label="Delete chat" /></SubmitButton>
        </form>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
    </>
  );

  return (
    <ChatView key={chatId} messages={(messages ?? []) as Message[]} head={head}
      composer={<div className="composer"><AskForm groupId={id} chatId={chatId} /></div>} />
  );
}
