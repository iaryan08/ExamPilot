'use server';

import { redirect } from 'next/navigation';
import { serverClient } from '@/lib/supabase-server';

const back = (key: 'error' | 'note', text: string, mode = '') => redirect(`/login?${mode}${key}=${encodeURIComponent(text)}`);

export async function authenticate(form: FormData) {
  const supabase = await serverClient();
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');

  if (form.get('intent') === 'signup') {
    const display_name = String(form.get('name') ?? '').trim();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name } },
    });
    if (error) back('error', error.message, 'mode=signup&');
    if (!data.session) back('note', 'Check your email to confirm your account, then sign in.');
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) back('error', error.message);
  }
  redirect('/');
}

export async function signOut() {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  redirect('/login');
}
