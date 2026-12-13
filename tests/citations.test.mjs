import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isContents, isOverview, joinNeighbours, readCitations } from '../lib/citations.ts';

test('only cited sources are kept, numbered in reading order', () => {
  const { parts, used } = readCitations('Limits are listed [3]. EEG differs [6, 3]. Unknown [9].', [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(used, [3, 6]);
  assert.deepEqual(parts, ['Limits are listed', [1], '. EEG differs', [2, 1], '. Unknown [9].']);
});

test('contents pages and whole-file questions are recognised', () => {
  const toc = '4.5 ICA . . . . . . . . 5\n5.1 Amplitude . . . . . . . . 6\n5.2 Background ............ 6';
  assert.ok(isContents(toc));
  assert.ok(!isContents('The signal was filtered. Then it was split... and averaged.'));
  assert.ok(isOverview('what is this document about?'));
  assert.ok(isOverview('Summarise the notes'));
  assert.ok(!isOverview('what is third normal form?'));
});

test('text shared by neighbouring passages is shown once', () => {
  const shared = 'and this sentence sits in both passages';
  const out = joinNeighbours(`Start of page ${shared}`, `${shared} then the cited part ends here ok`, 'ends here ok');
  assert.equal(out.before, 'Start of page');
  assert.equal(out.after, 'ends here ok');
});
