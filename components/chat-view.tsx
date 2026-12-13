'use client';

import { BookOpen, ExternalLink, FileText, Sparkle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Source } from '@/app/study-actions';
import { joinNeighbours, readCitations, tidy } from '@/lib/citations';
import { browserClient } from '@/lib/supabase-browser';
import { CodeBlock } from './code-block';

export type Message = { id: number; role: 'user' | 'assistant'; content: string; sources: Source[] };
type Pick = { message: number; source: Source; number: number };

/** Turns [n] marks into markdown links, and lists what is cited (or everything searched). */
function read(m: Message) {
  const { parts, used } = readCitations(m.content, m.sources.map((s) => s.n));
  const cited = used.map((n) => m.sources.find((s) => s.n === n)!);
  const markdown = parts
    .map((part) => (typeof part === 'string' ? part : part.map((n) => ` [${n}](#cite-${n})`).join('')))
    .join('');
  return { markdown, shown: cited.length ? cited : m.sources, cites: cited.length > 0 };
}

export function ChatView({ messages, head, composer }: {
  messages: Message[]; head: React.ReactNode; composer: React.ReactNode;
}) {
  const latest = messages.findLast((m) => m.role === 'assistant' && m.sources.length);
  const first: Pick | null = latest ? { message: latest.id, source: read(latest).shown[0], number: 1 } : null;
  const [picked, setPicked] = useState<Pick | null>(null);
  // Small screens open the source only when asked; wide screens always show one.
  const [sheet, setSheet] = useState(false);
  const current = picked ?? first;
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPicked(null);
    setSheet(false);
    end.current?.previousElementSibling?.scrollIntoView({ block: 'start' });
  }, [messages.length]);

  const open = (pick: Pick) => { setPicked(pick); setSheet(true); };

  return (
    <div className="reader">
      <div className="column">
        {head}
        <div className="thread">
          {messages.map((m) => {
            if (m.role === 'user') return <h3 key={m.id} className="question">{m.content}</h3>;
            const { markdown, shown, cites } = read(m);
            const active = (n: number) => current?.message === m.id && current.number === n;
            return (
              <article key={m.id} className="answer">
                <div className="prose">
                  {/* No images or outside links: text from an uploaded file must not be able to add them. */}
                  <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}
                    components={{
                      pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
                      a: ({ href, children }) => {
                        const n = Number(href?.match(/^#cite-(\d+)$/)?.[1]);
                        const source = shown[n - 1];
                        return source ? (
                          <button className="cite" aria-pressed={active(n)} aria-label={`Show source ${n}`}
                            onClick={() => open({ message: m.id, source, number: n })}>{n}</button>
                        ) : <span>{children}</span>;
                      },
                    }}>
                    {markdown}
                  </ReactMarkdown>
                </div>
                {shown.length > 0 && (
                  <div className="refs">
                    <p className="refs-label"><BookOpen size={15} /> {cites ? 'From your material' : 'Related passages'}</p>
                    {shown.map((s, i) => (
                      <button key={s.n} aria-pressed={active(i + 1)} onClick={() => open({ message: m.id, source: s, number: i + 1 })}>
                        <span className="num">{i + 1}</span>
                        <FileText size={15} />
                        <span className="ref-title">{s.title}</span>
                        {s.page ? <em>p. {s.page}</em> : null}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
          <div ref={end} />
        </div>
        {composer}
      </div>
      <aside className={`source ${sheet ? 'open' : ''}`} aria-label="Source">
        {current ? (
          <SourcePage key={`${current.message}-${current.number}`} pick={current} close={() => setSheet(false)} />
        ) : (
          <p className="source-empty"><Sparkle size={18} /> <em>The page behind an answer appears here.</em></p>
        )}
      </aside>
    </div>
  );
}

/** The cited passage, with the text around it on the same page. */
function SourcePage({ pick: { source, number }, close }: { pick: Pick; close: () => void }) {
  const [around, setAround] = useState({ before: '', cited: tidy(source.text), after: '' });

  useEffect(() => {
    let stale = false;
    let query = browserClient().from('chunks').select('content').eq('document_id', source.documentId).order('ordinal');
    query = source.page === null ? query.is('page', null) : query.eq('page', source.page);
    query.then(({ data }) => {
      const at = data?.findIndex((c) => c.content === source.text) ?? -1;
      if (!stale && at >= 0) setAround(joinNeighbours(data![at - 1]?.content ?? '', source.text, data![at + 1]?.content ?? ''));
    });
    return () => { stale = true; };
  }, [source]);

  return (
    <>
      <header>
        <div>
          <strong>{source.title}</strong>
          <em>Source {number}{source.page ? ` · page ${source.page}` : ''}</em>
        </div>
        <button className="btn icon close" onClick={close} aria-label="Close source"><X size={17} /></button>
      </header>
      <div className="paper">
        <p>{around.before} <mark>{around.cited}</mark> {around.after}</p>
        {source.page && <span className="folio">{source.page}</span>}
      </div>
      <a className="open-file" href={`/documents/${source.documentId}?view=1${source.page ? `#page=${source.page}` : ''}`}
        target="_blank" rel="noreferrer">
        <ExternalLink size={15} /> Open the file{source.page ? ` at page ${source.page}` : ''}
      </a>
    </>
  );
}
