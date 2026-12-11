// 无浏览器冒烟测试：mock DOM + Canvas2D，跑真实游戏逻辑，并用一个简易 AI 经营草坪
'use strict';
const fs = require('fs');
const path = require('path');

let rafCb = null;
global.requestAnimationFrame = function (cb) { rafCb = cb; return 1; };

function mkEl(tag) {
  const el = {
    tagName: tag || 'div',
    children: [],
    style: {},
    dataset: {},
    _h: {},
    _cls: new Set(),
    textContent: '',
    _html: '',
    classList: {
      add: function () { for (var i = 0; i < arguments.length; i++) el._cls.add(arguments[i]); },
      remove: function () { for (var i = 0; i < arguments.length; i++) el._cls.delete(arguments[i]); },
      toggle: function (c, f) {
        var has = el._cls.has(c);
        var want = (f === undefined) ? !has : !!f;
        if (want) el._cls.add(c); else el._cls.delete(c);
        return want;
      },
      contains: function (c) { return el._cls.has(c); }
    },
    appendChild: function (c) { el.children.push(c); return c; },
    addEventListener: function (t, fn) { (el._h[t] = el._h[t] || []).push(fn); },
    removeEventListener: function () {},
    querySelector: function () { return mkEl('span'); },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: 960, height: 560 }; },
    getContext: function () { return makeCtx(); },
    dispatch: function (t, ev) { (el._h[t] || []).forEach(function (fn) { fn(ev || {}); }); }
  };
  Object.defineProperty(el, 'innerHTML', {
    get: function () { return el._html; },
    set: function (v) { el._html = v; el.children = []; }
  });
  return el;
}

