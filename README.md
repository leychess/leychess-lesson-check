# leychess-lesson-check

I make chess lessons for [Leychess](https://leychess.com), a chess coaching app in French. Writing lessons by hand (or with an AI) is where the mistakes sneak in. Not in the explanations, in the actual moves: a "best move" that isn't the best, a typo that makes a move illegal, or a puzzle where two moves win but only one is accepted, so the student who found the other one gets told they're wrong.

That's the worst thing that can happen when your whole job is teaching people chess. So in Leychess, no position ships before Stockfish has checked it, and this is the script that does it.

## What it does

You give it a JSON file with positions and the moves your lesson expects. For each one it tells you:

- if the FEN or a move is broken (illegal, typo, game already over)
- if the move you teach is really the best one, or close enough
- if a "mate in 2" is really a mate in 2
- if another move is just as good and your lesson would refuse it

In a position that's already completely winning, I don't care if Stockfish prefers another winning move by a few centipawns, so any move that keeps the win passes.

## Try it

You need Node 18 or newer. No need to install Stockfish, it uses the WebAssembly version from npm.

```bash
git clone https://github.com/leychess/leychess-lesson-check
cd leychess-lesson-check
npm install
npm run example
```

You should see something like this:

```
✓ back-rank-1 — Back-rank mate
    Ra8# #1 (engine best: Ra8# #1)
✓ fork-1 — Knight fork on king and queen
    Nc7+ +6.37 (engine best: Nc7+ +6.37)
✓ opposition-1 — King and pawn: step around the enemy king
    Kd6 +5.88 keeps a winning advantage (engine best: Kf6 +6.29)
    Kf6 +6.29 (engine best: Kf6 +6.29)

3 ok, 0 warning(s), 0 failure(s)
```

`examples/broken.json` has two lessons I broke on purpose, so you can see what a failure looks like. `examples/ambiguous.json` shows the warning when two moves mate but only one is accepted.

## Your own lessons

```json
{
  "positions": [
    {
      "id": "back-rank-1",
      "title": "Back-rank mate",
      "fen": "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
      "moves": ["Ra8#"],
      "mateIn": 1
    }
  ]
}
```

`id`, `fen` and `moves` are required. Moves are in normal notation (`Nc7+`, `O-O`, `e8=Q`) and you can list several if more than one answer is fine. `title` and `mateIn` are optional, and you can also set `depth`, `tolerance` or `winThreshold` on a single position.

Then:

```bash
node bin/lesson-check.js my-lessons.json
```

Options: `--depth` (default 18), `--tolerance` in centipawns (default 30), `--win` (default 300, the score where I consider a position won), and `--engine /path/to/stockfish` if you have a native binary and want it faster.

It exits with code 1 when something fails, so you can put it in CI and stop a bad lesson from going live.

There's also a small API if you'd rather call it from your own code: look at `src/check.js` and `test/examples.test.js`.

## Tests

```bash
npm test
```

## About me

I'm Ley, I build Leychess on my own, with Claude helping me write a lot of the code. AI is great for explaining chess ideas, but I don't trust it (or myself, honestly) to calculate. Stockfish gets the last word on every move. If you make chess content, I hope this saves you a few embarrassing mistakes.

Issues and pull requests are welcome.

---

**En français :** un petit outil qui vérifie avec Stockfish que les coups de tes leçons d'échecs sont les bons, avant de les montrer à tes élèves. C'est ce que j'utilise pour Leychess.

## License

MIT for the code here. Stockfish itself is GPL-3.0 and gets installed from npm as a dependency, it's not included in this repo.
