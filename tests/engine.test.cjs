const test = require('node:test');
const assert = require('node:assert/strict');
const { Game, ITEMS, BOUNDS, GAP, screenToLocal } = require('../engine.js');

function pointThrough(x, y, matrix) {
  return { x: matrix.a * x + matrix.c * y + matrix.e, y: matrix.b * x + matrix.d * y + matrix.f };
}
function near(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`); }
function extents(item) {
  const source = ITEMS.find(definition => definition.id === item.id);
  const radians = item.angle * Math.PI / 180;
  return {
    x: (source.w * Math.abs(Math.cos(radians)) + source.h * Math.abs(Math.sin(radians))) / 2,
    y: (source.w * Math.abs(Math.sin(radians)) + source.h * Math.abs(Math.cos(radians))) / 2
  };
}
function checkLayout(game) {
  for (const item of game.items) {
    const half = extents(item);
    assert.ok(item.x - half.x >= BOUNDS.left - 1e-7);
    assert.ok(item.x + half.x <= BOUNDS.right + 1e-7);
    assert.ok(item.y - half.y >= BOUNDS.top - 1e-7);
    assert.ok(item.y + half.y <= BOUNDS.bottom + 1e-7);
    for (const other of game.items) {
      if (other.id === item.id) continue;
      const second = extents(other);
      assert.ok(Math.abs(item.x - other.x) >= half.x + second.x + GAP - 1e-7 ||
        Math.abs(item.y - other.y) >= half.y + second.y + GAP - 1e-7);
    }
  }
}

test('screen coordinates invert scaled, offset, rotated and mirrored CTMs', () => {
  for (const matrix of [
    { a: 0.6, b: 0, c: 0, d: 0.6, e: 120, f: 40 },
    { a: 0, b: 0.75, c: -0.75, d: 0, e: 1600, f: 0 },
    { a: 0, b: -0.75, c: 0.75, d: 0, e: 0, f: 900 },
    { a: -1.2, b: 0.2, c: 0.1, d: 0.8, e: 40, f: -70 }
  ]) {
    for (const original of [{ x: 0, y: 0 }, { x: 400, y: 520 }, { x: 690, y: 930 }]) {
      const screen = pointThrough(original.x, original.y, matrix);
      const local = screenToLocal(screen.x, screen.y, matrix);
      near(local.x, original.x);
      near(local.y, original.y);
    }
  }
});

test('invalid or singular coordinate transforms decline input', () => {
  const valid = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  assert.equal(screenToLocal(Infinity, 10, valid), null);
  assert.equal(screenToLocal(10, NaN, valid), null);
  assert.equal(screenToLocal(10, 10, null), null);
  assert.equal(screenToLocal(10, 10, { ...valid, a: 0 }), null);
  assert.equal(screenToLocal(10, 10, { ...valid, e: '0' }), null);
});

test('placement clamps the whole dish to the table and refuses duplicates and invalid input', () => {
  const game = new Game();
  assert.equal(game.place('food1', -20, 2000).adjusted, true);
  checkLayout(game);
  assert.equal(game.place('food1', 400, 500).reason, 'duplicate');
  assert.equal(game.place('bogus', 400, 500).reason, 'unknown');
  assert.equal(game.place('food2', NaN, 500).reason, 'invalid');
  assert.equal(game.place('food2', 400, Infinity).reason, 'invalid');
  assert.equal(game.items.length, 1);
  assert.equal(game.history.length, 1);
});

test('nearby overlapping drop snaps to free space without moving another dish', () => {
  const game = new Game();
  game.place('food1', 400, 500);
  const first = { ...game.items[0] };
  const result = game.place('food2', 400, 500);
  assert.equal(result.ok, true);
  assert.equal(result.adjusted, true);
  assert.deepEqual(game.items[0], first);
  assert.ok(Math.hypot(game.items[1].x - 400, game.items[1].y - 500) <= 140 + 1e-7);
  checkLayout(game);
});

test('crowded area refuses a drop instead of teleporting across the table', () => {
  const game = new Game();
  for (let index = 0; index < 9; index++) {
    const result = game.place(ITEMS[index].id, 240 + (index % 3) * 140, 310 + Math.floor(index / 3) * 125);
    assert.equal(result.ok, true);
  }
  const before = JSON.stringify(game.items);
  const history = game.history.length;
  const result = game.place('food10', 380, 435);
  assert.deepEqual(result, { ok: false, reason: 'occupied' });
  assert.equal(JSON.stringify(game.items), before);
  assert.equal(game.history.length, history);
});

test('move and both rotation directions respect rotated bounds and collisions', () => {
  const game = new Game();
  game.place('food4', 400, 500);
  game.place('food2', 550, 500);
  assert.equal(game.rotate('food4').ok, true);
  assert.equal(game.items[0].angle, 30);
  assert.equal(game.rotate('food4', -60).ok, true);
  assert.equal(game.items[0].angle, 330);
  assert.equal(game.move('food4', -1000, -1000).ok, true);
  checkLayout(game);
  assert.equal(game.rotate('food4', 90).ok, true);
  checkLayout(game);
  assert.equal(game.move('food4', 550, 500).ok, true);
  checkLayout(game);
  assert.equal(game.move('food16', 400, 400).reason, 'missing');
  assert.equal(game.rotate('food4', NaN).reason, 'invalid');
});

test('undo restores dishes, movement, rotation, removal and cloth choices', () => {
  const game = new Game();
  const snapshots = [];
  const remember = () => snapshots.push({ items: JSON.parse(JSON.stringify(game.items)), cloth: game.cloth });
  remember(); game.place('food1', 300, 400);
  remember(); game.setCloth(4);
  remember(); game.move('food1', 450, 600);
  remember(); game.rotate('food1', -30);
  remember(); game.remove('food1');
  while (snapshots.length) {
    assert.equal(game.undo().ok, true);
    assert.deepEqual({ items: game.items, cloth: game.cloth }, snapshots.pop());
  }
  assert.equal(game.undo().ok, false);
  assert.equal(game.canUndo, false);
});

test('invalid and unchanged mutations create no history; history is capped at 50', () => {
  const game = new Game();
  for (const bad of [-1, 6, 2.5, NaN, '2']) assert.equal(game.setCloth(bad).ok, false);
  assert.equal(game.setCloth(0).changed, false);
  assert.equal(game.history.length, 0);
  game.place('food1', 400, 500);
  assert.equal(game.move('food1', 400, 500).changed, false);
  assert.equal(game.rotate('food1', 360).changed, false);
  assert.equal(game.remove('missing').ok, false);
  assert.equal(game.history.length, 1);
  for (let index = 0; index < 80; index++) game.setCloth(index % 6);
  assert.equal(game.history.length, 50);
  game.reset();
  assert.deepEqual(game.items, []);
  assert.equal(game.cloth, 0);
  assert.equal(game.canUndo, false);
});

test('all sixteen dishes fit, complete once, and undo or removal returns to editing', () => {
  const game = new Game();
  for (let index = 0; index < ITEMS.length; index++) {
    const x = 185 + (index % 4) * 140;
    const y = 210 + Math.floor(index / 4) * 195;
    assert.equal(game.place(ITEMS[index].id, x, y).ok, true);
    checkLayout(game);
    assert.equal(game.complete, index === ITEMS.length - 1);
  }
  assert.equal(game.items.length, 16);
  assert.equal(game.place('food16', 400, 500).reason, 'duplicate');
  game.undo();
  assert.equal(game.complete, false);
  game.place('food16', 605, 795);
  assert.equal(game.complete, true);
  game.remove('food1');
  assert.equal(game.complete, false);
});