function makeCtx() {
  const store = {};
  return new Proxy(store, {
    get: function (t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') {
        return function () { return { addColorStop: function () {} }; };
      }
      if (k === 'measureText') return function () { return { width: 12 }; };
      if (k in t) return t[k];
      return function () {};
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}

const els = {};
['cv', 'sunval', 'waveval', 'nextval', 'livesval', 'cards', 'toast', 'codex', 'banner', 'codexBtn', 'againBtn'].forEach(function (id) {
  els[id] = mkEl(id === 'cv' ? 'canvas' : 'div');
});

global.document = {
  getElementById: function (id) { return els[id] || mkEl(); },
  createElement: function (tag) { return mkEl(tag); },
  addEventListener: function () {}
};

const code = ['data.js', 'draw.js', 'game.js']
  .map(function (f) { return fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'); })
  .join('\n');
eval(code);

/* ---------------- 驱动工具 ---------------- */
let t = 0;
const CARD = { sunflower: 0, peashooter: 1, wallnut: 2, snowpea: 3, cherry: 4 };

function tap(x, y) {
  els.cv.dispatch('click', { clientX: x, clientY: y, preventDefault: function () {} });
}
function pickCard(key) { els.cards.children[CARD[key]].dispatch('click', {}); }
function cell(c, r) { return { x: 96 + c * 88 + 44, y: 36 + r * 100 + 50 }; }

function clearSel() {
  Array.prototype.forEach.call(els.cards.children, function (el) {
    if (el.classList.contains('sel')) el.dispatch('click', {});
  });
}

let sweepIdx = 0;
const SWEEP = [];
for (let gy = 0; gy < 5; gy++) {
  for (let gx = 0; gx < 8; gx++) SWEEP.push([130 + gx * 95, 80 + gy * 90]);
}

function sweepSun() {
  clearSel();
  // 轮流扫过整片草坪，模拟玩家逐块点阳光
  for (let i = 0; i < 4; i++) {
    const p = SWEEP[sweepIdx++ % SWEEP.length];
    tap(p[0], p[1]);
  }
}

function step(seconds, autoSweep) {
  const frames = Math.max(1, Math.round(seconds / 0.016));
  for (let i = 0; i < frames; i++) {
    t += 16;
    if (autoSweep) sweepSun();
    const cb = rafCb; rafCb = null;
    if (!cb) throw new Error('主循环中断');
    cb(t);
  }
}

function wave() { return parseInt(els.waveval.textContent, 10) || 0; }
function S() { return globalThis.__HL.state(); }

const log = [];
function check(name, cond, extra) {
  log.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  (' + extra + ')' : ''));
  if (!cond) process.exitCode = 1;
}

function place(key, c, r) {
  const before = S().sun;
  clearSel();
  pickCard(key);
  const p = cell(c, r);
  tap(p.x, p.y);
  step(0.05, false);
  return S().sun < before;
}

/* ---------------- 基础机制 ---------------- */
pickCard('sunflower');
tap(cell(1, 2).x, cell(1, 2).y);
step(0.1, false);
check('初始 175 阳光，种向日葵后剩 125', S().sun === 125, '当前 ' + S().sun);

clearSel();
pickCard('sunflower');
tap(cell(2, 2).x, cell(2, 2).y);
step(0.1, false);
check('冷却期内同一张卡不能再种', S().sun === 125 && S().plants.length === 1, '株数 ' + S().plants.length);

let gotSun = false;
for (let i = 0; i < 30 && !gotSun; i++) {
  step(1, true);
  const arr = S().suns;
  if (arr.length) {
    const s0 = arr[0];
    const before = S().sun;
    tap(s0.x, s0.y);            // 精确点击阳光
    step(0.02, false);
    gotSun = S().sun > before;
  }
}
check('天空阳光可被拾取', gotSun, '当前 ' + S().sun);

/* ---------------- 简易 AI 经营 ---------------- */
function emptyInRow(r, cols) {
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const used = S().plants.some(function (p) { return p.row === r && p.col === c; });
    if (!used) return c;
  }
  return -1;
}

function aiTick() {
  const st = S();
  if (st.status !== 'playing') return;
  const flowers = st.plants.filter(function (p) { return p.key === 'sunflower' || p.key === 'sunlot'; }).length;
  const shooters = st.plants.filter(function (p) { return p.def.kind === 'shoot'; }).length;

  const needFlower = flowers < 4 || (flowers < 7 && shooters >= 4 && st.sun > 200);
  if (needFlower && st.sun >= 50) {
    for (let r = 0; r < 5; r++) {
      const c = emptyInRow(r, [0, 1, 2]);
      if (c >= 0 && place('sunflower', c, r)) return;
    }
  }
  if (st.sun >= 100 && shooters < 16) {
    for (let col of [3, 4, 5, 6]) {
      for (let r = 0; r < 5; r++) {
        if (!st.plants.some(function (p) { return p.row === r && p.col === col; }) ) {
          if (place('peashooter', col, r)) return;
        }
      }
    }
  }
  if (st.sun >= 225) {
    for (let i = 0; i < st.plants.length; i++) {
      const p = st.plants[i];
      if (p.key === 'peashooter' && place('snowpea', p.col, p.row)) return;
    }
  }
  if (st.sun >= 50) {
    for (let r = 0; r < 5; r++) {
      if (!S().plants.some(function (p) { return p.row === r && p.col === 8; })) {
        if (place('wallnut', 8, r)) return;
      }
    }
  }
}

let maxWave = 0;
let guard = 0;
while (guard < 1500 && S().status === "playing") {
  step(0.5, true);
  for (let k = 0; k < 4; k++) aiTick();
  if (process.env.HL_DIAG && guard % 20 === 0) {
    const d = S();
    console.log('[diag] t=' + Math.round(d.time) + ' wave=' + d.wave + ' lives=' + d.lives + ' sun=' + d.sun +
      ' shooters=' + d.plants.filter(function (p) { return p.def.kind === 'shoot'; }).length +
      ' z=[' + d.zombies.map(function (z) { return z.def.key + ' r' + z.row + ' x' + Math.round(z.x) + ' hp' + Math.round(z.hp); }).join(' | ') + ']');
  }
  maxWave = Math.max(maxWave, wave());
  guard++;
}

check('至少推进到第 6 波', maxWave >= 6, '最远第 ' + maxWave + ' 波');
check('杂交植物被生产出来', S().plants.some(function (p) { return p.def.hybrid; }), '场上 ' + S().plants.length + ' 株');
check('游戏状态合法', ['playing', 'win', 'lose'].indexOf(S().status) >= 0, S().status);
check('生命值在 0~3 之间', S().lives >= 0 && S().lives <= 3, String(S().lives));

const st = S();
console.log(log.join('\n'));
console.log('guard=' + guard + ' 模拟时长=' + Math.round(st.time) + 's');
console.log('最终：状态=' + st.status + ' 波次=' + wave() + ' 生命=' + st.lives +
  ' 击杀=' + st.kills + ' 植株=' + st.plants.length + ' 阳光=' + st.sun);

/* ---------------- 重开 ---------------- */
els.againBtn.dispatch('click', {});
step(0.1, false);
check('重开后阳光 175 / 波次 0 / 生命 3',
  S().sun === 175 && S().wave === 0 && S().lives === 3 && S().plants.length === 0,
  '阳光 ' + S().sun + ' 波次 ' + S().wave);
console.log(log.slice(-1)[0]);
