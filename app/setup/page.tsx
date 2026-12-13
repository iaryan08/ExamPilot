import { redirect } from 'next/navigation';
import { configured } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function Setup() {
  if (configured) redirect('/');
  return (
    <>
      <h1>Connect Supabase</h1>
      <p>The app is running, but it has no database yet.</p>
      <ol>
        <li>Create a free project at supabase.com.</li>
        <li>Run <code>supabase/schema.sql</code> in its SQL Editor.</li>
        <li>Copy <code>.env.local.example</code> to <code>.env.local</code> and fill in both values.</li>
        <li>Restart <code>pnpm dev</code>.</li>
      </ol>
      <p className="muted">Full steps are in README.md.</p>
    </>
  );
}
