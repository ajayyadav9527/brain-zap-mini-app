import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTapAway, createFruitLevel, createScrewLevel, createSortLevel, createTapLevel,
  dropFruit, getDailyKey, parseChallenge, pourColor, removeScrew, removeTapBlock
} from '../game-logic.js';

test('screw puzzle unlocks lower planks and clears three matching screws', () => {
  let game = createScrewLevel(1);
  for (const id of ['s0-0', 's0-1', 's0-2']) game = removeScrew(game, id).game;
  assert.equal(game.rowIndex, 1);
  assert.deepEqual(game.tray, ['coral', 'coral', 'blue']);
  for (const id of ['s1-0', 's1-1', 's1-2']) game = removeScrew(game, id).game;
  assert.equal(game.rowIndex, 2);
  assert.deepEqual(game.tray, []);
  for (const id of ['s2-0', 's2-1', 's2-2']) game = removeScrew(game, id).game;
  assert.equal(game.status, 'won');
  assert.equal(game.score, 180);
});

test('screw tray end state is failed and an absent screw cannot change the board', () => {
  let game = createScrewLevel(1);
  game.rows = [{ id: 'plank', screws: Array.from({ length: 7 }, (_, i) => ({ id: `x${i}`, color: COLORS_FOR_TEST[i % 4] })) }, ...game.rows.slice(1)];
  for (let i = 0; i < 7; i++) game = removeScrew(game, `x${i}`).game;
  assert.equal(game.status, 'lost');
  assert.equal(removeScrew(game, 'missing').removed, false);
});

test('a rewarded tray extension uses its expanded capacity before losing', () => {
  let game = createScrewLevel(1);
  game.trayCapacity = 10;
  game.rows = [{ id: 'extended', screws: Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, color: COLORS_FOR_TEST[i % 4] })) }, ...game.rows.slice(1)];
  for (let i = 0; i < 8; i++) game = removeScrew(game, `e${i}`).game;
  assert.equal(game.trayCapacity, 10);
  assert.equal(game.status, 'playing');
  assert.equal(game.tray.length, 8);
});

const COLORS_FOR_TEST = ['coral', 'blue', 'mint', 'gold'];

test('tap-away permits open exit paths and blocks a piece behind another', () => {
  let game = { kind: 'tap', level: 1, size: 5, score: 0, moves: 0, status: 'playing', blocks: [
    { id: 'a', x: 0, y: 0, dir: 'right' }, { id: 'b', x: 2, y: 0, dir: 'right' }
  ] };
  assert.equal(canTapAway(game.blocks[0], game.blocks, 5), false);
  assert.equal(canTapAway(game.blocks[1], game.blocks, 5), true);
  game = removeTapBlock(game, 'b').game;
  assert.equal(canTapAway(game.blocks[0], game.blocks, 5), true);
});

test('generated tap levels contain at least one available first move', () => {
  for (let level = 1; level <= 8; level++) {
    const game = createTapLevel(level);
    assert.ok(game.blocks.some((block) => canTapAway(block, game.blocks, game.size)));
  }
});

test('color sort moves only compatible balls and recognizes a solved board', () => {
  let game = { kind: 'sort', level: 1, capacity: 3, selected: null, score: 0, moves: 0, status: 'playing', tubes: [['coral'], ['coral', 'coral'], []] };
  assert.equal(pourColor(game, 0, 2).moved, true);
  assert.equal(pourColor({ ...game, tubes: [['blue'], ['coral'], []] }, 1, 0).moved, false);
  const solved = pourColor(game, 0, 1).game;
  assert.equal(solved.status, 'won');
  assert.equal(createSortLevel(3).tubes.length, 5);
});

test('fruit merge combines a matching pair and preserves lane bounds', () => {
  const game = createFruitLevel(1);
  game.columns[0].push(0);
  game.nextFruit = 0;
  const oldRandom = Math.random;
  Math.random = () => 0;
  try {
    const result = dropFruit(game, 0);
    assert.equal(result.dropped, true);
    assert.equal(result.merged, true);
    assert.deepEqual(result.game.columns[0], [1]);
    assert.equal(result.game.score, 10);
    assert.equal(dropFruit(game, 5).dropped, false);
  } finally { Math.random = oldRandom; }
});

test('challenge values are bounded and daily keys use local calendar dates', () => {
  assert.equal(parseChallenge('275'), 275);
  assert.equal(parseChallenge('-3'), null);
  assert.equal(parseChallenge('99999999'), 1_000_000);
  assert.equal(getDailyKey(new Date(2026, 11, 5)), '2026-12-05');
});
