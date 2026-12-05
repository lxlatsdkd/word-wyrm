[![Word Wyrm](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lxlatsdkd/word-wyrm/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lxlatsdkd/word-wyrm/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Wyrm

A spelling snake for the [make.fun best word game bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01): steer the wyrm around the board and eat the letters of a target word **in order**. Every letter it eats joins its body, so the snake spells the word along itself as it grows. A wrong letter costs a life; a finished word pays +50 and +6 seconds.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server, e.g. `node serve.ts` then http://localhost:8080). No install, no network.

- **Steer:** ← ↑ ↓ → or W A S D — or click a board cell to send the wyrm there
- **Start / restart:** Space, Enter, or click
- **Pause:** P or Esc · **Mute:** M

The gold letter is the next one your word needs. Grey letters are decoys — or letters too soon: eating one costs a life. Walls and your own tail are trouble too. 3 lives, 120 seconds; words get longer and the wyrm faster as you level up. The HUD shows the word with its letters filling in, score, streak multiplier, lives, level, words spelled, and the clock.

## The wordplay

Most word games ask you to pick letters; this one asks you to *catch* them, in order, with a body that keeps getting longer and harder to steer. The twist is the snake itself: the word you are spelling is written on the snake, the next letter glows gold on the board, and every wrong letter is a trap you can see coming. Short rounds, readable feedback on every bite.

## What is in here

- `game/` — the game as static files: `index.html` plus `src/` (config, words, world, render, input, shots, main)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 1-start (how to play), 2-play (mid-word), 3-word (word complete), 4-end (game over)
- `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — the dossier library, unchanged from the kit
