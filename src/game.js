'use strict';
/*
 * 杂交草坪 · 逻辑层
 * 状态、更新、交互、UI 与主循环。依赖 data.js 与 draw.js。
 */

/* ================= DOM ================= */
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const $sun = document.getElementById('sunval');
const $wave = document.getElementById('waveval');
const $lives = document.getElementById('livesval');
const $next = document.getElementById('nextval');
const $cards = document.getElementById('cards');
const $toast = document.getElementById('toast');
const $codex = document.getElementById('codex');
const $banner = document.getElementById('banner');

/* ================= 状态 ================= */
let S = null;
let queue = [];
let queueTimer = 0;
let last = 0;

function newState() {
  const cd = {};
  CARD_ORDER.forEach(function (k) { cd[k] = 0; });
  return {
    sun: 175, plants: [], zombies: [], bullets: [], suns: [], fx: [],
    time: 0, wave: 0, lives: 3, selected: null, cd: cd,
    status: 'playing', skyTimer: 6, kills: 0
  };
}

/* ================= 工具函数 ================= */
function cellCenter(r, c) {
  return { x: OX + c * CW + CW / 2, y: OY + r * CH + CH / 2 };
}

let toastTimer = 0;
function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.remove('hide');
  $toast.style.opacity = '1';
  toastTimer = 1.8;
}

/* ================= 卡片 UI ================= */
function buildCards() {
  $cards.innerHTML = '';
  CARD_ORDER.forEach(function (k) {
    const d = PLANTS[k];
    const btn = document.createElement('button');
    btn.className = 'card';
    btn.type = 'button';
    btn.dataset.key = k;
    btn.innerHTML = '<span class="cdot" style="background:' + d.body + '"></span>' +
      '<span class="cname">' + d.name + '</span>' +
      '<span class="ccost">' + d.cost + '</span><span class="ccd"></span>';
    btn.addEventListener('click', function () { onCardClick(k); });
    $cards.appendChild(btn);
  });
}

function onCardClick(k) {
  if (S.status !== 'playing') return;
  // 再点一次已选中的卡 = 取消选择（即使这张卡正在冷却）
  if (S.selected === k) { S.selected = null; syncCards(); return; }
  if (S.cd[k] > 0) { toast(PLANTS[k].name + ' 冷却中'); return; }
  S.selected = k;
  syncCards();
}

function syncCards() {
  Array.prototype.forEach.call($cards.children, function (el) {
    const k = el.dataset.key;
    el.classList.toggle('sel', S.selected === k);
    const locked = S.sun < PLANTS[k].cost || S.cd[k] > 0;
    el.classList.toggle('locked', locked);
    const mask = el.querySelector('.ccd');
    const ratio = S.cd[k] > 0 ? S.cd[k] / PLANTS[k].cd : 0;
    mask.style.height = Math.round(ratio * 100) + '%';
  });
}

/* ================= 杂交配方查询 ================= */
function findRecipe(a, b) {
  for (const key in HYBRIDS) {
    const h = HYBRIDS[key];
    const f = h.from;
    if ((f[0] === a && f[1] === b) || (f[0] === b && f[1] === a)) return h;
  }
  return null;
}

function plantAt(r, c) {
  for (let i = 0; i < S.plants.length; i++) {
    if (S.plants[i].row === r && S.plants[i].col === c) return S.plants[i];
  }
  return null;
}

