import { Crown, DoorOpen, User, UserMinus } from 'lucide-react';
import { leaveGroup, removeMember } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';

export default async function Members({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: members } = await supabase
    .from('group_members').select('user_id, role, profiles(display_name)').eq('group_id', id).order('joined_at');
  const isAdmin = members?.some((m) => m.user_id === user.id && m.role === 'admin') ?? false;
  const nameOf = (p: unknown) => (p as { display_name?: string } | null)?.display_name ?? 'Member';

  return (
    <>
      <h2 className="page-title">Study <em>circle</em></h2>
      {error && <p className="alert" role="alert">{error}</p>}
      <ul className="list">
        {members?.map((m) => (
          <li key={m.user_id} className="item">
            <span className="with-icon">{m.role === 'admin' ? <Crown size={17} /> : <User size={17} />}
              <span className="title">{nameOf(m.profiles)}{m.user_id === user.id && ' (you)'}</span>
            </span>
            <span className="actions">
              <span className="chip">{m.role}</span>
              {isAdmin && m.user_id !== user.id && (
                <form action={removeMember}>
                  <input type="hidden" name="groupId" value={id} />
                  <input type="hidden" name="userId" value={m.user_id} />
                  <SubmitButton className="btn quiet" pending="Removing…"><UserMinus size={15} /> Remove</SubmitButton>
                </form>
              )}
            </span>
          </li>
        ))}
      </ul>
      <form action={leaveGroup}>
        <input type="hidden" name="groupId" value={id} />
        <SubmitButton className="btn quiet" pending="Leaving…"><DoorOpen size={15} /> Leave group</SubmitButton>
      </form>
    </>
  );
}
