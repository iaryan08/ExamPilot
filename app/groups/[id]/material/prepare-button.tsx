'use client';

import { ScanText } from 'lucide-react';
import { useState, useTransition } from 'react';
import { prepareDocument } from '@/app/study-actions';

export function PrepareButton({ documentId, label }: { documentId: string; label: string }) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState('');
  return (
    <>
      <button className="btn" disabled={busy}
        onClick={() => start(async () => setMessage(await prepareDocument(documentId)))}>
        <ScanText size={15} /> {busy ? 'Reading…' : label}
      </button>
      {message && <span className="muted" role="status">{message}</span>}
    </>
  );
}
