// The game's rules and state, with no drawing and no browser in it: the word wyrm, its letter
// tiles, the target word, spawning, collisions, score, lives, level and the clock. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound.
//
// The twist: the snake spells. A target word is shown, and its letters sit on the board among
// decoys. Eat them in order and the snake grows letter by letter, spelling the word along its
// own body. A wrong letter costs a life. Finish the word for a bonus and more time.
import { DECOYS, GRID, LEVEL, LIVES, SNAKE, TIME_BONUS, TIME_LIMIT, WORD_BONUS, LETTER_POINTS } from './config.js';
import { WORDS, lengthsForLevel } from './words.js';

export const EVENT_EAT = 1;
export const EVENT_WRONG = 2;
export const EVENT_WORD = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cellKey(col, row) {
  return col + ',' + row;
}

export function createWorld(random) {
  const state = {
    snake: [],
    dir: { x: 1, y: 0 },
    moveTimer: 0,
    letters: [],
    target: '',
    progress: 0,
    score: 0,
    lives: LIVES,
    level: 1,
    wordsDone: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: TIME_LIMIT,
    elapsed: 0,
    invulnerable: 0,
    flash: 0,
    banner: { text: '', t: 0 },
    over: false,
    overReason: '',
  };
  let lastWord = '';

  function stepSeconds() {
    return Math.max(SNAKE.minStepSeconds, SNAKE.stepSeconds - SNAKE.stepPerLevel * (state.level - 1));
  }

  /** Points multiplier from the streak: every 4 correct letters in a row, one step up, to x3. */
  function multiplier() {
    return Math.min(3, 1 + Math.floor(state.streak / 4));
  }

  function pickWord() {
    const lengths = lengthsForLevel(state.level);
    const len = lengths[Math.floor(random() * lengths.length)];
    const pool = WORDS[len];
    let word = pool[Math.floor(random() * pool.length)];
    let guard = 0;
    while (word === lastWord && guard < 10) {
      word = pool[Math.floor(random() * pool.length)];
      guard += 1;
    }
    lastWord = word;
    return word;
  }

  function occupied() {
    const set = new Set();
    for (const s of state.snake) set.add(cellKey(s.col, s.row));
    for (const l of state.letters) set.add(cellKey(l.col, l.row));
    return set;
  }

  function freeCell(minHeadDist) {
    const taken = occupied();
    const head = state.snake[0];
    for (let tries = 0; tries < 200; tries += 1) {
      const col = Math.floor(random() * GRID.cols);
      const row = Math.floor(random() * GRID.rows);
      if (taken.has(cellKey(col, row))) continue;
      if (head && Math.abs(col - head.col) + Math.abs(row - head.row) < minHeadDist) continue;
      return { col, row };
    }
    return null;
  }

  function spawnLetter(ch, target) {
    const cell = freeCell(2);
    if (cell === null) return;
    state.letters.push({ col: cell.col, row: cell.row, ch, target });
  }

  function ensureLetters() {
    const needed = state.target[state.progress];
    const hasTarget = state.letters.some((l) => l.target && l.ch === needed);
    if (!hasTarget) spawnLetter(needed, true);
    const decoys = state.letters.filter((l) => !l.target).length;
    for (let i = decoys; i < DECOYS; i += 1) {
      const ch = LETTERS[Math.floor(random() * 26)];
      if (ch === needed) continue;
      spawnLetter(ch, false);
    }
  }

  function respawnSnake() {
    const midRow = Math.floor(GRID.rows / 2);
    const midCol = Math.floor(GRID.cols / 2);
    state.snake = [
      { col: midCol, row: midRow, ch: '' },
      { col: midCol - 1, row: midRow, ch: '' },
      { col: midCol - 2, row: midRow, ch: '' },
    ];
    state.dir = { x: 1, y: 0 };
    state.moveTimer = 0;
    state.invulnerable = SNAKE.invulnerable;
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.wordsDone = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.timeLeft = TIME_LIMIT;
    state.elapsed = 0;
    state.invulnerable = 0;
    state.flash = 0;
    state.banner = { text: '', t: 0 };
    state.over = false;
    state.overReason = '';
    state.letters = [];
    state.progress = 0;
    state.target = pickWord();
    respawnSnake();
    ensureLetters();
  }

  function loseLife(reason) {
    state.lives -= 1;
    state.streak = 0;
    state.flash = 1;
    if (state.lives <= 0) {
      state.over = true;
      state.overReason = reason;
      return EVENT_OVER;
    }
    return 0;
  }

  function completeWord() {
    state.wordsDone += 1;
    state.score += WORD_BONUS;
    state.timeLeft = Math.min(TIME_LIMIT, state.timeLeft + TIME_BONUS);
    state.banner = { text: `${state.target} complete! +${WORD_BONUS}  +${TIME_BONUS}s`, t: 2.2 };
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.wordsDone / LEVEL.wordsPerLevel));
    state.progress = 0;
    state.target = pickWord();
    state.letters = [];
    ensureLetters();
    return EVENT_WORD;
  }

  /** Steer toward the waypoint without reversing and without an obvious crash. */
  function steerTo(waypoint) {
    const head = state.snake[0];
    const dx = waypoint.col - head.col;
    const dy = waypoint.row - head.row;
    const options = [];
    if (dx !== 0) options.push({ x: Math.sign(dx), y: 0 });
    if (dy !== 0) options.push({ x: 0, y: Math.sign(dy) });
    options.push(state.dir);
    for (const d of options) {
      if (d.x === -state.dir.x && d.y === -state.dir.y) continue;
      const nc = head.col + d.x;
      const nr = head.row + d.y;
      if (nc < 0 || nc >= GRID.cols || nr < 0 || nr >= GRID.rows) continue;
      if (state.snake.some((s, i) => i < state.snake.length - 1 && s.col === nc && s.row === nr)) continue;
      return d;
    }
    return state.dir;
  }

  function moveOnce(direction, waypoint) {
    let events = 0;
    if (direction && (direction.x !== 0 || direction.y !== 0)) {
      if (!(direction.x === -state.dir.x && direction.y === -state.dir.y)) state.dir = direction;
    } else if (waypoint) {
      state.dir = steerTo(waypoint);
    }
    const head = state.snake[0];
    let nc = head.col + state.dir.x;
    let nr = head.row + state.dir.y;

    // Blocked by a wall or the body (the tail tip moves away this step, so it does not count).
    let blocked = nc < 0 || nc >= GRID.cols || nr < 0 || nr >= GRID.rows
      || state.snake.slice(0, -1).some((s) => s.col === nc && s.row === nr);
    if (blocked && state.invulnerable > 0) {
      // Ghost time: slide along the trouble instead of dying — turn to a safe direction and
      // keep moving, so the snake never looks stuck.
      const safe = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]
        .find((d) => !(d.x === -state.dir.x && d.y === -state.dir.y)
          && head.col + d.x >= 0 && head.col + d.x < GRID.cols
          && head.row + d.y >= 0 && head.row + d.y < GRID.rows
          && !state.snake.some((s) => s.col === head.col + d.x && s.row === head.row + d.y));
      if (safe) {
        state.dir = safe;
        nc = head.col + safe.x;
        nr = head.row + safe.y;
        blocked = false;
      } else {
        return 0;
      }
    }
    if (blocked) {
      events |= EVENT_HIT;
      events |= loseLife('crash');
      if (!state.over) respawnSnake();
      return events;
    }

    // The tile under the new head decides whether the tail stays (growth) or leaves.
    const tileIndex = state.letters.findIndex((l) => l.col === nc && l.row === nr);
    const tile = tileIndex >= 0 ? state.letters[tileIndex] : null;
    const growing = tile !== null && tile.target && tile.ch === state.target[state.progress];
    if (growing) {
      // Growth keeps the tail: moving onto it would overlap the body, so that counts as a crash.
      const tail = state.snake[state.snake.length - 1];
      if (tail.col === nc && tail.row === nr) {
        events |= EVENT_HIT;
        events |= loseLife('crash');
        if (!state.over) respawnSnake();
        return events;
      }
    }

    state.snake.unshift({ col: nc, row: nr, ch: growing ? tile.ch : '' });
    if (tile !== null) {
      state.letters.splice(tileIndex, 1);
      if (growing) {
        state.progress += 1;
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        const gained = LETTER_POINTS * multiplier();
        state.score += gained;
        events |= EVENT_EAT;
        if (state.progress >= state.target.length) {
          events |= completeWord();
        } else {
          ensureLetters();
        }
      } else {
        events |= EVENT_WRONG;
        events |= loseLife('wrong letter');
        if (!state.over) ensureLetters();
      }
    } else {
      state.snake.pop();
    }
    return events;
  }

  function wanderStep() {
    // Title-screen backdrop: the snake drifts on its own, turning away from trouble.
    const head = state.snake[0];
    const ahead = { col: head.col + state.dir.x, row: head.row + state.dir.y };
    const blocked = ahead.col < 0 || ahead.col >= GRID.cols || ahead.row < 0 || ahead.row >= GRID.rows
      || state.snake.some((s) => s.col === ahead.col && s.row === ahead.row);
    if (blocked || random() < 0.06) {
      const turns = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]
        .filter((d) => !(d.x === -state.dir.x && d.y === -state.dir.y));
      const safe = turns.filter((d) => {
        const nc = head.col + d.x;
        const nr = head.row + d.y;
        return nc >= 0 && nc < GRID.cols && nr >= 0 && nr < GRID.rows
          && !state.snake.some((s) => s.col === nc && s.row === nr);
      });
      if (safe.length > 0) state.dir = safe[Math.floor(random() * safe.length)];
    }
    state.snake.unshift({ col: head.col + state.dir.x, row: head.row + state.dir.y, ch: '' });
    state.snake.pop();
  }

  /**
   * One fixed step. `direction` is {x, y} (-1, 0 or 1 each) from the keys, `waypoint` a board
   * cell the pointer asked for (or null). With `harmless` set (the title screen's backdrop) the
   * snake wanders, nothing scores and the clock never runs.
   */
  function step(dt, direction, waypoint, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.banner.t > 0) state.banner.t = Math.max(0, state.banner.t - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2);
    if (state.invulnerable > 0) state.invulnerable = Math.max(0, state.invulnerable - dt);

    if (harmless) {
      state.moveTimer += dt;
      while (state.moveTimer >= stepSeconds()) {
        state.moveTimer -= stepSeconds();
        wanderStep();
      }
      return 0;
    }
    if (state.over) return 0;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'time';
      return EVENT_OVER;
    }

    state.moveTimer += dt;
    while (state.moveTimer >= stepSeconds() && !state.over) {
      state.moveTimer -= stepSeconds();
      events |= moveOnce(direction, waypoint);
    }
    return events;
  }

  reset();
  return { state, reset, step, multiplier };
}
