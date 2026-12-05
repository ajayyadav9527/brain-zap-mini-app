export const COLORS = ['coral', 'blue', 'mint', 'gold'];
export const FRUIT = [
  { emoji: '🍒', name: 'Cherry', score: 10 },
  { emoji: '🍊', name: 'Orange', score: 20 },
  { emoji: '🍋', name: 'Lemon', score: 40 },
  { emoji: '🍐', name: 'Pear', score: 80 },
  { emoji: '🍎', name: 'Apple', score: 160 },
  { emoji: '🍉', name: 'Melon', score: 320 }
];

const SCREW_LEVELS = [
  [['coral', 'coral', 'blue'], ['coral', 'blue', 'blue'], ['gold', 'gold', 'gold']],
  [['mint', 'blue', 'blue'], ['mint', 'mint', 'blue'], ['coral', 'coral', 'coral']],
  [['gold', 'gold', 'coral'], ['gold', 'coral', 'coral'], ['blue', 'blue', 'blue']]
];

export function clone(value) {
  return structuredClone(value);
}

export function createScrewLevel(level = 1) {
  const rows = SCREW_LEVELS[(Math.max(1, level) - 1) % SCREW_LEVELS.length];
  return {
    kind: 'screw',
    level,
    rowIndex: 0,
    rows: rows.map((colors, row) => ({
      id: `plank-${row}`,
      screws: colors.map((color, index) => ({ id: `s${row}-${index}`, color }))
    })),
    tray: [],
    trayCapacity: 7,
    score: 0,
    moves: 0,
    status: 'playing',
    undoAvailable: true
  };
}

export function removeScrew(game, screwId) {
  const next = clone(game);
  const row = next.rows[next.rowIndex];
  const index = row?.screws.findIndex((screw) => screw.id === screwId) ?? -1;
  if (next.status !== 'playing' || index < 0) return { game, removed: false, matched: false };

  const [screw] = row.screws.splice(index, 1);
  next.tray.push(screw.color);
  next.moves += 1;
  const matching = next.tray.reduce((count, color) => count + Number(color === screw.color), 0);
  let matched = false;
  if (matching >= 3) {
    let remove = 3;
    next.tray = next.tray.filter((color) => {
      if (color === screw.color && remove > 0) { remove -= 1; return false; }
      return true;
    });
    next.score += 60;
    matched = true;
  }
  if (row.screws.length === 0) next.rowIndex += 1;
  if (next.rowIndex >= next.rows.length) next.status = 'won';
  else if (next.tray.length >= (next.trayCapacity || 7)) next.status = 'lost';
  return { game: next, removed: true, matched };
}

const TAP_LAYOUTS = [
  [
    [0, 0, 'left'], [1, 0, 'up'], [3, 0, 'up'], [2, 1, 'right'], [4, 1, 'right'],
    [0, 2, 'left'], [2, 3, 'down'], [4, 4, 'right'], [1, 4, 'down']
  ],
  [
    [0, 0, 'left'], [2, 0, 'up'], [4, 0, 'up'], [1, 1, 'left'], [3, 1, 'right'],
    [0, 3, 'down'], [2, 3, 'down'], [4, 3, 'right'], [1, 4, 'down'], [3, 4, 'right']
  ],
  [
    [1, 0, 'up'], [3, 0, 'up'], [0, 1, 'left'], [2, 1, 'right'], [4, 1, 'right'],
    [1, 3, 'down'], [3, 3, 'down'], [0, 4, 'left'], [2, 4, 'down'], [4, 4, 'right']
  ]
];

export function createTapLevel(level = 1) {
  const layout = TAP_LAYOUTS[(Math.max(1, level) - 1) % TAP_LAYOUTS.length];
  return {
    kind: 'tap', level, size: 5, score: 0, moves: 0, status: 'playing',
    blocks: layout.map(([x, y, dir], index) => ({ id: `b${index}`, x, y, dir }))
  };
}

export function canTapAway(block, blocks, size = 5) {
  const vectors = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const [dx, dy] = vectors[block.dir] || [0, 0];
  let x = block.x + dx;
  let y = block.y + dy;
  while (x >= 0 && y >= 0 && x < size && y < size) {
    if (blocks.some((other) => other.id !== block.id && other.x === x && other.y === y)) return false;
    x += dx;
    y += dy;
  }
  return true;
}

