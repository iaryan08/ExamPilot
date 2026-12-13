import { NotebookPen } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SubmitButton } from '@/components/submit-button';
import { configured } from '@/lib/env';
import { authenticate } from './actions';

export default async function Login({ searchParams }: {
  searchParams: Promise<{ mode?: string; error?: string; note?: string }>;
}) {
  if (!configured) redirect('/setup');
  const { mode, error, note } = await searchParams;
  const signup = mode === 'signup';
  return (
    <div className="auth">
      <NotebookPen size={34} className="mark" />
      <h1>Study together, <em>learn privately</em></h1>
      <p className="muted">Your group shares the notes. Your questions stay yours.</p>
      <nav className="tabs" aria-label="Sign in or create an account">
        <Link href="/login" aria-current={signup ? undefined : 'page'}>Sign in</Link>
        <Link href="/login?mode=signup" aria-current={signup ? 'page' : undefined}>Create account</Link>
      </nav>
      {error && <p className="alert" role="alert">{error}</p>}
      {note && <p className="notice" role="status">{note}</p>}
      <form action={authenticate} className="stack" key={signup ? 'signup' : 'signin'}>
        <input type="hidden" name="intent" value={signup ? 'signup' : 'signin'} />
        {signup && <label>Your name<input name="name" maxLength={60} autoComplete="name" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Password
          <input name="password" type="password" minLength={8} autoComplete={signup ? 'new-password' : 'current-password'} required />
        </label>
        {signup && <p className="muted hint">At least 8 characters.</p>}
        <SubmitButton pending={signup ? 'Creating…' : 'Signing in…'}>{signup ? 'Create account' : 'Sign in'}</SubmitButton>
      </form>
    </div>
  );
}
