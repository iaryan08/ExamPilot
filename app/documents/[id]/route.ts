import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/supabase-server';

// Sends a member to a download link that expires after one minute.
// ?view=1 opens the file in the browser; without it the file downloads.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: doc } = await supabase.from('documents').select('title, storage_path').eq('id', id).maybeSingle();
  if (!doc) return new NextResponse('Not found', { status: 404 });
  const { data } = await supabase.storage.from('materials').createSignedUrl(doc.storage_path, 60,
    new URL(request.url).searchParams.has('view') ? undefined : { download: doc.title });
  if (!data) return new NextResponse('Not found', { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
