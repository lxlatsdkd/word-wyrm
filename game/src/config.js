// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The board: 18 columns by 11 rows of 56 px cells, centred under the HUD. */
export const GRID = { cols: 18, rows: 11, cell: 56, x: 136, y: 96 };

export const SNAKE = {
  startLength: 3,
  /** Seconds per move at level 1; each level shaves a little, down to the floor. */
  stepSeconds: 0.17,
  stepPerLevel: 0.008,
  minStepSeconds: 0.09,
  /** Seconds of ghost time after a crash, while the snake cannot be hurt again. */
  invulnerable: 1.5,
};

export const LIVES = 3;
export const TIME_LIMIT = 120; // seconds per run
export const TIME_BONUS = 6; // seconds added per completed word
export const WORD_BONUS = 50;
export const LETTER_POINTS = 10;

export const LEVEL = {
  /** Words completed per level; speed and word length grow with the level. */
  wordsPerLevel: 2,
  max: 12,
};

/** How many decoy letters sit on the board beside the next letter the word needs. */
export const DECOYS = 5;

export const PALETTE = {
  backdrop: '#141a26',
  board: '#1b2233',
  boardAlt: '#1e2638',
  grid: '#232c42',
  snakeHead: '#7ee787',
  snakeBody: '#3fb950',
  snakeLetter: '#0b1526',
  targetLetter: '#f2c94c',
  decoyLetter: '#8b93a3',
  tile: '#2a3348',
  tileEdge: '#3b4763',
  panel: '#252b38',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#e5534b',
  accent: '#4fc3f7',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-wyrm.best';
