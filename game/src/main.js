// Bengkel Gravitasi — loop utama, input mouse/keyboard, toolbar, HUD, adegan foto.
// Arena 1280x720. Fisika langkah tetap 1/60 detik.

import { World, makeBody, mulberry32 } from './physics.js';
import { SCENES, setupShot } from './scenes.js';
import { Renderer } from './render.js';
import { Sfx } from './audio.js';

const W = 1280, H = 720, FLOOR = 656;
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sfx = new Sfx();
const world = new World(W, H);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const hud = {
  bodies: document.getElementById('stat-bodies'),
  fallen: document.getElementById('stat-fallen'),
  energy: document.getElementById('stat-energy'),
  fps: document.getElementById('stat-fps'),
  grav: document.getElementById('stat-grav'),
};
const toastEl = document.getElementById('toast');
let toastTimer = 0;
function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

// ---- state alat ----
let spawnType = null;      // jenis benda yang akan diletakkan (null = pegang)
let tool = 'grab';         // 'grab' | 'erase'
let sizeScale = 1;
let grabbed = null;
let grabOffset = { x: 0, y: 0 };
let mouse = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, down: false };
let spawnMarks = new Map(); // id benda -> {x, y} posisi lahir (untuk meter runtuh)
let explodedTotal = 0;

function markSpawn(b) { spawnMarks.set(b.id, { x: b.x, y: b.y }); }

function spawnAt(type, x, y) {
  const s = sizeScale;
  let b = null;
  const born = world.time;
  if (type === 'ball') b = makeBody('circle', { x, y, r: 26 * s, material: 'wood', bornAt: born });
  else if (type === 'box') b = makeBody('box', { x, y, w: 64 * s, h: 64 * s, material: 'wood', bornAt: born });
  else if (type === 'plank') b = makeBody('box', { x, y, w: 130 * s, h: 18, material: 'wood', bornAt: born });
  else if (type === 'rubber') b = makeBody('circle', { x, y, r: 24 * s, material: 'rubber', bornAt: born });
  else if (type === 'ice') b = makeBody('box', { x, y, w: 72 * s, h: 50 * s, material: 'ice', bornAt: born });
  else if (type === 'steel') b = makeBody('circle', { x, y, r: 26 * s, material: 'steel', bornAt: born });
  else if (type === 'balloon') b = makeBody('circle', { x, y, r: 30 * s, material: 'balloon', bornAt: born });
  else if (type === 'bomb') b = makeBody('circle', { x, y, r: 24 * s, material: 'bomb', bornAt: born });
  if (!b) return;
  world.add(b);
  markSpawn(b);
  renderer.puff(x, y, 5);
  sfx.pling();
}

function rainBalls(n) {
  const rng = mulberry32((Math.random() * 1e9) | 0);
  const mats = ['wood', 'rubber', 'ice', 'steel'];
  for (let i = 0; i < n; i++) {
    const b = makeBody('circle', {
      x: 60 + rng() * (W - 120), y: 90 + rng() * 60, r: 16 + rng() * 16,
      material: mats[(rng() * mats.length) | 0], bornAt: world.time,
    });
    world.add(b); markSpawn(b);
  }
  toast(`🌧 Hujan ${n} bola!`);
}

function quake() {
  for (const b of world.bodies) {
    if (b.fixed) continue;
    b.vx += (Math.random() - 0.5) * 700;
    b.vy -= Math.random() * 420;
    b.va += (Math.random() - 0.5) * 10;
  }
  renderer.shake = 26;
  sfx.whoosh();
  toast('🌋 GEMPA! Semua benda terlempar!');
}

function buildScene(name) {
  world.clear();
  spawnMarks.clear();
  grabbed = null;
  const rng = mulberry32(11);
  const desc = SCENES[name](world, rng);
  for (const b of world.bodies) if (!b.fixed) markSpawn(b);
  toast(`🏗 ${desc}`);
  return desc;
}

function fallenCount() {
  let n = 0;
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const s = spawnMarks.get(b.id);
    if (!s) continue;
    if (b.y > s.y + 150 || Math.abs(b.angle) > 0.7) n++;
  }
  return n;
}

