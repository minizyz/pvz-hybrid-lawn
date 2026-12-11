'use strict';
/*
 * 杂交草坪 · 绘制层
 * 全部美术由 Canvas 2D 代码绘制，不含任何外部资源。
 */

/* ================= 场景 ================= */
function drawField() {
  ctx.fillStyle = '#101c15';
  ctx.fillRect(0, 0, W, H);
  // 草坪底色一直铺到画布底部，避免出现黑边
  ctx.fillStyle = '#3c7031';
  ctx.fillRect(OX, OY, FIELD_W, H - OY);

  // 左侧房屋外墙
  const g = ctx.createLinearGradient(0, 0, OX, 0);
  g.addColorStop(0, '#333f2f');
  g.addColorStop(1, '#1c2620');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, OX, H);
  ctx.strokeStyle = 'rgba(0,0,0,.22)';
  ctx.lineWidth = 1;
  for (let y = 8; y < H; y += 22) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(OX, y); ctx.stroke();
    const off = (Math.floor(y / 22) % 2) ? 0 : 22;
    for (let x = off; x < OX; x += 44) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 22); ctx.stroke();
    }
  }
  // 窗户
  ctx.fillStyle = 'rgba(247,207,58,.18)';
  ctx.fillRect(18, 112, 54, 46);
  ctx.strokeStyle = '#4a5c44';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 112, 54, 46);
  ctx.beginPath();
  ctx.moveTo(45, 112); ctx.lineTo(45, 158);
  ctx.moveTo(18, 135); ctx.lineTo(72, 135);
  ctx.stroke();
  const wg = ctx.createRadialGradient(45, 135, 4, 45, 135, 70);
  wg.addColorStop(0, 'rgba(247,207,58,.20)');
  wg.addColorStop(1, 'rgba(247,207,58,0)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 80, OX + 40, 140);
  // 门
  ctx.fillStyle = '#41321f';
  ctx.fillRect(16, 380, 48, 120);
  ctx.strokeStyle = '#5a4630';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 380, 48, 120);
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(56, 442, 3.4, 0, Math.PI * 2); ctx.fill();

  // 草坪
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#4b8b3d' : '#559a41';
      ctx.fillRect(OX + c * CW, OY + r * CH, CW, CH);
    }
  }
  // 草叶
  ctx.strokeStyle = '#2f6b28';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < TUFTS.length; i++) {
    const tf = TUFTS[i];
    ctx.globalAlpha = tf.a;
    ctx.beginPath();
    ctx.moveTo(tf.x, tf.y);
    ctx.lineTo(tf.x - 2, tf.y - tf.h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 草坪网格暗线
  ctx.strokeStyle = 'rgba(20, 50, 20, .16)';
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath(); ctx.moveTo(OX + i * CW, OY); ctx.lineTo(OX + i * CW, OY + ROWS * CH); ctx.stroke();
  }
  for (let i = 0; i <= ROWS; i++) {
    ctx.beginPath(); ctx.moveTo(OX, OY + i * CH); ctx.lineTo(LX, OY + i * CH); ctx.stroke();
  }

  // 草坪右边界阴影
  const edge = ctx.createLinearGradient(LX - 16, 0, LX + 6, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = edge;
  ctx.fillRect(LX - 16, OY, 22, ROWS * CH);

  // 右侧土路
  const rg = ctx.createLinearGradient(LX, 0, W, 0);
  rg.addColorStop(0, '#4a3d2b');
  rg.addColorStop(1, '#2c241a');
  ctx.fillStyle = rg;
  ctx.fillRect(LX, 0, W - LX, H);

  // 上下边缘阴影
  const top = ctx.createLinearGradient(0, 0, 0, OY);
  top.addColorStop(0, 'rgba(0,0,0,.55)');
  top.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = top;
  ctx.fillRect(OX, 0, FIELD_W, OY);

  const bot = ctx.createLinearGradient(0, OY + ROWS * CH, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)');
  bot.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = bot;
  ctx.fillRect(OX, OY + ROWS * CH, FIELD_W, H - OY - ROWS * CH);
}

function drawHover() {
  if (!S.selected || !S.hover) return;
  const r = S.hover.r, c = S.hover.c;
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
  const x = OX + c * CW, y = OY + r * CH;
  const exist = plantAt(r, c);
  let color = 'rgba(255,255,255,.18)';
  if (exist) {
    const rec = findRecipe(exist.key, S.selected);
    color = rec ? 'rgba(155,108,240,.35)' : 'rgba(224,69,58,.28)';
  }
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
  ctx.strokeStyle = exist ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, CW - 4, CH - 4);
}

