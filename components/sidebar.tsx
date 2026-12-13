'use client';

import { ArrowLeft, CalendarDays, ChartNoAxesColumn, Files, KeyRound, MessageSquare, PenLine, SquarePen, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CopyButton } from './copy-button';

export function Sidebar({ base, name, code, chats }: {
  base: string; name: string; code: string; chats: { id: string; title: string }[];
}) {
  const path = usePathname();
  const link = (href: string, label: string, Icon: typeof Files, extra = '') => (
    <Link key={href} href={href} className={`nav ${extra} ${path === href ? 'active' : ''}`}
      aria-current={path === href ? 'page' : undefined}>
      <Icon size={16} /> <span>{label}</span>
    </Link>
  );
  return (
    <aside className="side">
      <Link href="/" className="back"><ArrowLeft size={15} /> All groups</Link>
      <p className="group-name">{name}</p>
      <nav aria-label="Group">
        {link(base, 'New chat', PenLine, 'new')}
        {link(`${base}/material`, 'Material', Files)}
        {link(`${base}/topics`, 'Topics', ChartNoAxesColumn)}
        {link(`${base}/quiz`, 'Quiz', SquarePen)}
        {link(`${base}/plan`, 'Plan', CalendarDays)}
        {link(`${base}/members`, 'Members', Users)}
      </nav>
      {chats.length > 0 && (
        <nav className="history" aria-label="Your chats">
          <span className="label">Your private chats</span>
          {chats.map((c) => link(`${base}/chats/${c.id}`, c.title, MessageSquare))}
        </nav>
      )}
      <div className="invite">
        <span><KeyRound size={14} /> Invite code</span>
        <CopyButton className="copy-invite" label="Copy invite code" text={code}><code>{code}</code></CopyButton>
      </div>
    </aside>
  );
}
