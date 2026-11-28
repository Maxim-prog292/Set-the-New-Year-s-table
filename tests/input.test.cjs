const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../engine.js');
const production = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');

// A small event/DOM surface is enough to run the production handlers unchanged.
// The actual coordinate conversion, collision rules and game state remain real.
class Surface {
  constructor() { this.handlers = new Map(); }
  addEventListener(type, listener) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(listener);
  }
  dispatch(type, fields = {}) {
    const event = { type, target: this, button: 0, pointerId: 1, pointerType: 'mouse',
      clientX: 0, clientY: 0, buttons: 1, detail: 1, preventDefault() {}, ...fields };
    for (const handler of this.handlers.get(type) || []) handler(event);
    if (typeof this['on' + type] === 'function') this['on' + type](event);
    return event;
  }
}

class Element extends Surface {
  constructor(tag = 'div') {
    super();
    this.tagName = tag;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.className = '';
    this.textContent = '';
    this.classList = {
      contains: name => this.className.split(/\s+/).includes(name),
      add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
      remove: (...names) => { this.className = this.className.split(/\s+/).filter(name => !names.includes(name)).join(' '); },
      toggle: (name, force) => {
        const enabled = force === undefined ? !this.classList.contains(name) : !!force;
        this.classList[enabled ? 'add' : 'remove'](name);
        return enabled;
      }
    };
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === 'class') this.className = String(value);
    if (name.startsWith('data-')) this.dataset[name.slice(5)] = String(value);
  }
  append(...elements) {
    for (const element of elements) {
      if (element.parentElement) element.remove();
      element.parentElement = this;
      this.children.push(element);
    }
  }
  replaceChildren(...elements) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.append(...elements);
  }
  remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  setPointerCapture(id) { this.capturedPointer = id; }
  releasePointerCapture(id) { if (this.capturedPointer === id) this.capturedPointer = null; }
  focus() {}
  matches(selector) {
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    const dataId = selector.match(/^\[data-id="([^"]+)"\]$/);
    return !!dataId && this.dataset.id === dataId[1];
  }
  closest(selector) {
    for (let candidate = this; candidate; candidate = candidate.parentElement) {
      if (candidate.matches(selector)) return candidate;
    }
    return null;
  }
  querySelectorAll(selector) {
    const selectors = selector.split(',');
    const result = [];
    function visit(parent) {
      for (const child of parent.children) {
        if (selectors.some(option => child.matches(option))) result.push(child);
        visit(child);
      }
    }
    visit(this);
    return result;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function harness() {
  const body = new Element('body');
  const ids = new Map();
  const document = {
    body,
    getElementById(id) {
      if (!ids.has(id)) {
        const element = new Element();
        element.id = id;
        ids.set(id, element);
        body.append(element);
      }
      return ids.get(id);
    },
    createElement: tag => new Element(tag),
    createElementNS: (_namespace, tag) => new Element(tag),
    querySelectorAll: selector => body.querySelectorAll(selector)
  };
  const window = new Surface();
  const matrix = { a: 0, b: -0.6, c: 0.6, d: 0, e: 80, f: 1000 };
  const scene = document.getElementById('table-scene');
  scene.getScreenCTM = () => matrix;
  let game;
  class ObservedGame extends engine.Game { constructor() { super(); game = this; } }
  const context = vm.createContext({
    document, window, innerWidth: 1920, innerHeight: 1080,
    TableEngine: { ...engine, Game: ObservedGame },
    TableArt: {
      clothNames: ['Снежная', 'Красная', 'Зелёная', 'Золотая', 'Синяя', 'Клетчатая'],
      renderTable: node => node.replaceChildren(),
      use: () => {}, makePreview: () => {}
    }
  });
  vm.runInContext(production, context, { filename: 'table-production-script.js' });
  const get = id => document.getElementById(id);
  const click = id => get(id).dispatch('click');
  click('start-button');
  click('food-tab');
  function screen(x, y, pointerType = 'mouse', pointerId = 1) {
    return { clientX: matrix.a * x + matrix.c * y + matrix.e,
      clientY: matrix.b * x + matrix.d * y + matrix.f, pointerType, pointerId };
  }
  function card(id) { return get('food-grid').querySelector(`[data-id="${id}"]`); }
  function down(id, pointerType = 'mouse', pointerId = 1) {
    const source = card(id);
    source.dispatch('pointerdown', { clientX: 900, clientY: 450, pointerType, pointerId });
    return source;
  }
  function drag(id, x, y, pointerType = 'mouse', pointerId = 1) {
    down(id, pointerType, pointerId);
    window.dispatch('pointermove', screen(x, y, pointerType, pointerId));
    window.dispatch('pointerup', { ...screen(x, y, pointerType, pointerId), buttons: 0 });
  }
  return { body, ids, get, scene, window, context, game, matrix, screen, card, down, drag, click };
}

function position(game, id) { return game.items.find(item => item.id === id); }
function near(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`); }

test('production mouse drag uses the inverse −90° display matrix', () => {
  const h = harness();
  assert.equal(h.get('portrait-stage').dataset.rotation, '-90');
  h.drag('food1', 320, 420);
  assert.equal(h.game.items.length, 1);
  near(position(h.game, 'food1').x, 320);
  near(position(h.game, 'food1').y, 420);
  const rendered = h.scene.querySelector('[data-id="food1"]');
  assert.equal(rendered.attributes.transform, 'translate(320 420) rotate(0)');
  assert.equal(h.body.querySelectorAll('.drag-ghost').length, 0);
});

test('production touch drag and tap-select/tap-place share the same coordinates', () => {
  const h = harness();
  h.drag('food2', 340, 450, 'touch', 8);
  near(position(h.game, 'food2').x, 340);
  near(position(h.game, 'food2').y, 450);
  h.down('food3', 'touch', 9);
  h.window.dispatch('pointerup', { pointerId: 9, pointerType: 'touch' });
  assert.equal(h.game.items.length, 1, 'selecting the card alone does not add a dish');
  const point = h.screen(550, 700, 'touch', 10);
  h.scene.dispatch('pointerdown', point);
  h.window.dispatch('pointerup', point);
  near(position(h.game, 'food3').x, 550);
  near(position(h.game, 'food3').y, 700);
});

test('lostpointercapture does not discard an active drag before pointerup', () => {
  const h = harness();
  const source = h.down('food1');
  h.window.dispatch('pointermove', h.screen(300, 450));
  source.dispatch('lostpointercapture', { pointerId: 1 });
  h.window.dispatch('lostpointercapture', { pointerId: 1, target: source });
  h.window.dispatch('pointerup', h.screen(310, 460));
  assert.equal(h.game.items.length, 1);
  near(position(h.game, 'food1').x, 310);
  near(position(h.game, 'food1').y, 460);
});

test('pointercancel removes the ghost and never places the cancelled dish', () => {
  const h = harness();
  h.down('food1', 'touch', 5);
  h.window.dispatch('pointermove', h.screen(300, 450, 'touch', 5));
  assert.equal(h.body.querySelectorAll('.drag-ghost').length, 1);
  h.window.dispatch('pointercancel', { pointerId: 5, pointerType: 'touch' });
  h.window.dispatch('pointerup', h.screen(300, 450, 'touch', 5));
  assert.equal(h.game.items.length, 0);
  assert.equal(h.body.querySelectorAll('.drag-ghost').length, 0);
});

test('resize cancels a gesture so an old coordinate transform cannot place a dish', () => {
  const h = harness();
  h.down('food4', 'touch', 12);
  h.window.dispatch('pointermove', h.screen(300, 450, 'touch', 12));
  h.context.innerWidth = 900;
  h.context.innerHeight = 1600;
  h.window.dispatch('resize');
  assert.equal(h.get('portrait-stage').dataset.rotation, '0');
  h.window.dispatch('pointerup', h.screen(300, 450, 'touch', 12));
  assert.equal(h.game.items.length, 0);
  assert.equal(h.body.querySelectorAll('.drag-ghost').length, 0);
});

test('a second touch cannot replace or finish the primary touch gesture', () => {
  const h = harness();
  h.down('food1', 'touch', 1);
  h.down('food2', 'touch', 2);
  h.window.dispatch('pointermove', h.screen(500, 600, 'touch', 2));
  h.window.dispatch('pointerup', h.screen(500, 600, 'touch', 2));
  assert.equal(h.game.items.length, 0);
  h.window.dispatch('pointermove', h.screen(300, 450, 'touch', 1));
  h.window.dispatch('pointerup', h.screen(300, 450, 'touch', 1));
  assert.equal(h.game.items.length, 1);
  assert.equal(h.game.items[0].id, 'food1');
});

test('dragging an existing dish preserves its local grab offset after rotation', () => {
  const h = harness();
  h.drag('food1', 300, 400);
  const placed = h.scene.querySelector('[data-id="food1"]');
  const grab = h.screen(330, 380, 'touch', 17);
  h.scene.dispatch('pointerdown', { ...grab, target: placed });
  h.window.dispatch('pointermove', h.screen(600, 700, 'touch', 17));
  h.window.dispatch('pointerup', h.screen(600, 700, 'touch', 17));
  assert.equal(h.game.items.length, 1);
  near(position(h.game, 'food1').x, 570);
  near(position(h.game, 'food1').y, 720);
});

test('a missed mouse pointerup is recovered once when buttons becomes zero', () => {
  const h = harness();
  h.down('food1');
  h.window.dispatch('pointermove', h.screen(300, 450));
  h.window.dispatch('pointermove', { ...h.screen(320, 470), buttons: 0 });
  h.window.dispatch('pointerup', { ...h.screen(320, 470), buttons: 0 });
  assert.equal(h.game.items.length, 1);
  assert.equal(h.game.history.length, 1);
  near(position(h.game, 'food1').x, 320);
  near(position(h.game, 'food1').y, 470);
});