/* ================= 放置 / 杂交 ================= */
function placeAt(r, c) {
  if (S.status !== 'playing') return;
  const k = S.selected;
  if (!k) { toast('先在顶部选一张卡牌'); return; }
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;

  const exist = plantAt(r, c);
  if (exist) {
    const rec = findRecipe(exist.key, k);
    if (!rec) { toast('这一格已有植物，且两张卡没有杂交配方'); return; }
    if (S.sun < rec.cost) { toast('阳光不足，' + rec.name + ' 需要 ' + rec.cost); return; }
    // 执行杂交
    S.sun -= rec.cost;
    S.cd[k] = PLANTS[k].cd;
    const pos = cellCenter(r, c);
    const np = makePlant(rec.key, r, c);
    np.x = pos.x; np.y = pos.y;
    np.pop = 0.5;
    S.plants[S.plants.indexOf(exist)] = np;
    burst(pos.x, pos.y, rec.body, 18);
    toast('杂交成功：' + rec.name);
    S.selected = null;
    syncCards();
    return;
  }

  const d = PLANTS[k];
  if (S.sun < d.cost) { toast('阳光不足，' + d.name + ' 需要 ' + d.cost); return; }
  S.sun -= d.cost;
  S.cd[k] = d.cd;
  const pos = cellCenter(r, c);
  const p = makePlant(k, r, c);
  p.x = pos.x; p.y = pos.y; p.pop = 0.4;
  S.plants.push(p);
  S.selected = null;
  syncCards();
}

function makePlant(key, r, c) {
  const def = PLANTS[key] || HYBRIDS[key];
  return {
    key: key, def: def, row: r, col: c, x: 0, y: 0,
    hp: def.hp, maxHp: def.hp, timer: def.interval ? def.interval * 0.55 : 0,
    fuse: def.fuse || 0, age: 0, pop: 0, hurt: 0
  };
}

/* ================= 阳光 ================= */
function addSun(x, y, value, fromSky) {
  S.suns.push({
    x: x, y: fromSky ? -20 : y, ty: fromSky ? OY + 80 + Math.random() * (ROWS * CH - 140) : y,
    value: value, life: 14, vy: fromSky ? 70 : 0, born: 0
  });
}

function collectSun(s) {
  if (s.dead) return;
  S.sun += s.value;
  burst(s.x, s.y, '#f7cf3a', 8);
  s.dead = true;
  syncCards();
}

/* ================= 粒子 ================= */
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 150;
    S.fx.push({
      x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.4 + Math.random() * 0.5, max: 0.9, r: 2 + Math.random() * 3,
      color: color, ring: false
    });
  }
}

function ring(x, y, color, maxR) {
  S.fx.push({ x: x, y: y, life: 0.45, max: 0.45, r: 8, maxR: maxR, color: color, ring: true });
}

/* ================= 僵尸 ================= */
function spawnZombie(type, row) {
  const def = ZOMBIES[type];
  if (row === undefined) row = Math.floor(Math.random() * ROWS);
  S.zombies.push({
    def: def, row: row,
    x: ZOMBIE_SPAWN_X + Math.random() * 40,
    y: OY + row * CH + CH / 2 + 14,
    hp: def.hp, maxHp: def.hp, atk: 0, slowT: 0, burnT: 0,
    seed: Math.random() * 6.28, eating: false, dead: false, hurtFlash: 0
  });
}

