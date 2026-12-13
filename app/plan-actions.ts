'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { dateKey } from '@/lib/plan';
import { requireUser } from '@/lib/supabase-server';

export async function savePlan(form: FormData) {
  const { supabase, user } = await requireUser();
  const groupId = String(form.get('groupId') ?? '');
  const examDate = String(form.get('examDate') ?? '');
  const minutes = Number(form.get('minutes'));
  const path = `/groups/${encodeURIComponent(groupId)}/plan`;
  const fail = (message: string): never => redirect(`${path}?error=${encodeURIComponent(message)}`);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate) || examDate < dateKey(new Date())) fail('Pick an exam date from today on.');
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 600) fail('Study time must be 30 to 600 minutes.');

  const { error } = await supabase.from('study_plans')
    .upsert({ group_id: groupId, user_id: user.id, exam_date: examDate, minutes }, { onConflict: 'group_id,user_id' });
  if (error) {
    console.error('savePlan failed', error);
    fail('Could not save. Has supabase/phase5.sql been run?');
  }
  revalidatePath(path);
  redirect(path);
}
