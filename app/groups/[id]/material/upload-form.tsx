'use client';

import { CloudUpload, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { prepareDocument } from '@/app/study-actions';
import { browserClient } from '@/lib/supabase-browser';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = { pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown' };

async function sha256(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Uploads go straight from the browser to Supabase, so the host's request
// size limit does not apply. Database rules still decide who may upload.
export function UploadForm({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState('');

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get('file') as File;
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!TYPES[extension]) return setStatus('Choose a PDF, TXT or MD file.');
    if (file.size > MAX_BYTES) return setStatus('The file is larger than 10 MB.');

    setBusy(true);
    setStatus('Uploading…');
    try {
      const supabase = browserClient();
      const hash = await sha256(file);
      const { data: existing, error: lookupError } = await supabase
        .from('documents').select('title').eq('group_id', groupId).eq('content_hash', hash).maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) return setStatus(`This file is already in the group as "${existing.title}".`);

      const path = `${groupId}/${hash}.${extension}`;
      const { error: fileError } = await supabase.storage
        .from('materials').upload(path, file, { contentType: TYPES[extension] });
      // "already exists" means an earlier attempt stored the file but not its row.
      if (fileError && !/exists/i.test(fileError.message)) throw fileError;

      const { data: row, error: rowError } = await supabase.from('documents').insert({
        group_id: groupId,
        title: file.name.slice(0, 200),
        kind: form.get('kind'),
        storage_path: path,
        content_hash: hash,
        size_bytes: file.size,
      }).select('id').single();
      if (rowError) throw rowError;

      formElement.reset();
      setChosen('');
      router.refresh();
      setStatus('Uploaded. Reading the file…');
      setStatus(`Uploaded. ${await prepareDocument(row.id)}`);
      router.refresh();
    } catch (error) {
      setStatus(`Upload failed: ${(error as { message?: string }).message ?? 'unknown error'}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={upload} className="upload">
      {/* The input covers the box, so both clicking and dropping a file work. */}
      <div className="drop">
        <CloudUpload size={26} />
        <span>{chosen || 'Drop a file here, or click to browse'}</span>
        <em>PDF, TXT or MD · up to 10 MB</em>
        <input name="file" type="file" accept=".pdf,.txt,.md" aria-label="File" required
          onChange={(e) => setChosen(e.target.files?.[0]?.name ?? '')} />
      </div>
      <select name="kind" aria-label="Type of material">
        <option value="notes">Notes</option>
        <option value="syllabus">Syllabus</option>
        <option value="past_paper">Past paper</option>
      </select>
      <button className="btn primary" disabled={busy}><Upload size={15} /> Upload</button>
      {status && <p className="muted" role="status">{status}</p>}
    </form>
  );
}