function findTarget(z) {
  let best = null, bestD = 1e9;
  const front = z.x - 26;
  for (let i = 0; i < S.plants.length; i++) {
    const p = S.plants[i];
    if (p.row !== z.row) continue;
    const d = Math.abs(p.x - front);
    if (d < 30 && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/* ================= 子弹 ================= */
function fire(p) {
  const def = p.def;
  S.bullets.push({
    x: p.x + 20, y: p.y - 12, row: p.row, vx: 330,
    damage: def.damage, slow: !!def.slow, burn: !!def.burn,
    splash: !!def.splash, big: !!def.big, color: def.body, dead: false
  });
  burst(p.x + 22, p.y - 12, def.body, 3);
}

function hasZombieInRow(p) {
  for (let i = 0; i < S.zombies.length; i++) {
    const z = S.zombies[i];
    if (z.row === p.row && z.x > p.x - 10 && !z.dead) return true;
  }
  return false;
}

/* ================= 伤害 ================= */
function damageZombie(z, dmg, slow, burn) {
  if (z.dead) return;
  z.hp -= dmg;
  z.hurtFlash = 0.15;
  if (slow) z.slowT = 3;
  if (burn) z.burnT = 3;
  if (z.hp <= 0) {
    z.dead = true;
    S.kills++;
    burst(z.x, z.y - 10, '#7fa05e', 14);
  }
}

function explode(p) {
  const def = p.def;
  ring(p.x, p.y, def.body, def.radius ? def.radius * CW : 420);
  burst(p.x, p.y, def.body, 26);
  if (def.freezeAll) {
    S.zombies.forEach(function (z) {
      damageZombie(z, def.damage, true, false);
      if (!z.dead) z.slowT = 6;
    });
  } else {
    const R = def.radius * CW;
    S.zombies.forEach(function (z) {
      if (Math.abs(z.x - p.x) < R && Math.abs(z.y - p.y) < R) damageZombie(z, def.damage, false, false);
    });
  }
  p.hp = 0;
}

/* ================= 主更新 ================= */
function update(dt) {
  if (S.status !== 'playing') return;
  S.time += dt;

  // 冷却
  for (const k in S.cd) if (S.cd[k] > 0) S.cd[k] = Math.max(0, S.cd[k] - dt);

  // 天空阳光
  S.skyTimer -= dt;
  if (S.skyTimer <= 0) {
    S.skyTimer = 7 + Math.random() * 2;
    addSun(OX + 40 + Math.random() * (FIELD_W - 80), 0, 25, true);
  }

  // 波次
  if (S.wave < WAVES.length && S.time >= WAVES[S.wave].t) {
    const w = WAVES[S.wave];
    w.list.forEach(function (t) { queue.push(t); });
    S.wave++;
    toast(w.final ? '最后一波 —— 撑住！' : '第 ' + S.wave + ' 波来袭');
  }
  if (queue.length) {
    queueTimer -= dt;
    if (queueTimer <= 0) { spawnZombie(queue.shift()); queueTimer = 0.65; }
  }

  // 植物
  S.plants.forEach(function (p) {
    p.age += dt;
    if (p.pop > 0) p.pop = Math.max(0, p.pop - dt);
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt);
    const def = p.def;

    if (def.kind === 'produce') {
      p.timer -= dt;
      if (p.timer <= 0) {
        p.timer = def.interval;
        addSun(p.x + 6, p.y + 4, def.produce, false);
      }
    } else if (def.kind === 'shoot') {
      p.timer -= dt;
      if (p.timer <= 0 && hasZombieInRow(p)) {
        p.timer = def.interval;
        fire(p);
      }
    } else if (def.kind === 'bomb') {
      p.fuse -= dt;
      if (p.fuse <= 0) explode(p);
    }
  });
  S.plants = S.plants.filter(function (p) { return p.hp > 0; });

  // 子弹
  S.bullets.forEach(function (b) {
    b.x += b.vx * dt;
    if (b.x > W + 20) b.dead = true;
    for (let i = 0; i < S.zombies.length; i++) {
      const z = S.zombies[i];
      if (z.dead || z.row !== b.row) continue;
      if (b.x > z.x - 22 && b.x < z.x + 20) {
        if (b.splash) {
          ring(b.x, b.y, b.color, 70);
          S.zombies.forEach(function (zz) {
            if (zz.row === b.row && Math.abs(zz.x - b.x) < 70) {
              damageZombie(zz, b.damage, false, false);
            }
          });
        } else {
          damageZombie(z, b.damage, b.slow, b.burn);
        }
        burst(b.x, b.y, b.color, 5);
        b.dead = true;
        break;
      }
    }
  });
  S.bullets = S.bullets.filter(function (b) { return !b.dead; });

  // 僵尸
  S.zombies.forEach(function (z) {
    if (z.dead) return;
    if (z.slowT > 0) z.slowT -= dt;
    if (z.burnT > 0) { z.burnT -= dt; z.hp -= 8 * dt; if (z.hp <= 0) { z.dead = true; S.kills++; } }
    if (z.hurtFlash > 0) z.hurtFlash -= dt;
    if (z.dead) return;

    const target = findTarget(z);
    if (target) {
      z.eating = true;
      z.atk -= dt;
      if (z.atk <= 0) {
        z.atk = 1;
        target.hp -= z.def.dps;
        target.hurt = 0.18;
        if (target.hp <= 0) burst(target.x, target.y, target.def.body, 10);
      }
    } else {
      z.eating = false;
      const sp = z.def.speed * (z.slowT > 0 ? 0.5 : 1);
      z.x -= sp * dt;
      if (z.x < OX - 26) {
        z.dead = true;
        loseLife();
      }
    }
  });
  S.zombies = S.zombies.filter(function (z) { return !z.dead; });

  // 阳光
  S.suns.forEach(function (s) {
    if (s.vy > 0) {
      if (s.y < s.ty) s.y = Math.min(s.ty, s.y + s.vy * dt);
      else s.vy = 0;
    }
    s.born += dt;
    s.life -= dt;
    if (s.life <= 0) s.dead = true;
  });
  S.suns = S.suns.filter(function (s) { return !s.dead; });

  // 粒子
  S.fx.forEach(function (f) {
    f.life -= dt;
    if (f.ring) { f.r = 8 + (1 - f.life / f.max) * f.maxR; }
    else {
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.vy += 180 * dt; f.vx *= 0.96;
    }
  });
  S.fx = S.fx.filter(function (f) { return f.life > 0; });

  // 胜负
  if (S.wave >= WAVES.length && queue.length === 0 && S.zombies.length === 0) win();
}

function loseLife() {
  S.lives--;
  if (S.lives <= 0) {
    S.lives = 0;
    S.status = 'lose';
    showBanner('草坪失守', '已经撑到第 ' + S.wave + ' 波，清理了 ' + S.kills + ' 只僵尸。', '再来一局');
  } else {
    toast('一只僵尸溜进房子了，剩余生命 ' + S.lives);
  }
}

function win() {
  S.status = 'win';
  showBanner('草坪守住！', '全部 10 波僵尸清空，共清理 ' + S.kills + ' 只。', '再玩一次');
}

function showBanner(title, sub, btnText) {
  $banner.innerHTML = '<h2>' + title + '</h2><p>' + sub + '</p>';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = btnText;
  b.addEventListener('click', restart);
  $banner.appendChild(b);
  $banner.classList.remove('hide');
}

function restart() {
  S = newState();
  queue = [];
  queueTimer = 0;
  $banner.classList.add('hide');
  $codex.classList.add('hide');
  buildCards();
  syncCards();
  toast('准备阶段：先种几株向日葵');
}

/* ================= 渲染调度 ================= */
function render() {
  drawField();
  drawHover();
  // 按行排序做简单遮挡
  const drawables = [];
  S.plants.forEach(function (p) { drawables.push({ y: p.y, fn: function () { drawPlant(p); } }); });
  S.zombies.forEach(function (z) { drawables.push({ y: z.y, fn: function () { drawZombie(z); } }); });
  drawables.sort(function (a, b) { return a.y - b.y; });
  drawables.forEach(function (d) { d.fn(); });

  S.bullets.forEach(drawBullet);
  S.fx.forEach(drawFx);
  S.suns.forEach(drawSun);
  drawOverlayHints();
}

/* ================= 主循环 ================= */
function loop(ts) {
  if (!last) last = ts;
  let dt = (ts - last) / 1000;
  last = ts;
  if (dt > 0.05) dt = 0.05;   // 防止切后台后跳帧

  update(dt);

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      $toast.style.opacity = '0';
      setTimeout(function () { if (toastTimer <= 0) $toast.classList.add('hide'); }, 260);
    }
  }

  $sun.textContent = S.sun;
  $wave.textContent = Math.min(S.wave, WAVES.length) + '/' + WAVES.length;
  $lives.textContent = S.lives;
  if (S.status === 'playing' && S.wave < WAVES.length) {
    const left = Math.max(0, Math.ceil(WAVES[S.wave].t - S.time));
    $next.textContent = left + 's';
  } else if (S.wave >= WAVES.length) {
    $next.textContent = '最终波';
  } else {
    $next.textContent = '--';
  }
  syncCards();

  render();
  requestAnimationFrame(loop);
}

