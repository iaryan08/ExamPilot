import { KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { SubmitButton } from '@/components/submit-button';
import { savedKey, SECRET } from '@/lib/key-store';
import { requireUser } from '@/lib/supabase-server';
import { sharedKey } from '@/lib/user-ai';
import { removeKey, saveKey } from './actions';

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string; note?: string }> }) {
  const { error, note } = await searchParams;
  const { user } = await requireUser();
  // Only the date reaches the page. The key itself is never sent back.
  const savedAt = (await savedKey(user.id))?.savedAt;

  return (
    <div className="narrow">
      <h2 className="page-title">Your <em>API key</em></h2>
      <p className="muted">
        With your own Gemini key, your questions and quizzes use your free limit. It stays in this browser only,
        encrypted, and is not saved in the database.{' '}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a free key</a>.
      </p>
      {error && <p className="alert" role="alert">{error}</p>}
      {note && <p className="notice" role="status">{note}</p>}
      {!SECRET && <p className="alert">Add KEY_ENCRYPTION_SECRET to .env.local to let people save keys.</p>}

      {savedAt ? (
        <p className="item">
          <ShieldCheck size={20} />
          <span className="grow">
            <span className="title">Your key is saved</span>
            <span className="muted block">
              Added {savedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}.
              It cannot be viewed.
            </span>
          </span>
        </p>
      ) : (
        <p className="empty">{sharedKey ? 'You are using the app’s shared key.' : 'No key yet, so AI answers are off for you.'}</p>
      )}

      <form action={saveKey} className="stack">
        <label>
          {savedAt ? 'Replace it with a new key' : 'Gemini API key'}
          <input name="apiKey" type="password" autoComplete="off" spellCheck={false} required maxLength={200} />
        </label>
        <SubmitButton pending="Checking…"><KeyRound size={15} /> {savedAt ? 'Replace key' : 'Save key'}</SubmitButton>
      </form>
      {savedAt && (
        <form action={removeKey}>
          <SubmitButton className="btn quiet" pending="Removing…"><Trash2 size={15} /> Remove my key</SubmitButton>
        </form>
      )}
    </div>
  );
}
