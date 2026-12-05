#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { Engine } = require('../src/engine');
const { checkPosition } = require('../src/check');

function usage() {
  console.log(`Usage: lesson-check <lessons.json> [--depth 18] [--tolerance 30] [--win 300] [--engine /path/to/stockfish]

Checks that every move a chess lesson teaches is really the best move (or within
--tolerance centipawns of it), according to Stockfish. In a clearly won position
(both scores above --win centipawns), any move that keeps the win is accepted. Exits with code 1 if a check fails.`);
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('-h') || args.includes('--help')) return usage();
  const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
  const file = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
  const opts = {
    depth: Number(opt('--depth', 18)),
    tolerance: Number(opt('--tolerance', 30)),
    winThreshold: Number(opt('--win', 300)),
  };

  const data = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const positions = Array.isArray(data) ? data : data.positions;

  const engine = new Engine(opt('--engine', null));
  await engine.init({ Threads: 1, Hash: 64 });

  const icon = { ok: '✓', warn: '!', fail: '✗' };
  const count = { ok: 0, warn: 0, fail: 0 };
  for (const pos of positions) {
    const r = await checkPosition(engine, pos, opts);
    count[r.status]++;
    console.log(`${icon[r.status]} ${r.id}${r.title ? ' — ' + r.title : ''}`);
    for (const n of r.notes) console.log(`    ${n}`);
  }
  engine.quit();
  console.log(`\n${count.ok} ok, ${count.warn} warning(s), ${count.fail} failure(s)`);
  process.exitCode = count.fail ? 1 : 0;
}

main().catch((e) => { console.error(e.message); process.exit(2); });
