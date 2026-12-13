import { createAi } from './ai';
import { savedKey } from './key-store';

export const sharedKey = process.env.GEMINI_API_KEY ?? '';
export const NO_KEY = 'Add your Gemini API key first (“API key” at the top).';

/** The AI client for this person: their own key if this browser has one, otherwise the app's shared one. */
export async function aiFor(userId: string) {
  const key = (await savedKey(userId))?.key || sharedKey;
  return key ? createAi(key) : null;
}
