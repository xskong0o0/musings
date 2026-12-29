const assert = require('node:assert/strict');
const core = require('../scripts/core.js');
const { createStore } = require('../data/local.js');
const values = new Map();
const storage = () => ({
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value)
});
const options = { core, key: 'musings.v1.notebook', storage };
const store = createStore(options);
const input = (id, date = '2026-12-29') => ({
  id, date, body: 'Test thought', now: '2026-12-29T12:00:00Z'
});

(async () => {
  const a = await store.create(input('a'));
  const b = await store.create(input('b'));
  assert.equal(a.seq, 1);
  assert.equal(b.seq, 2);
  assert.equal((await store.create(input('a'))).seq, 1);

  await store.change('a', n => core.mark(n, 'revisit', 'now'));
  await store.change('a', n => core.mark(n, 'apply', 'now'));
  await store.change('a', n => core.editNote(n, 'Edited', 1, 'now'));
  const reopened = createStore(options).read().notes.find(n => n.id === 'a');
  assert.equal(reopened.body, 'Edited');
  assert.equal(reopened.revisitCount, 1);
  assert.equal(reopened.applyCount, 1);
  assert.equal(reopened.seq, 1);
  await assert.rejects(store.change('a', n => core.editNote(n, 'Stale', 1, 'now')));

  await store.change('b', () => null);
  assert.equal((await store.create(input('c'))).seq, 3);
  assert.equal((await store.create(input('d', '2026-12-30'))).seq, 1);
  assert.equal(store.read().notes.length, 3);
  console.log('Local storage tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
