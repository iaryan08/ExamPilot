'use client';

import { ScanSearch } from 'lucide-react';
import { useState, useTransition } from 'react';
import { analysePaper } from '@/app/study-actions';

export function AnalyseButton({ documentId, again }: { documentId: string; again: boolean }) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState('');
  return (
    <span className="actions">
      {message && <span className="muted" role="status">{message}</span>}
      <button className={again ? 'btn quiet' : 'btn primary'} disabled={busy}
        onClick={() => start(async () => setMessage(await analysePaper(documentId)))}>
        <ScanSearch size={15} /> {busy ? 'Reading… about a minute' : again ? 'Read again' : 'Find questions'}
      </button>
    </span>
  );
}
