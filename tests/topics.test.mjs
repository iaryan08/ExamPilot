import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestions, rankTopics } from '../lib/topics.ts';

test('bad AI output is cleaned up or rejected', () => {
  const out = parseQuestions('```json\n[{"topic":"Joins","question":"Q1","marks":"ten","page":-2},{"topic":"","question":"Q2"}]\n```');
  assert.deepEqual(out, [{ topic: 'Joins', question: 'Q1', marks: null, page: null }]);
  assert.throws(() => parseQuestions('Sorry, I cannot.'));
});

test('topics rank by papers, then marks', () => {
  const q = (topic, document_id, marks) => ({ topic, document_id, marks, question: 'x', page: 1 });
  const ranked = rankTopics([q('Joins', 'a', 20), q('Keys', 'a', 2), q('keys', 'b', 2), q('Views', 'a', 5)]);
  assert.deepEqual(ranked.map((t) => [t.name, t.papers, t.marks]), [['Keys', 2, 4], ['Joins', 1, 20], ['Views', 1, 5]]);
});
