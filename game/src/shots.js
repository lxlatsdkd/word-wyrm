// The screenshot scenes behind ?shot=start|play|word|end. Each one plays the real rules forward
// from a fresh world, steered by a simple autopilot that sends the wyrm at the next letter its
// word needs, so the frame is what a short game really looks like and the same seed always gives
// the same frame.
import { GRID, STEP } from './config.js';
import { EVENT_OVER, EVENT_WORD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const LIMIT_SECONDS = 120;

/** The board cell of the next letter the word needs, or null when none is on the board. */
function targetCell(state) {
  const needed = state.target[state.progress];
  const tile = state.letters.find((l) => l.target && l.ch === needed);
  return tile ? { col: tile.col, row: tile.row } : null;
}

/**
 * Free cells reachable from (col, row) without crossing the body (the tail tip moves away, so
 * it does not count) or a decoy letter — stepping on one costs a life, so the pilot treats
 * them as walls. The next letter the word needs is never blocked: it is the way in.
 */
function freeArea(state, col, row) {
  const blocked = new Set(state.snake.slice(0, -1).map((s) => s.col + ',' + s.row));
  const needed = state.target[state.progress];
  for (const l of state.letters) {
    if (!(l.target && l.ch === needed)) blocked.add(l.col + ',' + l.row);
  }
  const seen = new Set([col + ',' + row]);
  const queue = [[col, row]];
  let count = 0;
  while (queue.length > 0) {
    const [c, r] = queue.pop();
    count += 1;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const key = nc + ',' + nr;
      if (nc < 0 || nc >= GRID.cols || nr < 0 || nr >= GRID.rows) continue;
      if (blocked.has(key) || seen.has(key)) continue;
      seen.add(key);
      queue.push([nc, nr]);
    }
  }
  return count;
}

/**
 * The safest way to move: of the directions that do not reverse, the one toward the next
 * letter with the most free room behind it. Falls back to the current direction.
 */
export function pilotDir(state) {
  const head = state.snake[0];
  const target = targetCell(state);
  const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  const ordered = [...dirs].sort((a, b) => {
    const da = target ? Math.abs(head.col + a.x - target.col) + Math.abs(head.row + a.y - target.row) : 0;
    const db = target ? Math.abs(head.col + b.x - target.col) + Math.abs(head.row + b.y - target.row) : 0;
    return da - db;
  });
  let best = null;
  let bestArea = -1;
  const needed = state.target[state.progress];
  const tail = state.snake[state.snake.length - 1];
  for (const d of ordered) {
    if (d.x === -state.dir.x && d.y === -state.dir.y) continue;
    const nc = head.col + d.x;
    const nr = head.row + d.y;
    if (nc < 0 || nc >= GRID.cols || nr < 0 || nr >= GRID.rows) continue;
    const tile = state.letters.find((l) => l.col === nc && l.row === nr);
    if (tile && !(tile.target && tile.ch === needed)) continue; // a decoy: never step on it
    // The body is a wall — except the tail tip, which vacates this step, unless the move
    // eats the next letter (growth keeps the tail, so that would overlap it).
    const onBody = state.snake.some((s) => s.col === nc && s.row === nr);
    const isTargetLetter = tile !== undefined && tile.target && tile.ch === needed;
    if (onBody && !(tail.col === nc && tail.row === nr && !isTargetLetter)) continue;
    const area = freeArea(state, nc, nr);
    if (area > state.snake.length && area > bestArea) {
      bestArea = area;
      best = d;
    }
  }
  return best ?? state.dir;
}

/** Step the world once, steering at the next letter; returns the events that step raised. */
function pilotStep(world, dt) {
  return world.step(dt, pilotDir(world.state), null, false);
}

/**
 * Set `world` to the named scene (start, play, word or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'word' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'word') {
    // Play until a word completes, then stop at once: the banner is still up.
    for (let index = 0; index < LIMIT_SECONDS / STEP; index += 1) {
      if (pilotStep(world, STEP) & EVENT_WORD) break;
      if (world.state.over) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A real run first — spell a word or two — then run into the walls until the lives are
    // gone, so the game-over screen shows an actual score instead of 0.
    const t0 = world.state.elapsed;
    while (world.state.elapsed - t0 < 8 && !world.state.over) {
      pilotStep(world, STEP);
    }
    for (let index = 0; index < LIMIT_SECONDS / STEP && !world.state.over; index += 1) {
      const s = world.state;
      const head = s.snake[0];
      // Steer toward the nearest wall.
      const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      let bestD = s.dir;
      let bestDist = Infinity;
      for (const d of dirs) {
        if (d.x === -s.dir.x && d.y === -s.dir.y) continue;
        const dist = d.x === 1 ? GRID.cols - 1 - head.col
          : d.x === -1 ? head.col
          : d.y === 1 ? GRID.rows - 1 - head.row : head.row;
        if (dist < bestDist) { bestDist = dist; bestD = d; }
      }
      world.step(STEP, bestD, null, false);
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    if (pilotStep(world, STEP) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
