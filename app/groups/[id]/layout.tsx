import { notFound } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { requireUser } from '@/lib/supabase-server';

export default async function GroupLayout({ children, params }: {
  children: React.ReactNode; params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireUser();
  // Database rules return nothing for groups you are not in, and only your own chats.
  const [{ data: group }, { data: chats }] = await Promise.all([
    supabase.from('groups').select('name, invite_code').eq('id', id).maybeSingle(),
    supabase.from('chats').select('id, title').eq('group_id', id).order('created_at', { ascending: false }).limit(30),
  ]);
  if (!group) notFound();

  return (
    <div className="shell">
      <Sidebar base={`/groups/${id}`} name={group.name} code={group.invite_code} chats={chats ?? []} />
      <section className="content">{children}</section>
    </div>
  );
}
