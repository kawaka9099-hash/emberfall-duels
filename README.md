# emberfall-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kawaka9099-hash/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kawaka9099-hash/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duels** — an original browser card game. Duel the Ash Warden with
four elements (Ember, Tide, Thorn, Star): play creatures and spells, trigger
Elemental Resonance by playing two cards of one element in a turn, read the
Warden's intent banner to counter its next threat, and bring its health to
zero. Swift, Guard, Thorn, Drain, Blast, Insight and Mend keywords, three
difficulties, a deterministic seeded shuffle (`?seed=67`), keyboard and mouse
play, synthesized sound, and every card drawn by code — no image files, no
network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The make.fun hand-in program copies `game/` and `screenshots/` to the output
directory and writes the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the table, side panels and overlays
- `game/src/cards.js` — the 20-card catalogue and the four elements
- `game/src/engine.js` — pure, seeded game rules (no DOM)
- `game/src/ai.js` — the Ash Warden's evaluation and intent banner
- `game/src/render.js` — cards, heroes, resonance tracker, battle log
- `game/src/art.js` — code-drawn SVG card art and portraits
- `game/src/audio.js` — WebAudio sound effects, synthesized live
- `game/src/main.js` — input, turn flow, screens, screenshot staging
- `screenshots/` — table (cover), title, victory and defeat
- `main.ts` — dossier hand-in with the vendored make.fun library

---

<sub>Entered on [make.fun](https://make.fun/?ref=tibo-gp&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