export function removeTapBlock(game, blockId) {
  const block = game.blocks.find((item) => item.id === blockId);
  if (game.status !== 'playing' || !block || !canTapAway(block, game.blocks, game.size)) {
    return { game, removed: false };
  }
  const next = clone(game);
  next.blocks = next.blocks.filter((item) => item.id !== blockId);
  next.score += 20;
  next.moves += 1;
  if (next.blocks.length === 0) next.status = 'won';
  return { game: next, removed: true };
}

export function createSortLevel(level = 1) {
  const layouts = [
    [['coral', 'blue', 'coral', 'blue'], ['blue', 'mint', 'blue', 'mint'], ['mint', 'coral', 'mint', 'coral'], []],
    [['gold', 'mint', 'gold', 'blue'], ['blue', 'coral', 'blue', 'gold'], ['coral', 'gold', 'coral', 'mint'], ['mint', 'blue', 'mint', 'coral'], []],
    [['blue', 'gold', 'coral', 'mint'], ['mint', 'coral', 'gold', 'blue'], ['coral', 'mint', 'blue', 'gold'], ['gold', 'blue', 'mint', 'coral'], []]
  ];
  const tubes = clone(layouts[(Math.max(1, level) - 1) % layouts.length]);
  return { kind: 'sort', level, tubes, capacity: 4, selected: null, score: 0, moves: 0, status: 'playing' };
}

export function pourColor(game, fromIndex, toIndex) {
  if (game.status !== 'playing' || fromIndex === toIndex) return { game, moved: false };
  const next = clone(game);
  const from = next.tubes[fromIndex];
  const to = next.tubes[toIndex];
  if (!from?.length || !to || to.length >= next.capacity) return { game, moved: false };
  const color = from.at(-1);
  if (to.length && to.at(-1) !== color) return { game, moved: false };
  let count = 0;
  while (from.length && from.at(-1) === color && to.length < next.capacity) {
    to.push(from.pop());
    count += 1;
  }
  next.moves += 1;
  next.score += count * 2;
  next.selected = null;
  const solved = next.tubes.every((tube) => tube.length === 0 || (tube.length === next.capacity && tube.every((item) => item === tube[0])));
  if (solved) next.status = 'won';
  return { game: next, moved: true, count };
}

export function createFruitLevel(level = 1) {
  return {
    kind: 'fruit', level, columns: Array.from({ length: 5 }, () => []),
    capacity: 7, nextFruit: (Math.max(1, level) - 1) % 2, followingFruit: 0,
    score: 0, moves: 0, status: 'playing'
  };
}

export function dropFruit(game, lane) {
  if (game.status !== 'playing' || !Number.isInteger(lane) || lane < 0 || lane >= game.columns.length) return { game, dropped: false };
  const next = clone(game);
  const column = next.columns[lane];
  if (column.length >= next.capacity) return { game, dropped: false };
  let fruit = next.nextFruit;
  let gained = 0;
  if (column.length && column.at(-1) === fruit) {
    fruit += 1;
    column.pop();
    gained += FRUIT[Math.min(fruit - 1, FRUIT.length - 1)].score;
    while (column.length && column.at(-1) === fruit && fruit < FRUIT.length) {
      column.pop();
      fruit += 1;
      gained += FRUIT[Math.min(fruit - 1, FRUIT.length - 1)].score;
    }
  }
  column.push(Math.min(fruit, FRUIT.length - 1));
  next.score += gained || FRUIT[Math.min(fruit, FRUIT.length - 1)].score;
  next.moves += 1;
  next.nextFruit = next.followingFruit;
  next.followingFruit = Math.floor(Math.random() * 3);
  if (next.columns.some((items) => items.length >= next.capacity)) next.status = 'lost';
  return { game: next, dropped: true, merged: gained > 0, gained };
}

export function parseChallenge(value) {
  const score = Number.parseInt(value, 10);
  return Number.isFinite(score) && score > 0 ? Math.min(score, 1_000_000) : null;
}

export function getDailyKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
