'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Engine } = require('../src/engine');
const { checkPosition } = require('../src/check');

const opts = { depth: 14, tolerance: 30, winThreshold: 300 };
let engine;

test.before(async () => { engine = new Engine(); await engine.init({ Threads: 1, Hash: 32 }); });
test.after(() => engine.quit());

const load = (f) => require(`../examples/${f}`).positions;

test('correct lessons pass', async () => {
  for (const pos of load('lessons.json')) {
    const r = await checkPosition(engine, pos, opts);
    assert.strictEqual(r.status, 'ok', `${pos.id}: ${r.notes.join('; ')}`);
  }
});

test('wrong or illegal moves fail', async () => {
  for (const pos of load('broken.json')) {
    const r = await checkPosition(engine, pos, opts);
    assert.strictEqual(r.status, 'fail', pos.id);
  }
});

test('an equally good move the lesson rejects is flagged', async () => {
  const [pos] = load('ambiguous.json');
  const r = await checkPosition(engine, pos, opts);
  assert.strictEqual(r.status, 'warn');
  assert.match(r.notes.join('\n'), /Rb8#/);
});

test('invalid FEN fails cleanly', async () => {
  const r = await checkPosition(engine, { id: 'x', fen: 'not a fen', moves: ['e4'] }, opts);
  assert.strictEqual(r.status, 'fail');
});