/* ================= 植物 ================= */
function drawSunflower(p) {
  const bob = Math.sin(p.age * 2.2) * 2;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // 花瓣
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + p.age * 0.4;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath();
    ctx.ellipse(0, -18, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#b8801f';
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5210';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 茎
  ctx.strokeStyle = '#3f7a2e';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(p.x, p.y + 12); ctx.lineTo(p.x, p.y + 40); ctx.stroke();
}

function drawShooter(p, color, dual) {
  const bob = Math.sin(p.age * 3) * 1.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.lineCap = 'round';

  // 茎与叶
  ctx.strokeStyle = '#3b7a2b';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 44); ctx.stroke();
  ctx.fillStyle = '#4f9e35';
  ctx.beginPath(); ctx.ellipse(-19, 30, 13, 6, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(19, 34, 13, 6, 0.35, 0, Math.PI * 2); ctx.fill();

  // 炮管（先画，被头部遮住根部）
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2b5a1f';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(22, -6, 12, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1d3a14';
  ctx.beginPath(); ctx.ellipse(30, -6, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();

  // 头
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(-2, -4, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  ctx.beginPath(); ctx.arc(-9, -12, 6, 0, Math.PI * 2); ctx.fill();
  // 眼睛
  ctx.fillStyle = '#15300f';
  ctx.beginPath(); ctx.arc(1, -9, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-10, -11, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(2, -10.2, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-9, -12.2, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWallnut(p) {
  const ratio = p.hp / p.maxHp;
  const wob = Math.sin(p.age * 1.5) * 1;
  ctx.save();
  ctx.translate(p.x + wob, p.y);
  ctx.fillStyle = '#c08a4a';
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a06f38';
  ctx.beginPath(); ctx.ellipse(0, 14, 22, 18, 0, 0, Math.PI * 2); ctx.fill();
  // 裂纹
  if (ratio < 0.66) {
    ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-2, -6); ctx.lineTo(-10, 2); ctx.stroke();
  }
  if (ratio < 0.33) {
    ctx.beginPath(); ctx.moveTo(12, -16); ctx.lineTo(6, -2); ctx.lineTo(14, 8); ctx.stroke();
  }
  ctx.fillStyle = '#33220f';
  ctx.beginPath(); ctx.arc(-8, -4, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -4, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33220f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-1, 6, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}

function drawCherry(p) {
  const t = 1 - p.fuse / p.def.fuse;
  const sc = 1 + Math.sin(t * Math.PI) * 0.25;
  ctx.save();
  ctx.translate(p.x, p.y + 4);
  ctx.scale(sc, sc);
  ctx.strokeStyle = '#4c8a33'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(-2, -26, 6, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.quadraticCurveTo(6, -24, 6, -20); ctx.stroke();
  [[-11, 2], [11, 2]].forEach(function (o) {
    ctx.fillStyle = '#d93b2c';
    ctx.beginPath(); ctx.arc(o[0], o[1], 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(o[0] - 5, o[1] - 5, 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

function drawIceFire(p) {
  const bob = Math.sin(p.age * 5) * 1.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.lineCap = 'round';

  // 双色光晕
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
  glow.addColorStop(0, 'rgba(190,150,255,.30)');
  glow.addColorStop(0.55, 'rgba(140,210,255,.12)');
  glow.addColorStop(1, 'rgba(140,210,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();

  // 茎与叶
  ctx.strokeStyle = '#3b7a2b';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 44); ctx.stroke();
  ctx.fillStyle = '#4f9e35';
  ctx.beginPath(); ctx.ellipse(-19, 30, 13, 6, -0.35, 0, Math.PI * 2); ctx.fill();

  // 上炮管（冰）
  ctx.fillStyle = '#8fd8ff';
  ctx.strokeStyle = '#3a6c8a';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(21, -13, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2f5a70';
  ctx.beginPath(); ctx.ellipse(29, -13, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  // 下炮管（焰）
  ctx.fillStyle = '#b98cff';
  ctx.strokeStyle = '#5b4590';
  ctx.beginPath(); ctx.ellipse(21, 1, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3378';
  ctx.beginPath(); ctx.ellipse(29, 1, 4, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  // 渐变头部
  const hg = ctx.createLinearGradient(-20, -20, 18, 16);
  hg.addColorStop(0, '#a97cff');
  hg.addColorStop(1, '#63cfe0');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(-2, -4, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a3f78';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 高光与眼睛
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.beginPath(); ctx.arc(-9, -12, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#15243a';
  ctx.beginPath(); ctx.arc(2, -7, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.arc(3, -8.4, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCannonNut(p) {
  ctx.save();
  ctx.translate(p.x, p.y + 4);
  ctx.fillStyle = '#8a5f2c';
  ctx.beginPath(); ctx.ellipse(0, 6, 28, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a9722f';
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 25, 0, 0, Math.PI * 2); ctx.fill();
  // 炮管
  ctx.fillStyle = '#4d5a4f';
  ctx.save();
  ctx.rotate(-0.35 + Math.sin(p.age * 0.8) * 0.03);
  roundRect(12, -14, 26, 13, 5); ctx.fill();
  ctx.fillStyle = '#2c372e';
  ctx.beginPath(); ctx.ellipse(37, -7, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 眼睛
  ctx.fillStyle = '#2a1c0b';
  ctx.beginPath(); ctx.arc(-7, -4, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -6, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a1c0b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(2, 10); ctx.stroke();
  ctx.restore();
}

function drawSunLot(p) {
  const bob = Math.sin(p.age * 2) * 2;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // 光晕
  const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
  gl.addColorStop(0, 'rgba(255,225,120,.5)');
  gl.addColorStop(1, 'rgba(255,225,120,0)');
  ctx.fillStyle = gl;
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
  // 花丛
  [[-13, 8], [13, 8], [0, -2]].forEach(function (o) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath();
      ctx.ellipse(o[0] + Math.cos(a) * 7, o[1] + Math.sin(a) * 7, 4, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c07d12';
    ctx.beginPath(); ctx.arc(o[0], o[1], 6, 0, Math.PI * 2); ctx.fill();
  });
  // 绿叶底座
  ctx.fillStyle = '#3f7a2e';
  ctx.beginPath(); ctx.ellipse(-16, 20, 14, 6, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(16, 20, 14, 6, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFrostCore(p) {
  const t = 1 - p.fuse / p.def.fuse;
  const sc = 1 + Math.sin(t * Math.PI) * 0.2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(sc, sc);
  const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
  gl.addColorStop(0, 'rgba(160,235,255,.6)');
  gl.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = gl;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  // 冰晶六边形
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * 20, py = Math.sin(a) * 20;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#a8ecff';
  ctx.fill();
  ctx.strokeStyle = '#e3fbff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#5fc4e8'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(a) * 14, -Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlant(p) {
  const k = p.key;
  const ratio = p.hp / p.maxHp;
  ctx.save();
  // 影子
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 40, 22, 7, 0, 0, Math.PI * 2); ctx.fill();

  // 种下时的弹跳
  if (p.pop > 0) {
    const s = 1 + p.pop * 0.5;
    ctx.translate(p.x, p.y);
    ctx.scale(s, 1 / s);
    ctx.translate(-p.x, -p.y);
  }

  if (k === 'sunflower') drawSunflower(p);
  else if (k === 'peashooter') drawShooter(p, '#61c43c', false);
  else if (k === 'snowpea') drawShooter(p, '#7fe0ea', false);
  else if (k === 'wallnut') drawWallnut(p);
  else if (k === 'cherry') drawCherry(p);
  else if (k === 'icefire') drawIceFire(p);
  else if (k === 'cannon') drawCannonNut(p);
  else if (k === 'sunlot') drawSunLot(p);
  else if (k === 'frostcore') drawFrostCore(p);

  // 受伤白闪
  if (p.hurt > 0) {
    ctx.fillStyle = 'rgba(255,80,60,' + (p.hurt * 2) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, Math.PI * 2); ctx.fill();
  }

  // 血量条（受伤后显示）
  if (ratio < 0.999 && p.def.kind !== 'bomb') {
    const w = 44, x = p.x - w / 2, y = p.y + 44;
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = ratio > 0.5 ? '#6fdc5a' : ratio > 0.25 ? '#f2c53d' : '#e0453a';
    ctx.fillRect(x, y, w * clamp(ratio, 0, 1), 4);
  }
  ctx.restore();
}

/* ================= 僵尸 ================= */
function drawZombie(z) {
  const x = z.x, y = z.y;
  const bob = Math.sin(S.time * 5 + z.seed) * 2;
  const swing = z.eating ? 0 : Math.sin(S.time * 6 + z.seed) * 5;

  ctx.save();
  ctx.lineCap = 'round';

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 30, 21, 6, 0, 0, Math.PI * 2); ctx.fill();

  // 腿
  ctx.strokeStyle = '#39492c';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x - 5, y + 4); ctx.lineTo(x - 9 - swing, y + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5, y + 4); ctx.lineTo(x + 9 + swing, y + 30); ctx.stroke();

  // 后手臂
  ctx.strokeStyle = '#7d9a5f';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x + 8, y - 10 + bob); ctx.lineTo(x + 22, y + 4 + bob); ctx.stroke();

  // 身体（破外套）
  ctx.fillStyle = z.def.color;
  roundRect(x - 14, y - 18 + bob, 28, 30, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(58,74,58,.85)';
  roundRect(x - 15, y - 6 + bob, 30, 16, 5);
  ctx.fill();
  // 破损下摆
  ctx.fillStyle = z.def.color;
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 8 + bob);
  ctx.lineTo(x - 8, y + 15 + bob);
  ctx.lineTo(x - 2, y + 8 + bob);
  ctx.lineTo(x + 4, y + 15 + bob);
  ctx.lineTo(x + 11, y + 8 + bob);
  ctx.lineTo(x + 15, y + 8 + bob);
  ctx.lineTo(x + 15, y + 12 + bob);
  ctx.lineTo(x - 15, y + 12 + bob);
  ctx.closePath();
  ctx.fill();

  // 前伸手臂（主）
  ctx.strokeStyle = '#9dbb7a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 10 + bob);
  ctx.lineTo(x - 30, y - 8 + bob);
  ctx.lineTo(x - 36, y + 1 + bob);
  ctx.stroke();
  // 手
  ctx.fillStyle = '#a9c785';
  ctx.beginPath(); ctx.arc(x - 36, y + 1 + bob, 4.5, 0, Math.PI * 2); ctx.fill();

  // 头
  const hx = x - 2, hy = y - 30 + bob;
  ctx.fillStyle = '#a3c07e';
  ctx.beginPath(); ctx.arc(hx, hy, 15, 0, Math.PI * 2); ctx.fill();
  // 下巴/脸颊阴影
  ctx.fillStyle = 'rgba(90,120,70,.35)';
  ctx.beginPath(); ctx.arc(hx - 3, hy + 5, 9, 0, Math.PI * 2); ctx.fill();
  // 眼窝
  ctx.fillStyle = '#e8f0dc';
  ctx.beginPath(); ctx.arc(hx - 7, hy - 4, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 3, hy - 5, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a3a20';
  ctx.beginPath(); ctx.arc(hx - 8, hy - 4, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 2, hy - 5, 2, 0, Math.PI * 2); ctx.fill();
  // 眉
  ctx.strokeStyle = '#5d7a45';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx - 11, hy - 10); ctx.lineTo(hx - 4, hy - 9); ctx.stroke();
  // 嘴
  ctx.fillStyle = '#3a2418';
  ctx.beginPath(); ctx.ellipse(hx - 2, hy + 8, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0f6e6';
  ctx.fillRect(hx - 6, hy + 5, 3, 3);
  ctx.fillRect(hx + 1, hy + 5, 3, 3);

  // 配件
  if (z.def.key === 'cone') {
    ctx.fillStyle = '#e08a2c';
    ctx.beginPath();
    ctx.moveTo(hx - 1, hy - 34);
    ctx.lineTo(hx + 12, hy - 8);
    ctx.lineTo(hx - 14, hy - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath();
    ctx.moveTo(hx - 1, hy - 30);
    ctx.lineTo(hx + 3, hy - 14);
    ctx.lineTo(hx - 6, hy - 14);
    ctx.closePath(); ctx.fill();
  } else if (z.def.key === 'bucket') {
    ctx.fillStyle = '#98a3a8';
    roundRect(hx - 15, hy - 26, 26, 20, 5); ctx.fill();
    ctx.fillStyle = '#c9d2d6';
    ctx.fillRect(hx - 15, hy - 22, 26, 3);
    ctx.strokeStyle = '#68737a'; ctx.lineWidth = 2;
    roundRect(hx - 15, hy - 26, 26, 20, 5); ctx.stroke();
  } else if (z.def.key === 'runner') {
    ctx.strokeStyle = '#e0453a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx - 16, hy - 8); ctx.lineTo(hx + 12, hy - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 12, hy - 9); ctx.lineTo(hx + 19, hy - 3); ctx.stroke();
  }

  // 减速 / 灼烧 / 受击
  if (z.slowT > 0) {
    ctx.fillStyle = 'rgba(120,215,255,.3)';
    ctx.beginPath(); ctx.arc(x, y - 10, 26, 0, Math.PI * 2); ctx.fill();
  }
  if (z.burnT > 0) {
    ctx.fillStyle = 'rgba(255,140,40,.22)';
    ctx.beginPath(); ctx.arc(x, y - 10, 24, 0, Math.PI * 2); ctx.fill();
  }
  if (z.hurtFlash > 0) {
    ctx.globalAlpha = Math.min(1, z.hurtFlash * 5);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y - 10, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 血条
  if (z.hp < z.maxHp) {
    const w = 36, bx = x - w / 2, by = y - 64 + bob;
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(bx, by, w, 4);
    ctx.fillStyle = '#e0453a';
    ctx.fillRect(bx, by, w * clamp(z.hp / z.maxHp, 0, 1), 4);
  }
  ctx.restore();
}

/* ================= 子弹 / 阳光 / 特效 ================= */
function drawBullet(b) {
  if (b.big) {
    ctx.fillStyle = '#5b4a33';
    ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8c7552';
    ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    const g = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, 8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSun(s) {
  const pulse = 1 + Math.sin(s.born * 4) * 0.06;
  const fade = s.life < 3 ? clamp(s.life / 3, 0.15, 1) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(s.x, s.y);
  ctx.scale(pulse, pulse);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.45, '#ffd84a');
  g.addColorStop(1, 'rgba(247,207,58,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe37a';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFx(f) {
  ctx.save();
  const a = clamp(f.life / f.max, 0, 1);
  if (f.ring) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawOverlayHints() {
  // 右侧土路上的波次刻度
  ctx.fillStyle = 'rgba(255,255,255,.10)';
  const colX = LX + 28;
  for (let i = 0; i < WAVES.length; i++) {
    const y = OY + 14 + i * ((ROWS * CH - 40) / (WAVES.length - 1));
    ctx.fillRect(colX, y, 22, 4);
  }
  for (let i = 0; i < Math.min(S.wave, WAVES.length); i++) {
    const y = OY + 14 + i * ((ROWS * CH - 40) / (WAVES.length - 1));
    ctx.fillStyle = i === WAVES.length - 1 ? '#e0453a' : '#e8c04a';
    ctx.fillRect(colX, y, 22, 4);
    ctx.fillStyle = 'rgba(255,255,255,.10)';
  }
}
