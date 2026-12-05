// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// shapes and canvas text for the HUD, the board and the panels. Text that holds a number is
// drawn with tabular figures, so the HUD never jitters as the score grows.
import { FIELD, FONT, GRID, PALETTE } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { scale, ox, oy };
  }

  function cellRect(col, row) {
    return { x: GRID.x + col * GRID.cell, y: GRID.y + row * GRID.cell, s: GRID.cell };
  }

  function drawTile(x, y, s, fill, edge, letter, letterColor, glow) {
    const pad = 4;
    ctx.save();
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
    }
    roundRect(ctx, x + pad, y + pad, s - pad * 2, s - pad * 2, 10);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge;
    ctx.stroke();
    if (letter) {
      ctx.fillStyle = letterColor;
      ctx.font = `700 ${Math.round(s * 0.52)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, x + s / 2, y + s / 2 + 1);
    }
    ctx.restore();
  }

  function drawBoard(state) {
    // Checkerboard ground.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const r = cellRect(col, row);
        ctx.fillStyle = (col + row) % 2 === 0 ? PALETTE.board : PALETTE.boardAlt;
        ctx.fillRect(r.x, r.y, r.s, r.s);
      }
    }
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(GRID.x, GRID.y, GRID.cols * GRID.cell, GRID.rows * GRID.cell);

    // Letter tiles: the next letter the word needs glows gold; decoys sit grey-blue.
    const needed = state.target[state.progress];
    for (const tile of state.letters) {
      const r = cellRect(tile.col, tile.row);
      const isNext = tile.target && tile.ch === needed;
      drawTile(
        r.x, r.y, r.s,
        isNext ? '#3a2f10' : PALETTE.tile,
        isNext ? PALETTE.gold : PALETTE.tileEdge,
        tile.ch,
        isNext ? PALETTE.gold : PALETTE.decoyLetter,
        isNext ? PALETTE.gold : null,
      );
    }

    // The wyrm: the head leads, and the word it is spelling rides right behind it — the
    // segment behind the head carries the newest letter, the next one the letter before it,
    // so the word is always readable along the body however far the snake has travelled.
    const blink = state.invulnerable > 0 && Math.floor(state.elapsed * 8) % 2 === 0;
    state.snake.forEach((seg, index) => {
      const r = cellRect(seg.col, seg.row);
      const isHead = index === 0;
      const fill = isHead ? PALETTE.snakeHead : PALETTE.snakeBody;
      const letter = !isHead && index <= state.progress && index < state.snake.length
        ? state.target[state.progress - index]
        : '';
      ctx.save();
      if (blink) ctx.globalAlpha = 0.35;
      drawTile(r.x, r.y, r.s, fill, fill, letter, PALETTE.snakeLetter, null);
      if (isHead) {
        // Eyes, looking along the direction of travel.
        const ex = r.x + r.s / 2;
        const ey = r.y + r.s / 2;
        ctx.fillStyle = '#0b1526';
        ctx.beginPath();
        ctx.arc(ex - 11, ey - 7, 4, 0, Math.PI * 2);
        ctx.arc(ex + 11, ey - 7, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawTargetWord(state) {
    // The word, letter by letter: eaten letters gold and filled, the next one pulsing, the
    // rest dim outlines — readable at a glance, mid-game.
    const word = state.target;
    const slot = 46;
    const gap = 8;
    const total = word.length * slot + (word.length - 1) * gap;
    let x = (FIELD.width - total) / 2;
    const y = 18;
    const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 5);
    for (let i = 0; i < word.length; i += 1) {
      const eaten = i < state.progress;
      const next = i === state.progress;
      ctx.save();
      roundRect(ctx, x, y, slot, slot, 8);
      ctx.fillStyle = eaten ? PALETTE.gold : PALETTE.panel;
      ctx.fill();
      ctx.lineWidth = next ? 3 : 2;
      ctx.strokeStyle = next ? `rgba(242, 201, 76, ${pulse})` : PALETTE.tileEdge;
      ctx.stroke();
      ctx.fillStyle = eaten ? '#0b1526' : next ? PALETTE.gold : PALETTE.muted;
      ctx.font = `700 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word[i], x + slot / 2, y + slot / 2 + 1);
      ctx.restore();
      x += slot + gap;
    }
  }

  function drawHud(state, best) {
    // Top bar: title left, the word centre, score right; a second row for lives, streak,
    // level, words and the clock.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WORD WYRM', 24, 48);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('spell · slither · survive', 24, 70);

    drawTargetWord(state);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(String(state.score), FIELD.width - 24, 50);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${best}`, FIELD.width - 24, 70);

    // Second row: hearts, streak, level, words, clock.
    const hearts = '♥'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
    ctx.textAlign = 'left';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText(hearts, 24, 96 - 8);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    const mult = Math.min(3, 1 + Math.floor(state.streak / 4));
    ctx.fillText(`STREAK ${state.streak}  ×${mult}`, 130, 88);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`LEVEL ${state.level}   WORDS ${state.wordsDone}`, 330, 88);

    // Clock: a bar plus the seconds, turning red under 20 seconds.
    const frac = Math.max(0, state.timeLeft / 120);
    const bx = FIELD.width - 264;
    const bw = 240;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, bx, 78, bw, 12, 6);
    ctx.fill();
    ctx.fillStyle = frac < 1 / 6 ? PALETTE.danger : PALETTE.accent;
    if (frac > 0) {
      roundRect(ctx, bx, 78, bw * frac, 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(state.timeLeft)}s`, bx - 10, 88);
    ctx.textAlign = 'left';
  }

  function drawBanner(state) {
    if (state.banner.t <= 0) return;
    const alpha = Math.min(1, state.banner.t);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 40px ${FONT}`;
    const w = ctx.measureText(state.banner.text).width + 56;
    const x = (FIELD.width - w) / 2;
    const y = 340;
    ctx.fillStyle = 'rgba(17, 20, 27, 0.88)';
    roundRect(ctx, x, y, w, 72, 14);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.text, FIELD.width / 2, y + 38);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(17, 20, 27, 0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.tileEdge;
    ctx.stroke();
    ctx.restore();
  }

  function drawTitle(state, best) {
    panel(240, 130, 800, 460);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('WORD WYRM', FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('A spelling snake. Eat the letters in order — the wyrm', FIELD.width / 2, 252);
    ctx.fillText('grows by spelling the word along its own body.', FIELD.width / 2, 280);
    ctx.textAlign = 'left';
    ctx.font = `600 20px ${FONT}`;
    const lines = [
      ['HOW TO PLAY', PALETTE.accent],
      ['•  Steer with ← ↑ ↓ → or W A S D — or click a cell to send the wyrm there.', PALETTE.text],
      ['•  Eat the glowing gold letter next: it is the next letter of the word above.', PALETTE.text],
      ['•  A grey letter is a decoy — or a letter too soon. Eating one costs a life.', PALETTE.text],
      ['•  Finish the word for +50 and +6 seconds. Words get longer and the wyrm faster.', PALETTE.text],
      ['•  3 lives, 120 seconds. Walls and your own tail are trouble too.', PALETTE.text],
    ];
    let y = 326;
    for (const [text, color] of lines) {
      ctx.fillStyle = color;
      ctx.fillText(text, 300, y);
      y += 30;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Space or click to start  ·  P pause  ·  M mute', FIELD.width / 2, 522);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 554);
    }
  }

  function drawPaused() {
    panel(440, 260, 400, 160);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('Paused', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('P or Space to keep playing', FIELD.width / 2, 372);
  }

  function drawOver(state, best, newBest) {
    const reason = state.overReason === 'time'
      ? 'Time’s up!'
      : state.overReason === 'wrong letter'
        ? 'Out of lives!'
        : 'The wyrm crashed!';
    panel(340, 150, 600, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 48px ${FONT}`;
    ctx.fillText(reason, FIELD.width / 2, 222);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`Score ${state.score}`, FIELD.width / 2, 292);
    ctx.font = `600 22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Words spelled: ${state.wordsDone}   ·   Best streak: ${state.bestStreak}`, FIELD.width / 2, 334);
    ctx.fillText(`Level reached: ${state.level}`, FIELD.width / 2, 366);
    if (newBest) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('New best!', FIELD.width / 2, 404);
    } else if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best: ${best}`, FIELD.width / 2, 404);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Press Space or click to play again', FIELD.width / 2, 452);
    ctx.fillText('The word was: ' + state.target, FIELD.width / 2, 490);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Tip: eat the gold letter next — grey letters cost a life.', FIELD.width / 2, 528);
  }

  function draw(state, screen, best, opts) {
    const { scale, ox, oy } = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);

    drawBoard(state);
    if (screen !== SCREEN_TITLE) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best, opts && opts.newBest);
    drawBanner(state);

    // Wrong-letter flash: a red edge that fades.
    if (state.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, state.flash * 0.5);
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, FIELD.width - 14, FIELD.height - 14);
      ctx.restore();
    }
  }

  return { draw };
}
