'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

/** Copies `text`, or whatever `getText` returns, and confirms for a moment. */
export function CopyButton({ text, getText, label, className, children }: {
  text?: string; getText?: () => string; label: string; className?: string; children?: React.ReactNode;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy() {
    try {
      // Unavailable on plain-http addresses other than localhost.
      await navigator.clipboard.writeText(text ?? getText?.() ?? '');
      setState('copied');
    } catch {
      setState('failed');
    }
    setTimeout(() => setState('idle'), 1800);
  }
  return (
    <button type="button" className={className} onClick={copy} aria-label={label} title={label}>
      {children}
      {state === 'copied' ? <Check size={15} /> : <Copy size={15} />}
      <span role="status">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select and copy' : ''}</span>
    </button>
  );
}
