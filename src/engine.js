'use strict';
// Minimal UCI driver: works with the bundled stockfish.js (WASM) or any native UCI binary.
const { spawn } = require('child_process');

class Engine {
  constructor(enginePath) {
    if (enginePath) {
      this.proc = spawn(enginePath, [], { stdio: 'pipe' });
    } else {
      const js = require('stockfish').findEngine('lite-single');
      this.proc = spawn(process.execPath, [js], { stdio: 'pipe' });
    }
    this.buf = '';
    this.listeners = [];
    this.proc.stdout.on('data', (d) => {
      this.buf += d.toString();
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        for (const l of [...this.listeners]) l(line);
      }
    });
  }

  send(cmd) { this.proc.stdin.write(cmd + '\n'); }

  waitFor(test) {
    return new Promise((resolve) => {
      const lines = [];
      const fn = (line) => {
        lines.push(line);
        if (test(line)) {
          this.listeners = this.listeners.filter((l) => l !== fn);
          resolve(lines);
        }
      };
      this.listeners.push(fn);
    });
  }

  async init(options = {}) {
    this.send('uci');
    await this.waitFor((l) => l === 'uciok');
    for (const [k, v] of Object.entries(options)) this.send(`setoption name ${k} value ${v}`);
    this.send('isready');
    await this.waitFor((l) => l === 'readyok');
  }

  // Returns [{ move, score }] sorted by MultiPV rank. score = { cp } or { mate } from side to move.
  async analyse(fen, { depth = 18, multipv = 1, searchmoves = null } = {}) {
    this.send(`setoption name MultiPV value ${multipv}`);
    this.send('ucinewgame');
    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth}` + (searchmoves ? ` searchmoves ${searchmoves.join(' ')}` : ''));
    const lines = await this.waitFor((l) => l.startsWith('bestmove'));
    const best = {};
    for (const l of lines) {
      const m = l.match(/^info .*?\bdepth (\d+).*?\bmultipv (\d+).*?\bscore (cp|mate) (-?\d+).*?\bpv (\S+)/);
      if (!m) continue;
      const rank = Number(m[2]);
      best[rank] = { depth: Number(m[1]), move: m[5], score: { [m[3]]: Number(m[4]) } };
    }
    return Object.keys(best).sort((a, b) => a - b).map((k) => best[k]);
  }

  quit() { this.send('quit'); setTimeout(() => this.proc.kill(), 200); }
}

// Converts a score to a single comparable number (mates dominate centipawns).
function scoreValue(s) {
  if (s.mate !== undefined) return s.mate > 0 ? 100000 - s.mate : -100000 - s.mate;
  return s.cp;
}

function formatScore(s) {
  if (s.mate !== undefined) return s.mate > 0 ? `#${s.mate}` : `#-${-s.mate}`;
  return (s.cp >= 0 ? '+' : '') + (s.cp / 100).toFixed(2);
}

module.exports = { Engine, scoreValue, formatScore };