// ---- toolbar ----
const spawnButtons = [...document.querySelectorAll('[data-spawn]')];
const sceneButtons = [...document.querySelectorAll('[data-scene]')];
function setSpawn(type, btn) {
  spawnType = type;
  tool = 'grab';
  spawnButtons.forEach((b) => b.classList.toggle('active', b === btn));
  document.getElementById('tool-grab').classList.add('active');
  document.getElementById('tool-erase').classList.remove('active');
  canvas.style.cursor = 'copy';
}
spawnButtons.forEach((b) => b.addEventListener('click', () => {
  sfx.ensure();
  if (spawnType === b.dataset.spawn) { // klik lagi = batal
    spawnType = null;
    b.classList.remove('active');
    canvas.style.cursor = 'crosshair';
  } else setSpawn(b.dataset.spawn, b);
}));
sceneButtons.forEach((b) => b.addEventListener('click', () => { sfx.ensure(); buildScene(b.dataset.scene); }));

document.getElementById('tool-grab').addEventListener('click', (e) => {
  tool = 'grab'; spawnType = null;
  spawnButtons.forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  document.getElementById('tool-erase').classList.remove('active');
  canvas.style.cursor = 'crosshair';
});
document.getElementById('tool-erase').addEventListener('click', (e) => {
  tool = 'erase'; spawnType = null;
  spawnButtons.forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  document.getElementById('tool-grab').classList.remove('active');
  canvas.style.cursor = 'not-allowed';
});
document.getElementById('btn-wind').addEventListener('click', (e) => {
  world.wind = world.wind > 0 ? -650 : 650;
  e.target.classList.add('armed');
  setTimeout(() => e.target.classList.remove('armed'), 900);
  sfx.whoosh();
  toast(world.wind > 0 ? '💨 Angin ke kanan!' : '💨 Angin ke kiri!');
});
document.getElementById('btn-flip').addEventListener('click', () => {
  world.gravityDir *= -1;
  for (const b of world.bodies) if (!b.fixed) b.vy *= -0.4;
  sfx.whoosh();
  toast(world.gravityDir < 0 ? '🔄 Gravitasi terbalik — semua jatuh ke atas!' : '🔄 Gravitasi normal kembali');
});
document.getElementById('btn-rain').addEventListener('click', () => { sfx.ensure(); rainBalls(24); });
document.getElementById('btn-quake').addEventListener('click', quake);
document.getElementById('btn-pause').addEventListener('click', (e) => {
  world.paused = !world.paused;
  e.target.textContent = world.paused ? '▶ Lanjut' : '⏸ Jeda';
  toast(world.paused ? '⏸ Jeda' : '▶ Lanjut!');
});
document.getElementById('btn-slow').addEventListener('click', (e) => {
  world.slowmo = !world.slowmo;
  e.target.classList.toggle('active', world.slowmo);
  toast(world.slowmo ? '🐢 Gerak lambat aktif' : '🐢 Gerak lambat mati');
});
document.getElementById('btn-sound').addEventListener('click', (e) => {
  sfx.enabled = !sfx.enabled;
  e.target.textContent = sfx.enabled ? '🔊 Suara' : '🔇 Suara';
  if (sfx.enabled) sfx.ensure();
});
document.getElementById('btn-clear').addEventListener('click', () => {
  world.clear(); spawnMarks.clear(); grabbed = null;
  toast('🗑 Arena dibersihkan — bangun lagi!');
});

// ---- mouse ----
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('mousedown', (e) => {
  sfx.ensure();
  const p = canvasPos(e);
  mouse.down = true; mouse.x = p.x; mouse.y = p.y; mouse.px = p.x; mouse.py = p.y;
  if (spawnType) { spawnAt(spawnType, p.x, p.y); return; }
  const b = world.pick(p.x, p.y);
  if (!b) return;
  if (tool === 'erase') {
    if (b.material === 'bomb' && !b.exploded) { world.explode(b); }
    else { world.remove(b); renderer.puff(p.x, p.y, 8); }
    return;
  }
  if (b.material === 'bomb') { world.explode(b); return; }
  grabbed = b;
  b.grabbed = true;
  grabOffset = { x: b.x - p.x, y: b.y - p.y };
  b.vx *= 0.3; b.vy *= 0.3; b.va *= 0.3;
});
window.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  mouse.vx = p.x - mouse.px; mouse.vy = p.y - mouse.py;
  mouse.px = p.x; mouse.py = p.y;
  mouse.x = p.x; mouse.y = p.y;
});
window.addEventListener('mouseup', () => {
  if (grabbed) {
    // lempar: beri kecepatan dari gerakan mouse terakhir
    grabbed.vx += mouse.vx * 22;
    grabbed.vy += mouse.vy * 22;
    grabbed.grabbed = false;
    grabbed = null;
  }
  mouse.down = false;
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  sizeScale = Math.max(0.6, Math.min(1.8, sizeScale + (e.deltaY < 0 ? 0.1 : -0.1)));
}, { passive: false });

