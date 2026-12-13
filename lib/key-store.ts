// A person's own API key lives only in their browser: an encrypted, httpOnly cookie
// that page scripts cannot read. It is never written to the database. Server side only.
import { cookies } from 'next/headers';
import { decryptKey, encryptKey } from './keys';

export const SECRET = process.env.KEY_ENCRYPTION_SECRET ?? '';
const nameFor = (userId: string) => `ep_ai_${userId}`;

export async function savedKey(userId: string): Promise<{ key: string; savedAt: Date } | null> {
  const [time, stored] = (await cookies()).get(nameFor(userId))?.value.split('~') ?? [];
  const key = SECRET && stored ? decryptKey(stored, userId, SECRET) : null;
  return key ? { key, savedAt: new Date(Number(time)) } : null;
}

export async function storeKey(userId: string, apiKey: string) {
  (await cookies()).set(nameFor(userId), `${Date.now()}~${encryptKey(apiKey, userId, SECRET)}`, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 400 * 24 * 60 * 60,
  });
}

export async function forgetKey(userId: string) {
  (await cookies()).delete(nameFor(userId));
}
