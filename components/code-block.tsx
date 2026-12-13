'use client';

import { useRef } from 'react';
import { CopyButton } from './copy-button';

export function CodeBlock({ children }: { children?: React.ReactNode }) {
  const block = useRef<HTMLPreElement>(null);
  return (
    <div className="code-block">
      <CopyButton className="copy-code" label="Copy code" getText={() => block.current?.innerText.replace(/\n$/, '') ?? ''} />
      <pre ref={block}>{children}</pre>
    </div>
  );
}