/* ================= 交互 ================= */
function toCanvas(ev) {
  const r = cv.getBoundingClientRect();
  const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX);
  const cy = (ev.touches ? ev.touches[0].clientY : ev.clientY);
  return {
    x: (cx - r.left) * W / r.width,
    y: (cy - r.top) * H / r.height
  };
}

function handleTap(ev) {
  const pt = toCanvas(ev);
  // 先收集阳光
  for (let i = S.suns.length - 1; i >= 0; i--) {
    const s = S.suns[i];
    if (s.dead) continue;
    if (Math.hypot(s.x - pt.x, s.y - pt.y) < 30) {
      collectSun(s);
      return;
    }
  }
  const c = Math.floor((pt.x - OX) / CW);
  const r = Math.floor((pt.y - OY) / CH);
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
  placeAt(r, c);
}

function handleMove(ev) {
  const pt = toCanvas(ev);
  const c = Math.floor((pt.x - OX) / CW);
  const r = Math.floor((pt.y - OY) / CH);
  S.hover = { r: r, c: c };
}

cv.addEventListener('click', function (ev) {
  ev.preventDefault();
  handleTap(ev);
});
cv.addEventListener('mousemove', handleMove);
cv.addEventListener('mouseleave', function () { if (S) S.hover = null; });

