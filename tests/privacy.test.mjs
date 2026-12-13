// Runs supabase/schema.sql on an in-process Postgres and checks who can see what.
// Supabase's auth and storage schemas are replaced by small stand-ins.
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const db = new PGlite({ extensions: { vector } });
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
  create table storage.objects (bucket_id text, name text, owner_id text default (auth.uid()::text));
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant select, insert, delete on storage.objects to authenticated;
`);
await db.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/phase2.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/phase3.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/phase4.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/phase5.sql', import.meta.url), 'utf8'));

const asha = '00000000-0000-0000-0000-00000000000a';
const ben = '00000000-0000-0000-0000-00000000000b';
const cara = '00000000-0000-0000-0000-00000000000c';
for (const [id, name] of [[asha, 'asha'], [ben, 'ben'], [cara, 'cara']]) {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${name}@example.test`]);
}

async function as(uid) {
  await db.exec('reset role');
  await db.query(`select set_config('test.uid', $1, false)`, [uid]);
  await db.exec('set role authenticated');
}
const rows = async (sql, params) => (await db.query(sql, params)).rows;
const hash = (c) => c.repeat(64);
const addDoc = (group, c, path = `${group}/${hash(c)}.pdf`) =>
  db.query(
    `insert into documents (group_id, title, kind, storage_path, content_hash, size_bytes)
     values ($1, 'Unit 1', 'notes', $2, $3, 10)`,
    [group, path, hash(c)],
  );

let dbms, os, code;

test('a user can create several groups', async () => {
  await as(asha);
  dbms = (await rows(`select create_group('DBMS') id`))[0].id;
  os = (await rows(`select create_group('OS') id`))[0].id;
  assert.equal((await rows('select * from groups')).length, 2);
  code = (await rows('select invite_code from groups where id = $1', [dbms]))[0].invite_code;
  await addDoc(dbms, 'a');
  await db.query(`insert into storage.objects (bucket_id, name) values ('materials', $1)`, [
    `${dbms}/${hash('a')}.pdf`,
  ]);
});

test('an outsider sees and changes nothing', async () => {
  await as(cara);
  for (const table of ['groups', 'group_members', 'documents', 'storage.objects']) {
    assert.equal((await rows(`select * from ${table}`)).length, 0, table);
  }
  assert.equal((await rows('select * from profiles')).length, 1);
  await assert.rejects(addDoc(dbms, 'b'), /row-level security/);
  await assert.rejects(
    db.query(`insert into storage.objects (bucket_id, name) values ('materials', $1)`, [`${dbms}/x.pdf`]),
    /row-level security/,
  );
  await assert.rejects(
    db.query('insert into group_members (group_id, user_id) values ($1, $2)', [dbms, cara]),
    /permission denied/,
  );
  await assert.rejects(rows(`select join_group('WRONGCODE1')`), /Invalid invite code/);
});

test('joining gives access to that group only', async () => {
  await as(ben);
  await db.query('select join_group($1)', [code.toLowerCase()]);
  assert.deepEqual((await rows('select name from groups')).map((r) => r.name), ['DBMS']);
  assert.equal((await rows('select * from documents')).length, 1);
  assert.equal((await rows('select * from storage.objects')).length, 1);
});

test('the same file cannot be added twice to a group', async () => {
  await as(ben);
  await assert.rejects(addDoc(dbms, 'a'), /duplicate key/);
});

test("a row cannot point at another group's file", async () => {
  await as(ben);
  await assert.rejects(addDoc(dbms, 'c', `${os}/secret.pdf`), /check constraint/);
});

test("a member cannot delete someone else's upload or remove people", async () => {
  await as(ben);
  await db.query('delete from documents');
  await db.query('delete from storage.objects');
  assert.equal((await rows('select * from documents')).length, 1);
  assert.equal((await rows('select * from storage.objects')).length, 1);
  await assert.rejects(rows('select remove_member($1, $2)', [dbms, asha]), /Only an admin/);
});

test('a removed member loses access and the old code stops working', async () => {
  await as(asha);
  await db.query('select remove_member($1, $2)', [dbms, ben]);
  await as(ben);
  assert.equal((await rows('select * from documents')).length, 0);
  assert.equal((await rows('select * from storage.objects')).length, 0);
  await assert.rejects(db.query('select join_group($1)', [code]), /Invalid invite code/);
});

test('when the last admin leaves, another member takes over', async () => {
  await as(asha);
  const fresh = (await rows('select invite_code from groups where id = $1', [dbms]))[0].invite_code;
  await as(ben);
  await db.query('select join_group($1)', [fresh]);
  await as(asha);
  await db.query('select leave_group($1)', [dbms]);
  assert.equal((await rows('select * from documents')).length, 0);
  await as(ben);
  assert.equal((await rows('select role from group_members where group_id = $1', [dbms]))[0].role, 'admin');
});

test('signed-out visitors have no access', async () => {
  await db.exec('reset role; set role anon');
  await assert.rejects(rows('select * from documents'), /permission denied/);
  await assert.rejects(rows(`select create_group('x')`), /permission denied/);
});

