'use strict';
const { Chess } = require('chess.js');
const { scoreValue, formatScore } = require('./engine');

// Checks one lesson position. Returns { id, status: 'ok'|'warn'|'fail', notes: [] }.
async function checkPosition(engine, pos, opts) {
  const notes = [];
  const result = { id: pos.id, title: pos.title || '', status: 'ok', notes };
  const fail = (n) => { result.status = 'fail'; notes.push(n); };
  const warn = (n) => { if (result.status === 'ok') result.status = 'warn'; notes.push(n); };

  let board;
  try { board = new Chess(pos.fen); } catch (e) { fail(`invalid FEN: ${e.message}`); return result; }
  if (board.isGameOver()) { fail('position is already game over'); return result; }

  const expected = [];
  for (const san of pos.moves || []) {
    const b = new Chess(pos.fen);
    let mv;
    try { mv = b.move(san); } catch { mv = null; }
    if (!mv) { fail(`"${san}" is not a legal move here`); continue; }
    expected.push({ san: mv.san, uci: mv.from + mv.to + (mv.promotion || '') });
  }
  if (!expected.length) { if (result.status === 'ok') fail('no expected move given'); return result; }

  const depth = pos.depth || opts.depth;
  const tolerance = pos.tolerance ?? opts.tolerance;
  // In a clearly won position, any move that keeps a decisive advantage is a correct answer,
  // even if the engine prefers another winning move by more than `tolerance`.
  const winThreshold = pos.winThreshold ?? opts.winThreshold;
  // One MultiPV search, so the expected moves and the engine's best move are scored together
  // (scores from separate searches are not comparable at the same depth).
  const legal = board.moves().length;
  const multipv = Math.min(legal, Math.max(3, expected.length + 2));
  const top = await engine.analyse(pos.fen, { depth, multipv });
  const best = top[0];
  const bestVal = scoreValue(best.score);
  const bestSan = new Chess(pos.fen).move(best.move).san;

  for (const e of expected) {
    let line = top.find((t) => t.move === e.uci);
    if (!line) [line] = await engine.analyse(pos.fen, { depth, searchmoves: [e.uci] });
    const val = scoreValue(line.score);
    const loss = bestVal - val;
    if (e.uci !== best.move && loss > tolerance && val >= winThreshold && bestVal >= winThreshold) {
      notes.push(`${e.san} ${formatScore(line.score)} keeps a winning advantage (engine best: ${bestSan} ${formatScore(best.score)})`);
    } else if (e.uci === best.move || loss <= tolerance) {
      notes.push(`${e.san} ${formatScore(line.score)} (engine best: ${bestSan} ${formatScore(best.score)})`);
    } else {
      fail(`${e.san} ${formatScore(line.score)} is worse than ${bestSan} ${formatScore(best.score)}`);
    }
    if (pos.mateIn && !(line.score.mate > 0 && line.score.mate <= pos.mateIn)) {
      fail(`${e.san} does not mate in ${pos.mateIn} (engine: ${formatScore(line.score)})`);
    }
  }

  // Ambiguity: another move the lesson does not accept is just as good. A student who plays it
  // would be told they are wrong, so flag it.
  const expectedUci = new Set(expected.map((e) => e.uci));
  for (const alt of top) {
    if (expectedUci.has(alt.move)) continue;
    if (bestVal - scoreValue(alt.score) <= tolerance) {
      const altSan = new Chess(pos.fen).move(alt.move).san;
      warn(`${altSan} ${formatScore(alt.score)} is just as good but not accepted by the lesson`);
    }
  }
  return result;
}

module.exports = { checkPosition };