/* ================= 图鉴 ================= */
function buildCodex() {
  let html = '<button class="close" type="button" id="codexClose">关闭</button>';
  html += '<h3>杂交图鉴</h3>';
  html += '<p style="color:#8fa697;font-size:12px;margin:0 0 6px">把 B 卡点到已种下的 A 株身上，即可合成对应杂交植物。</p>';

  html += '<h4>基础植物</h4>';
  CARD_ORDER.forEach(function (k) {
    const d = PLANTS[k];
    html += '<div class="row"><span class="tag">' + d.cost + ' 阳</span><div><b>' + d.name +
      '</b><br><span>' + d.desc + '</span></div></div>';
  });

  html += '<h4>杂交配方</h4>';
  for (const key in HYBRIDS) {
    const h = HYBRIDS[key];
    const a = PLANTS[h.from[0]].name, b = PLANTS[h.from[1]].name;
    html += '<div class="row"><span class="tag">' + a + ' × ' + b + '</span><div><b>' +
      h.name + '</b>（' + h.cost + ' 阳光）<br><span>' + h.desc + '</span></div></div>';
  }

  html += '<h4>僵尸</h4>';
  for (const key in ZOMBIES) {
    const z = ZOMBIES[key];
    html += '<div class="row"><span class="tag">' + z.hp + ' 血</span><div><b>' + z.name +
      '</b><br><span>移动速度 ' + z.speed + '，每秒啃食 ' + z.dps + ' 点植物生命。</span></div></div>';
  }

  $codex.innerHTML = html;
  document.getElementById('codexClose').addEventListener('click', function () {
    $codex.classList.add('hide');
  });
}

document.getElementById('codexBtn').addEventListener('click', function () {
  buildCodex();
  $codex.classList.toggle('hide');
});
document.getElementById('againBtn').addEventListener('click', restart);

/* ================= 启动 ================= */
function boot() {
  S = newState();
  buildCards();
  syncCards();
  requestAnimationFrame(loop);
  toast('准备阶段：先种几株向日葵攒阳光');
}

// 调试接口：浏览器控制台可用 __HL.state() 查看场上数据，方便改数值和写自动化测试
try {
  globalThis.__HL = {
    state: function () { return S; },
    plants: PLANTS, hybrids: HYBRIDS, zombies: ZOMBIES, waves: WAVES,
    plantAt: function (r, c) { return plantAt(r, c); },
    spawn: function (type, row) { spawnZombie(type, row); }
  };
} catch (e) { /* 忽略 */ }

boot();
