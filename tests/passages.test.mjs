import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPassages } from '../lib/passages.ts';

test('long pages are split with overlap and keep their page number', () => {
  const words = Array.from({ length: 700 }, (_, i) => `w${i}`).join(' ');
  const out = toPassages([{ page: 1, text: 'short' }, { page: 2, text: words }, { page: 3, text: '  ' }]);
  assert.equal(out[0].content, 'short');
  assert.ok(out.length > 3);
  assert.ok(out.every((p) => p.content.length <= 1000 && p.page !== 3));
  const all = out.map((p) => p.content).join(' ');
  for (let i = 0; i < 700; i++) assert.ok(all.includes(`w${i}`), `w${i} lost`);
});
