import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dateKey, daysBetween, prioritise, schedule } from '../lib/plan.ts';

const topic = (name, papers, marks, mastery = null) => ({ name, papers, marks, mastery });

test('frequent, high-mark and weak topics come first', () => {
  const ranked = prioritise([topic('Rare', 1, 5), topic('Known', 4, 40, 100), topic('Weak', 4, 40, 20)], 4);
  assert.deepEqual(ranked.map((t) => t.name), ['Weak', 'Known', 'Rare']);
  assert.ok(ranked.every((t) => t.priority > 0));
});

test('a day never repeats a topic, and every topic gets a turn', () => {
  const days = schedule(prioritise([topic('A', 4, 40), topic('B', 2, 10), topic('C', 1, 5)], 4), 7, 2);
  assert.equal(days.length, 7);
  assert.ok(days.every((d) => d.length === 2 && d[0] !== d[1]));
  assert.equal(new Set(days.flat().map((t) => t.name)).size, 3);
  assert.equal(schedule(prioritise([topic('A', 1, 5)], 1), 2, 4)[0].length, 1);
  assert.deepEqual(schedule([], 2, 2), [[], []]);
});

test('dates follow the Indian calendar day', () => {
  assert.equal(dateKey(new Date('2026-12-13T20:00:00Z')), '2026-12-14');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-14', '2026-12-21'), 7);
});
