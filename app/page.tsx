import { BookMarked, ChevronRight, LogIn, Plus } from 'lucide-react';
import Link from 'next/link';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';
import { createGroup, joinGroup } from './actions';

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: groups, error: loadError } = await supabase.from('groups').select('id, name').order('created_at');
  const name = (user.user_metadata?.display_name as string) || user.email?.split('@')[0];

  return (
    <>
      <h1>Your study <em>shelf</em></h1>
      <p className="muted">Signed in as {name}.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {loadError && <p className="alert">Could not load groups. Has supabase/schema.sql been run?</p>}
      {!!groups?.length && (
        <ul className="list">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="item">
                <span className="with-icon title"><BookMarked size={18} /> {g.name}</span>
                <ChevronRight size={17} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {groups?.length === 0 && <p className="empty">No groups yet. Create one below, or join with a code.</p>}
      <div className="split">
        <section className="panel">
          <h2>Create a group</h2>
          <form action={createGroup} className="inline">
            <input name="name" placeholder="e.g. DBMS Sem 5" aria-label="Group name" maxLength={80} required />
            <SubmitButton pending="Creating…"><Plus size={15} /> Create</SubmitButton>
          </form>
        </section>
        <section className="panel">
          <h2>Join with a code</h2>
          <form action={joinGroup} className="inline">
            <input name="code" placeholder="Invite code" aria-label="Invite code" required />
            <SubmitButton className="btn" pending="Joining…"><LogIn size={15} /> Join</SubmitButton>
          </form>
        </section>
      </div>
    </>
  );
}
