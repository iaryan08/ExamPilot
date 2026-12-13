'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase-server';

const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const fail = (path: string, message: string) => redirect(`${path}?error=${encodeURIComponent(message)}`);

export async function createGroup(form: FormData) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('create_group', { group_name: field(form, 'name') });
  if (error) fail('/', 'Could not create the group. Use a name of 1 to 80 characters.');
  redirect(`/groups/${data}`);
}

export async function joinGroup(form: FormData) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('join_group', { code: field(form, 'code') });
  if (error) fail('/', 'That invite code is not valid.');
  redirect(`/groups/${data}`);
}

export async function leaveGroup(form: FormData) {
  const { supabase } = await requireUser();
  const groupId = field(form, 'groupId');
  const { error } = await supabase.rpc('leave_group', { gid: groupId });
  if (error) fail(`/groups/${encodeURIComponent(groupId)}/members`, 'Could not leave the group.');
  revalidatePath('/');
  redirect('/');
}

export async function removeMember(form: FormData) {
  const { supabase } = await requireUser();
  const groupId = field(form, 'groupId');
  const path = `/groups/${encodeURIComponent(groupId)}/members`;
  const { error } = await supabase.rpc('remove_member', { gid: groupId, member: field(form, 'userId') });
  if (error) fail(path, 'Could not remove that member.');
  revalidatePath(path);
}

export async function deleteDocument(form: FormData) {
  const { supabase } = await requireUser();
  const path = `/groups/${encodeURIComponent(field(form, 'groupId'))}/material`;
  // The file goes first: once its row is gone, nothing would point at it.
  const { data: doc } = await supabase
    .from('documents').select('id, storage_path').eq('id', field(form, 'documentId')).maybeSingle();
  if (!doc) fail(path, 'That file no longer exists.');
  const { error: fileError } = await supabase.storage.from('materials').remove([doc!.storage_path]);
  if (fileError) fail(path, 'Could not delete the file. Try again.');
  const { data: deleted } = await supabase.from('documents').delete().eq('id', doc!.id).select('id');
  if (!deleted?.length) fail(path, 'Only the uploader or an admin can delete this.');
  revalidatePath(path);
}
