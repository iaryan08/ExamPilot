'use server';

import { redirect } from 'next/navigation';
import { checkKey } from '@/lib/ai';
import { forgetKey, SECRET, storeKey } from '@/lib/key-store';
import { requireUser } from '@/lib/supabase-server';

// The key itself must never appear in a URL, a log or a message.
const back = (kind: 'error' | 'note', text: string): never => redirect(`/settings?${kind}=${encodeURIComponent(text)}`);

export async function saveKey(form: FormData) {
  const { user } = await requireUser();
  const apiKey = String(form.get('apiKey') ?? '').trim();
  if (!SECRET) back('error', 'The server has no KEY_ENCRYPTION_SECRET, so keys cannot be saved.');
  if (!/^[A-Za-z0-9._-]{20,200}$/.test(apiKey)) back('error', 'That does not look like a Gemini API key.');
  const problem = await checkKey(apiKey);
  if (problem) back('error', problem);
  await storeKey(user.id, apiKey);
  back('note', 'Key saved in this browser. It will not be shown again.');
}

export async function removeKey() {
  const { user } = await requireUser();
  await forgetKey(user.id);
  back('note', 'Your key was removed from this browser.');
}
