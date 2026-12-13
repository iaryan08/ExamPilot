import { KeyRound, NotebookPen } from 'lucide-react';
import type { Metadata } from 'next';
import { Fraunces, Lora } from 'next/font/google';
import Link from 'next/link';
import { SignOut } from '@/components/sign-out';
import { configured } from '@/lib/env';
import { serverClient } from '@/lib/supabase-server';
import './globals.css';

const display = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-display' });
const body = Lora({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'ExamPilot',
  description: 'Shared study material, private coaching',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const signedIn = configured && !!(await (await serverClient()).auth.getUser()).data.user;
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <header className="topbar">
          <Link href="/" className="brand"><NotebookPen size={19} /> Exam<em>Pilot</em></Link>
          {signedIn && (
            <span className="actions">
              <Link href="/settings" className="btn quiet"><KeyRound size={15} /> API key</Link>
              <SignOut />
            </span>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