test('passages are searchable by members and nobody else', async () => {
  const vec = (i) => JSON.stringify(Array.from({ length: 768 }, (_, k) => (k === i ? 1 : 0)));
  await as(ben);
  const doc = (await rows(
    `insert into documents (group_id, title, kind, storage_path, content_hash, size_bytes)
     values ($1, 'Normalization', 'notes', $2, $3, 1) returning id`,
    [dbms, `${dbms}/${hash('d')}.txt`, hash('d')]))[0].id;
  await db.query('select replace_passages($1, $2)', [doc, JSON.stringify([
    { page: 3, content: 'Third normal form removes transitive dependencies.', embedding: vec(0) },
    { page: 4, content: 'A deadlock needs circular waiting.', embedding: vec(1) },
  ])]);
  const byWord = await rows('select page from search_chunks($1, $2)', [dbms, 'what is a transitive dependency?']);
  assert.deepEqual(byWord.map((r) => r.page), [3]);
  const byMeaning = await rows('select page from search_chunks($1, $2, $3)', [dbms, 'zzz', vec(1)]);
  assert.equal(byMeaning[0].page, 4);
  await rows('select * from search_chunks($1, $2)', [dbms, "it's a \\ 'quoted' & | ! query"]);
  await as(cara);
  assert.equal((await rows('select * from search_chunks($1, $2, $3)', [dbms, 'deadlock', vec(1)])).length, 0);
  assert.equal((await rows('select * from chunks')).length, 0);
  await assert.rejects(rows('select replace_passages($1, $2)', [doc, '[]']), /Not allowed/);
});

test('chats stay private, even from the group admin', async () => {
  await as(ben);
  const invite = (await rows('select invite_code from groups where id = $1', [dbms]))[0].invite_code;
  await as(cara);
  await db.query('select join_group($1)', [invite]);
  const chat = (await rows(`insert into chats (group_id, title) values ($1, 'mine') returning id`, [dbms]))[0].id;
  await db.query(`insert into messages (chat_id, role, content) values ($1, 'user', 'secret')`, [chat]);
  await as(ben); // ben is the admin of this group
  assert.equal((await rows('select * from chats')).length, 0);
  assert.equal((await rows('select * from messages')).length, 0);
  await db.query('delete from chats');
  await assert.rejects(
    db.query(`insert into messages (chat_id, role, content) values ($1, 'user', 'x')`, [chat]), /row-level security/);
  await assert.rejects(
    db.query(`insert into chats (group_id, user_id, title) values ($1, $2, 'x')`, [dbms, cara]), /row-level security/);
  await as(cara);
  assert.equal((await rows('select * from messages')).length, 1);
  await db.query('select leave_group($1)', [dbms]);
  assert.equal((await rows('select * from messages')).length, 0);
});

test('past-paper questions: members read, only uploader or admin writes', async () => {
  await as(ben); // admin of dbms
  const paper = (await rows(
    `insert into documents (group_id, title, kind, storage_path, content_hash, size_bytes)
     values ($1, '2025 paper', 'past_paper', $2, $3, 1) returning id`,
    [dbms, `${dbms}/${hash('e')}.pdf`, hash('e')]))[0].id;
  const list = JSON.stringify([{ topic: 'Joins', question: 'Explain joins.', marks: 10, page: 1 }]);
  await db.query('select replace_questions($1, $2)', [paper, list]);
  assert.equal((await rows('select * from past_questions')).length, 1);
  await as(cara);
  assert.equal((await rows('select * from past_questions')).length, 0);
  await assert.rejects(rows('select replace_questions($1, $2)', [paper, '[]']), /Not allowed/);
  await as(ben);
  await db.query('delete from documents where id = $1', [paper]);
  assert.equal((await rows('select * from past_questions')).length, 0);
});

test('quiz answers and scores are private, even from the group admin', async () => {
  await as(ben);
  const invite = (await rows('select invite_code from groups where id = $1', [dbms]))[0].invite_code;
  await as(cara);
  await db.query('select join_group($1)', [invite]);
  const id = (await rows(
    `insert into attempts (quiz_id, group_id, topic, question, marks, model_answer)
     values (gen_random_uuid(), $1, 'Joins', 'Q', 5, 'A') returning id`, [dbms]))[0].id;
  await db.query('update attempts set answer = $2, score = 4 where id = $1', [id, 'mine']);
  await assert.rejects(db.query('update attempts set score = 9 where id = $1', [id]), /check constraint/);
  await assert.rejects(db.query('update attempts set marks = 20 where id = $1', [id]), /permission denied/);
  await as(ben);
  assert.equal((await rows('select * from attempts')).length, 0);
  await db.query('update attempts set score = 0');
  await db.query('delete from attempts');
  await as(cara);
  assert.equal(Number((await rows('select score from attempts'))[0].score), 4);
});

test('study plans are private and can be changed', async () => {
  const save = (minutes) => db.query(
    `insert into study_plans (group_id, exam_date, minutes) values ($1, '2027-01-10', $2)
     on conflict (group_id, user_id) do update set group_id = excluded.group_id, user_id = excluded.user_id, minutes = excluded.minutes`,
    [dbms, minutes]);
  await as(cara);
  await save(60);
  await save(90);
  assert.equal((await rows('select minutes from study_plans'))[0].minutes, 90);
  await as(ben);
  assert.equal((await rows('select * from study_plans')).length, 0);
});
