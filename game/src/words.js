// The word list, by length: plain common English words, no proper nouns, no repeats.
// Short words early, longer ones as the levels rise.
export const WORDS = {
  3: [
    'CAT', 'DOG', 'SUN', 'SKY', 'SEA', 'EGG', 'ANT', 'BEE', 'FOX', 'OWL',
    'PIG', 'COW', 'HEN', 'JAM', 'PIE', 'TEA', 'CUP', 'HAT', 'MAP', 'BUS',
    'TOP', 'BOX', 'KEY', 'LOG', 'MUD', 'INK', 'ICE', 'ASH', 'ELM', 'OAK',
  ],
  4: [
    'FISH', 'BIRD', 'MOON', 'STAR', 'RAIN', 'WIND', 'FIRE', 'ROCK', 'TREE',
    'LEAF', 'BOOK', 'DOOR', 'BELL', 'CAKE', 'LION', 'BEAR', 'WOLF', 'FROG',
    'DUCK', 'SHIP', 'BOAT', 'KITE', 'LAMP', 'ROSE', 'COAT', 'HILL', 'LAKE',
    'SONG', 'DICE', 'FARM',
  ],
  5: [
    'APPLE', 'GRAPE', 'LEMON', 'TIGER', 'HORSE', 'SHEEP', 'OCEAN', 'RIVER',
    'MOUNT', 'PLANT', 'LIGHT', 'NIGHT', 'DREAM', 'MUSIC', 'DANCE', 'STONE',
    'CLOUD', 'STORM', 'FLAME', 'GRASS', 'BEACH', 'PEARL', 'QUEEN', 'TRAIN',
    'PLANE', 'SNAKE', 'MOUSE', 'EAGLE', 'CORAL', 'MAGIC',
  ],
  6: [
    'BANANA', 'ORANGE', 'PLANET', 'ROCKET', 'GARDEN', 'CASTLE', 'DRAGON',
    'WINTER', 'SUMMER', 'SPRING', 'AUTUMN', 'PURPLE', 'SILVER', 'GOLDEN',
    'MARKET', 'BRIDGE', 'FOREST', 'DESERT', 'ISLAND', 'PIRATE', 'ROBOT',
    'COMET', 'METEOR', 'COSMOS', 'VOYAGE', 'PUZZLE', 'LETTER', 'LANTERN',
    'MEADOW', 'HARBOUR',
  ],
  7: [
    'RAINBOW', 'DOLPHIN', 'PENGUIN', 'GIRAFFE', 'LIBRARY', 'JOURNEY',
    'MYSTERY', 'POPCORN', 'LANTERN', 'VOYAGER', 'STARLIGHT', 'MOONBEAM',
    'SEAHORSE', 'BUTTERFLY', 'FIREWORK', 'SNOWFLAKE', 'BLACKBIRD', 'BLUEBIRD',
    'CROSSWORD', 'WORDSMITH',
  ],
  8: [
    'TREASURE', 'STARSHIP', 'FIREWORK', 'SYMPHONY', 'KEYBOARD', 'ADVENTURE',
    'BUTTERFLY', 'MOONLIGHT', 'SUNFLOWER', 'STARGAZER', 'WORDSMITH', 'CROSSWORD',
    'LIGHTHOUSE', 'THUNDER', 'MOUNTAIN', 'ELEPHANT',
  ],
};

/** Word lengths a level may draw from: words grow as the levels rise. */
export function lengthsForLevel(level) {
  if (level <= 2) return [3, 4];
  if (level <= 4) return [4, 5];
  if (level <= 6) return [5, 6];
  if (level <= 8) return [6, 7];
  return [6, 7, 8];
}
