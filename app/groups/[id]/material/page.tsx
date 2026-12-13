import { CircleCheck, CircleDashed, ClipboardList, ListChecks, NotebookText, Trash2 } from 'lucide-react';
import { deleteDocument } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';
import { requireUser } from '@/lib/supabase-server';
import { PrepareButton } from './prepare-button';
import { UploadForm } from './upload-form';

export const maxDuration = 60;

const KINDS: Record<string, string> = { notes: 'Notes', syllabus: 'Syllabus', past_paper: 'Past paper' };

const ICONS: Record<string, typeof NotebookText> = { notes: NotebookText, syllabus: ListChecks, past_paper: ClipboardList };

export default async function Material({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const [{ data: documents, error: loadError }, { data: me }] = await Promise.all([
    // "*" keeps the list working even before phase2.sql adds its columns.
    supabase.from('documents').select('*, profiles(display_name)').eq('group_id', id).order('created_at', { ascending: false }),
    supabase.from('group_members').select('role').eq('group_id', id).eq('user_id', user.id).maybeSingle(),
  ]);

  return (
    <>
      <h2 className="page-title">Shared <em>material</em></h2>
      {error && <p className="alert" role="alert">{error}</p>}
      {loadError && <p className="alert">Could not load the files.</p>}
      <section className="panel">
                <p className="muted"><em>Everyone in this group can read what you add.</em></p>
        <UploadForm groupId={id} />
      </section>
      <ul className="list">
        {documents?.map((d) => {
          const mine = d.uploaded_by === user.id || me?.role === 'admin';
          const Icon = ICONS[d.kind] ?? NotebookText;
          return (
            <li key={d.id} className="item">
              <span className={`badge ${d.kind}`}><Icon size={18} /></span>
              <span className="grow">
                <a className="title" href={`/documents/${d.id}`}>{d.title}</a>
                <span className="muted block">
                  {KINDS[d.kind]} · {Math.max(1, Math.round(d.size_bytes / 1024))} KB · {d.profiles?.display_name ?? 'Former member'}
                </span>
              </span>
              <span className="actions">
                {d.indexed_at
                  ? <span className="chip ok"><CircleCheck size={14} /> {d.has_vectors ? 'Searchable' : 'Keyword search'}</span>
                  : <span className="chip"><CircleDashed size={14} /> Not searchable yet</span>}
                {mine && !d.has_vectors && <PrepareButton documentId={d.id} label={d.indexed_at ? 'Re-read' : 'Make searchable'} />}
                {mine && (
                  <form action={deleteDocument}>
                    <input type="hidden" name="groupId" value={id} />
                    <input type="hidden" name="documentId" value={d.id} />
                    <SubmitButton className="btn icon quiet" pending="…"><Trash2 size={16} aria-label={`Delete ${d.title}`} /></SubmitButton>
                  </form>
                )}
              </span>
            </li>
          );
        })}
        {documents?.length === 0 && <li className="empty">No files yet. Add your syllabus, notes or a past paper.</li>}
      </ul>
    </>
  );
}
