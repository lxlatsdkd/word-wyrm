// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the word and letter pattern. ?shot=start|play|word|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, FIELD, GRID, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_EAT, EVENT_HIT, EVENT_OVER, EVENT_WORD, EVENT_WRONG } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** Map a pointer position to a board cell, or null when the pointer is off the board. */
function toCell(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  const c = Math.floor((clientX - rect.left - ox) / (scale * GRID.cell) - GRID.x / GRID.cell);
  const r = Math.floor((clientY - rect.top - oy) / (scale * GRID.cell) - GRID.y / GRID.cell);
  if (c < 0 || c >= GRID.cols || r < 0 || r >= GRID.rows) return null;
  return { col: c, row: r };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Tiny synthesized sounds: no audio files, nothing over the network.
let audio = null;
let muted = false;
function beep(freq, seconds, type, gain) {
  if (muted) return;
  try {
    audio = audio ?? new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // No audio device, or the browser refused: the game plays silent.
  }
}
function fanfare() {
  [523, 659, 784].forEach((freq, i) => {
    window.setTimeout(() => beep(freq, 0.12, 'sine', 0.12), i * 90);
  });
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, {});
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toCell);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let newBest = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    newBest = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    beep(440, 0.06, 'sine', 0.1);
    announce(`Playing. Spell ${world.state.target}. ${LIVES} lives.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      newBest = true;
      saveBest(best);
    }
    const reason = world.state.overReason === 'time' ? 'Time’s up' : 'Out of lives';
    announce(`${reason}. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, null, true);
      return;
    }
    const dir = input.direction();
    if (dir.x !== 0 || dir.y !== 0) input.clearWaypoint();
    const waypoint = input.waypoint();
    const head = world.state.snake[0];
    if (waypoint && head && waypoint.col === head.col && waypoint.row === head.row) input.clearWaypoint();
    const events = world.step(STEP, dir, input.waypoint(), false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WORD) {
      fanfare();
      announce(`${world.state.target} — wait, next word. Score ${world.state.score}.`);
    } else if (events & EVENT_EAT) {
      beep(660, 0.07, 'sine', 0.1);
      announce(`Letter ${world.state.progress} of ${world.state.target.length} in ${world.state.target}.`);
    } else if (events & EVENT_WRONG) {
      beep(160, 0.15, 'sawtooth', 0.12);
      announce(`Wrong letter. ${world.state.lives} lives left.`);
    } else if (events & EVENT_HIT) {
      beep(110, 0.2, 'sawtooth', 0.12);
      announce(world.state.lives === 1 ? 'Crash. 1 life left.' : `Crash. ${world.state.lives} lives left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { newBest });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Wyrm. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
