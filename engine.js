(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TableEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ITEMS = Object.freeze([
    { id: 'food1', name: 'Канапе', symbol: 'table-food-1', w: 120, h: 100 },
    { id: 'food2', name: 'Имбирный пряник', symbol: 'table-food-2', w: 120, h: 100 },
    { id: 'food3', name: 'Торт', symbol: 'table-food-3', w: 110, h: 100 },
    { id: 'food4', name: 'Молочный коктейль', symbol: 'table-food-4', w: 130, h: 100 },
    { id: 'food5', name: 'Запечённая птица', symbol: 'table-food-5', w: 120, h: 100 },
    { id: 'food6', name: 'Багет', symbol: 'table-food-6', w: 120, h: 100 },
    { id: 'food7', name: 'Шоколад', symbol: 'table-food-7', w: 120, h: 100 },
    { id: 'food8', name: 'Виноградный сок', symbol: 'table-food-8', w: 110, h: 90 },
    { id: 'food9', name: 'Стейк с гарниром', symbol: 'table-food-9', w: 100, h: 90 },
    { id: 'food10', name: 'Баночка печенья', symbol: 'table-food-10', w: 120, h: 100 },
    { id: 'food11', name: 'Бургер', symbol: 'table-food-11', w: 110, h: 100 },
    { id: 'food12', name: 'Клубника в шоколаде', symbol: 'table-food-12', w: 120, h: 100 },
    { id: 'food13', name: 'Лимонад', symbol: 'table-food-13', w: 100, h: 110 },
    { id: 'food14', name: 'Пирог', symbol: 'table-food-14', w: 110, h: 100 },
    { id: 'food15', name: 'Пицца', symbol: 'table-food-15', w: 120, h: 100 },
    { id: 'food16', name: 'Кофе с мороженым', symbol: 'table-food-16', w: 100, h: 110 }
  ].map(Object.freeze));
  const BOUNDS = Object.freeze({ left: 110, top: 110, right: 690, bottom: 930 });
  const GAP = 6;
  const definitions = new Map(ITEMS.map(item => [item.id, item]));
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const copyItems = items => items.map(item => ({ ...item }));
  const normalizeAngle = angle => ((angle % 360) + 360) % 360;

  // Browser pointer coordinates pass through the inverse of the actual SVG CTM.
  // The same calculation handles CSS rotations, offsets and responsive scaling.
  function screenToLocal(clientX, clientY, matrix) {
    if (!finite(clientX) || !finite(clientY) || !matrix) return null;
    const { a, b, c, d, e, f } = matrix;
    if (![a, b, c, d, e, f].every(finite)) return null;
    const determinant = a * d - b * c;
    if (!finite(determinant) || Math.abs(determinant) < 1e-12) return null;
    const dx = clientX - e;
    const dy = clientY - f;
    const point = {
      x: (d * dx - c * dy) / determinant,
      y: (a * dy - b * dx) / determinant
    };
    return finite(point.x) && finite(point.y) ? point : null;
  }

  function halfSize(id, angle) {
    const definition = definitions.get(id);
    const radians = angle * Math.PI / 180;
    const cosine = Math.abs(Math.cos(radians));
    const sine = Math.abs(Math.sin(radians));
    return {
      x: (definition.w * cosine + definition.h * sine) / 2,
      y: (definition.w * sine + definition.h * cosine) / 2
    };
  }

  class Game {
    constructor() { this.reset(); }

    reset() {
      this.items = [];
      this.cloth = 0;
      this.history = [];
    }

    get complete() { return this.items.length === ITEMS.length; }
    get canUndo() { return this.history.length > 0; }

    save() {
      this.history.push({ items: copyItems(this.items), cloth: this.cloth });
      if (this.history.length > 50) this.history.shift();
    }

    isFree(id, x, y, angle) {
      const half = halfSize(id, angle);
      if (x - half.x < BOUNDS.left - 1e-8 || x + half.x > BOUNDS.right + 1e-8 ||
          y - half.y < BOUNDS.top - 1e-8 || y + half.y > BOUNDS.bottom + 1e-8) return false;
      return this.items.every(item => {
        if (item.id === id) return true;
        const other = halfSize(item.id, item.angle);
        return Math.abs(x - item.x) >= half.x + other.x + GAP ||
          Math.abs(y - item.y) >= half.y + other.y + GAP;
      });
    }

    findPosition(id, x, y, angle) {
      const half = halfSize(id, angle);
      const origin = {
        x: clamp(x, BOUNDS.left + half.x, BOUNDS.right - half.x),
        y: clamp(y, BOUNDS.top + half.y, BOUNDS.bottom - half.y)
      };
      if (this.isFree(id, origin.x, origin.y, angle)) return origin;
      // Try nearby rings before declining a crowded location. Never displace
      // another dish, or teleport this one across the table.
      for (let radius = 20; radius <= 140; radius += 20) {
        const count = Math.ceil(Math.PI * 2 * radius / 20);
        for (let index = 0; index < count; index++) {
          const theta = Math.PI * 2 * index / count;
          const candidate = {
            x: origin.x + Math.cos(theta) * radius,
            y: origin.y + Math.sin(theta) * radius
          };
          if (this.isFree(id, candidate.x, candidate.y, angle)) return candidate;
        }
      }
      return null;
    }

    place(id, x, y) {
      if (!definitions.has(id)) return { ok: false, reason: 'unknown' };
      if (!finite(x) || !finite(y)) return { ok: false, reason: 'invalid' };
      if (this.items.some(item => item.id === id)) return { ok: false, reason: 'duplicate' };
      const position = this.findPosition(id, x, y, 0);
      if (!position) return { ok: false, reason: 'occupied' };
      this.save();
      this.items.push({ id, x: position.x, y: position.y, angle: 0 });
      return { ok: true, adjusted: position.x !== x || position.y !== y };
    }

    move(id, x, y) {
      const item = this.items.find(candidate => candidate.id === id);
      if (!item) return { ok: false, reason: 'missing' };
      if (!finite(x) || !finite(y)) return { ok: false, reason: 'invalid' };
      const position = this.findPosition(id, x, y, item.angle);
      if (!position) return { ok: false, reason: 'occupied' };
      const adjusted = position.x !== x || position.y !== y;
      if (position.x === item.x && position.y === item.y) return { ok: true, adjusted, changed: false };
      this.save();
      item.x = position.x;
      item.y = position.y;
      return { ok: true, adjusted, changed: true };
    }

    rotate(id, delta = 30) {
      const item = this.items.find(candidate => candidate.id === id);
      if (!item) return { ok: false, reason: 'missing' };
      if (!finite(delta)) return { ok: false, reason: 'invalid' };
      const angle = normalizeAngle(item.angle + delta);
      if (angle === item.angle) return { ok: true, adjusted: false, changed: false };
      const position = this.findPosition(id, item.x, item.y, angle);
      if (!position) return { ok: false, reason: 'occupied' };
      this.save();
      const adjusted = item.x !== position.x || item.y !== position.y;
      Object.assign(item, position, { angle });
      return { ok: true, adjusted, changed: true };
    }

    remove(id) {
      const index = this.items.findIndex(candidate => candidate.id === id);
      if (index < 0) return { ok: false, reason: 'missing' };
      this.save();
      this.items.splice(index, 1);
      return { ok: true };
    }

    setCloth(index) {
      if (!Number.isInteger(index) || index < 0 || index > 5) return { ok: false, reason: 'invalid' };
      if (index === this.cloth) return { ok: true, changed: false };
      this.save();
      this.cloth = index;
      return { ok: true, changed: true };
    }

    undo() {
      const snapshot = this.history.pop();
      if (!snapshot) return { ok: false, reason: 'empty' };
      this.items = copyItems(snapshot.items);
      this.cloth = snapshot.cloth;
      return { ok: true };
    }
  }

  return { Game, ITEMS, BOUNDS, GAP, screenToLocal };
});