// ---- keyboard ----
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  const map = { 1: 'ball', 2: 'box', 3: 'plank', 4: 'rubber', 5: 'ice', 6: 'steel', 7: 'balloon', 8: 'bomb' };
  if (map[k]) {
    const btn = spawnButtons.find((b) => b.dataset.spawn === map[k]);
    setSpawn(map[k], btn);
  } else if (k === 'f') document.getElementById('btn-flip').click();
  else if (k === 'w') document.getElementById('btn-wind').click();
  else if (k === 'r') rainBalls(24);
  else if (k === 'q') quake();
  else if (k === ' ') { e.preventDefault(); document.getElementById('btn-pause').click(); }
  else if (k === 's') document.getElementById('btn-slow').click();
  else if (k === 'm') document.getElementById('btn-sound').click();
  else if (k === 'c') document.getElementById('btn-clear').click();
  else if (k === 'g' || k === 'e') document.getElementById(k === 'g' ? 'tool-grab' : 'tool-erase').click();
});

// ---- loop ----
let last = performance.now();
let fpsCount = 0, fpsTime = 0, fpsShown = 60;
let hudTime = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fpsCount++; fpsTime += dt;
  if (fpsTime >= 0.5) { fpsShown = Math.round(fpsCount / fpsTime); fpsCount = 0; fpsTime = 0; }
  if (!world.paused) {
    if (world.slowmo) dt *= 0.35;
    // pegang: pegas menuju mouse
    if (grabbed) {
      const tx = mouse.x + grabOffset.x, ty = mouse.y + grabOffset.y;
      grabbed.vx = (tx - grabbed.x) * 14;
      grabbed.vy = (ty - grabbed.y) * 14;
      grabbed.va *= 0.9;
    }
    world.step(dt);
    // konsumsi event tabrakan
    for (const ev of world.events) {
      if (ev.type === 'hit') {
        sfx.thud(ev.speed);
        renderer.puff(ev.x, ev.y, Math.min(10, Math.floor(ev.speed / 90)));
      } else if (ev.type === 'explode') {
        explodedTotal++;
        sfx.pop();
        renderer.shake = 30;
        renderer.burst(ev.x, ev.y, '#ff9f1c', 42, 520);
        renderer.burst(ev.x, ev.y, '#6c757d', 24, 260);
        renderer.burst(ev.x, ev.y, '#ffd166', 20, 700);
      }
    }
    world.events.length = 0;
  }
  renderer.draw(world, grabbed, mouse.down ? mouse : null, world.time);
  hudTime += dt;
  if (hudTime > 0.2) {
    hudTime = 0;
    const n = world.bodies.filter((b) => !b.fixed).length;
    hud.bodies.textContent = `Benda: ${n}`;
    hud.fallen.textContent = `Runtuh: ${fallenCount()} 💥 ${explodedTotal}`;
    hud.energy.textContent = `Energi: ${Math.round(world.kineticEnergy()).toLocaleString('id-ID')}`;
    hud.fps.textContent = `${fpsShown} fps`;
    hud.grav.textContent = world.gravityDir < 0 ? 'Gravitasi: ⬆ terbalik' : 'Gravitasi: ⬇ normal';
  }
}

// ---- mulai ----
if (shotMode) {
  // Adegan foto: bangun preset, majukan fisika ke momen aksi, lalu BEKUKAN.
  document.getElementById('help').style.display = 'none';
  const seed = parseInt(params.get('seed') || '7', 10);
  const desc = setupShot(world, shotMode, seed);
  for (const b of world.bodies) if (!b.fixed) markSpawn(b);
  world.paused = true;
  toast(`📸 ${desc}`, 4000);
  document.title = `Bengkel Gravitasi — ${desc}`;
} else {
  buildScene('tower');
  setTimeout(() => toast('👋 Selamat datang di Bengkel Gravitasi! Bangun menara, lalu robohkan!'), 400);
}
requestAnimationFrame(frame);
