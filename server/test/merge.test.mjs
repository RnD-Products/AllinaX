// The rule that combines two devices' changes (app/js/sync.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../app/js/sync.js', import.meta.url), 'utf8');
const a = src.indexOf('  function same('), b = src.indexOf('  var root = document');
const merge = new Function(src.slice(a, b) + '\nreturn merge;')();
const eq = (base, mine, theirs, want) => assert.deepEqual(merge(base, mine, theirs), want);
test('only one side changed', () => { eq({ a: 1 }, { a: 2 }, { a: 1 }, { a: 2 }); eq({ a: 1 }, { a: 1 }, { a: 3 }, { a: 3 }); });
test('different fields both survive', () => eq({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 5 }, { a: 2, b: 5 }));
test('same field: mine, the later save, wins', () => eq({ a: 1 }, { a: 2 }, { a: 3 }, { a: 2 }));
test('removals stick unless the other side changed it', () => { eq({ a: 1, b: 1 }, { a: 1 }, { a: 1, b: 1, c: 1 }, { a: 1, c: 1 }); eq({ a: { x: 1 } }, {}, { a: { x: 2 } }, { a: { x: 2 } }); eq({ a: 1, b: 1 }, { a: 1, b: 1, d: 1 }, { b: 1 }, { b: 1, d: 1 }); });
test('lists with ids: both additions, one removal, one edit', () => eq([{ id: 1 }, { id: 2, n: 'a' }, { id: 3 }], [{ id: 9 }, { id: 1 }, { id: 2, n: 'mine' }, { id: 3 }], [{ id: 1 }, { id: 2, n: 'a' }, { id: 4 }], [{ id: 9 }, { id: 1 }, { id: 2, n: 'mine' }, { id: 4 }]));
test('plain lists', () => eq(['a', 'b'], ['a', 'b', 'm'], ['t', 'a'], ['t', 'a', 'm']));
test('no shared start (two new devices)', () => eq(null, { a: 1 }, { b: 1 }, { b: 1, a: 1 }));
test('key order is not a change', () => eq({ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1, b: 3 }, { a: 1, b: 3 }));
test('same new number on two devices: two records, not a blend', () => {
  const a = { id: 'BK-1001', name: 'Ann', created: '2026-12-28T10:00' }, b = { id: 'BK-1001', name: 'Ben', created: '2026-12-28T10:01' };
  assert.deepEqual(merge({ added: [] }, { added: [a] }, { added: [b] }).added.map((x) => x.id + x.name).sort(), ['BK-1001Ben', 'BK-1002Ann']);
  const m = merge({ inv: {} }, { inv: { 'INV-1001': { id: 'INV-1001', cust: 'Ann', total: 5 } } }, { inv: { 'INV-1001': { id: 'INV-1001', cust: 'Ben', total: 9 } } }).inv;
  assert.deepEqual([m['INV-1001'].cust, m['INV-1002'].cust, m['INV-1002'].id], ['Ben', 'Ann', 'INV-1002']);
});
test('the same new record edited on both sides stays one record', () => {
  const r = { id: 'BK-1001', name: 'Ann', created: 'x', note: '' };
  assert.deepEqual(merge({ added: [] }, { added: [{ ...r, note: 'hi' }] }, { added: [r] }).added, [{ ...r, note: 'hi' }]);
});
