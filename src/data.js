'use strict';
/*
 * 杂交草坪 · 数据层
 * 常量、植物/杂交/僵尸数据、波次表。改数值时同步 /data/*.json。
 */

/* ================= 基础常量 ================= */
const W = 960, H = 560;
const COLS = 9, ROWS = 5, CW = 88, CH = 100;
const OX = 96, OY = 36;
const FIELD_W = COLS * CW;
const LX = OX + FIELD_W;           // 草坪右边界 = 888
const ZOMBIE_SPAWN_X = 926;

/* ================= 植物数据 ================= */
const PLANTS = {
  sunflower: {
    key: 'sunflower', name: '向日葵', cost: 50, cd: 5, hp: 300,
    kind: 'produce', interval: 5.5, produce: 25, body: '#f7cf3a',
    desc: '每 5.5 秒产出 25 阳光，是草坪的现金流。'
  },
  peashooter: {
    key: 'peashooter', name: '豌豆射手', cost: 100, cd: 6, hp: 300,
    kind: 'shoot', interval: 1.4, damage: 25, body: '#5fbf3a',
    desc: '每 1.4 秒射出一颗豌豆，造成 25 点伤害。'
  },
  wallnut: {
    key: 'wallnut', name: '坚果墙', cost: 50, cd: 20, hp: 1200,
    kind: 'wall', body: '#c08a4a',
    desc: '1200 点生命的肉盾，用来拖住僵尸的脚步。'
  },
  snowpea: {
    key: 'snowpea', name: '寒冰射手', cost: 175, cd: 8, hp: 300,
    kind: 'shoot', interval: 1.4, damage: 25, slow: true, body: '#6fd6e0',
    desc: '每 1.4 秒射击，命中后让僵尸减速 50%，持续 3 秒。'
  },
  cherry: {
    key: 'cherry', name: '樱桃炸弹', cost: 150, cd: 30, hp: 9999,
    kind: 'bomb', fuse: 1.2, damage: 1800, radius: 1.7, body: '#e0453a',
    desc: '落地 1.2 秒后爆炸，清掉周围一圈僵尸。'
  }
};

/* ================= 杂交植物 ================= */
const HYBRIDS = {
  icefire: {
    key: 'icefire', name: '冰焰豌豆', cost: 225, hp: 340,
    kind: 'shoot', interval: 1.0, damage: 30, slow: true, burn: true,
    body: '#9b6cf0', from: ['peashooter', 'snowpea'], hybrid: true,
    desc: '双色弹幕：命中减速并附加每秒 8 点灼烧，持续 3 秒。射速翻倍。'
  },
  cannon: {
    key: 'cannon', name: '炮台坚果', cost: 175, hp: 1600,
    kind: 'shoot', interval: 4, damage: 140, splash: true, big: true, range: 999,
    body: '#a9722f', from: ['wallnut', 'peashooter'], hybrid: true,
    desc: '1600 血的重装炮台，每 4 秒抛射一发炮弹，命中造成范围伤害。'
  },
  sunlot: {
    key: 'sunlot', name: '日光花圃', cost: 125, hp: 800,
    kind: 'produce', interval: 5, produce: 50,
    body: '#f2b93c', from: ['sunflower', 'wallnut'], hybrid: true,
    desc: '800 血的产阳光植物，每 5 秒产出 50，前线也能稳定供能。'
  },
  frostcore: {
    key: 'frostcore', name: '寒霜核心', cost: 275, hp: 9999,
    kind: 'bomb', fuse: 1.0, damage: 700, freezeAll: true,
    body: '#7fd9ff', from: ['cherry', 'snowpea'], hybrid: true,
    desc: '全场 700 点伤害 + 全体冻结 6 秒，是保命用的终局按钮。'
  }
};

const CARD_ORDER = ['sunflower', 'peashooter', 'wallnut', 'snowpea', 'cherry'];

/* ================= 僵尸数据 ================= */
const ZOMBIES = {
  normal: { key: 'normal', name: '普通僵尸', hp: 200, speed: 21, dps: 26, color: '#7fa35a' },
  cone: { key: 'cone', name: '路障僵尸', hp: 420, speed: 20, dps: 26, color: '#7fa35a' },
  bucket: { key: 'bucket', name: '铁桶僵尸', hp: 760, speed: 18, dps: 30, color: '#729252' },
  runner: { key: 'runner', name: '疾行僵尸', hp: 170, speed: 34, dps: 22, color: '#8db36a' }
};

/* ================= 波次 ================= */
const WAVES = [
  { t: 26, list: ['normal'] },
  { t: 48, list: ['normal', 'normal'] },
  { t: 72, list: ['normal', 'cone'] },
  { t: 92, list: ['cone', 'normal'] },
  { t: 120, list: ['normal', 'normal', 'cone'] },
  { t: 150, list: ['bucket', 'normal'] },
  { t: 182, list: ['cone', 'cone', 'normal'] },
  { t: 216, list: ['runner', 'runner', 'bucket'] },
  { t: 252, list: ['bucket', 'bucket', 'cone', 'normal'] },
  { t: 292, list: ['bucket', 'bucket', 'cone', 'cone', 'runner', 'runner', 'normal', 'normal'], final: true }
];

// 草坪草叶点缀（固定位置，避免逐帧闪烁）
const TUFTS = [];
for (let i = 0; i < 300; i++) {
  TUFTS.push({
    x: OX + Math.random() * FIELD_W,
    y: OY + Math.random() * ROWS * CH,
    h: 3 + Math.random() * 4,
    a: 0.08 + Math.random() * 0.12
  });
}

/* ================= 公共绘制工具 ================= */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
