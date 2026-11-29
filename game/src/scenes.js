// Bengkel Gravitasi — bangunan siap pakai (preset) dan adegan tangkapan layar.
// Semua koordinat dalam piksel, arena 1280x720, lantai y = 656.

import { makeBody, mulberry32 } from './physics.js';

const FLOOR = 656;

// Menara kayu 4 lapis + bola baja di puncak, siap dirobohkan.
export function buildTower(world, rng) {
  const cx = 640;
  const w = 92, h = 34;
  for (let row = 0; row < 4; row++) {
    const y = FLOOR - h / 2 - row * h;
    const n = row % 2 === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * (w + 4);
      world.add(makeBody('box', { x, y, w, h, angle: (rng() - 0.5) * 0.03, material: 'wood', bornAt: world.time }));
    }
  }
  world.add(makeBody('box', { x: cx, y: FLOOR - 4 * h - 17, w: 150, h: 34, material: 'wood', bornAt: world.time }));
  world.add(makeBody('circle', { x: cx, y: FLOOR - 4 * h - 62, r: 26, material: 'steel', bornAt: world.time }));
  world.add(makeBody('circle', { x: cx - 190, y: FLOOR - 26, r: 26, material: 'rubber', bornAt: world.time }));
  world.add(makeBody('circle', { x: cx + 190, y: FLOOR - 26, r: 26, material: 'rubber', bornAt: world.time }));
  return 'Menara kayu 4 lapis + bola baja di puncak';
}

// Jembatan papan di atas jurang, kereta roda dua melintas.
export function buildBridge(world, rng) {
  // dua pilar batu (kotak baja tetap) — puncak pilar di y = FLOOR-110 = 546
  world.add(makeBody('box', { x: 410, y: FLOOR - 55, w: 120, h: 110, fixed: true, material: 'steel' }));
  world.add(makeBody('box', { x: 870, y: FLOOR - 55, w: 120, h: 110, fixed: true, material: 'steel' }));
  // gelagar jembatan: SATU papan panjang yang bertumpu di kedua pilar
  // (papan-papan pendek saling tumpang tindih tidak bisa menahan beban)
  world.add(makeBody('box', { x: 640, y: FLOOR - 117, w: 400, h: 14, material: 'wood', bornAt: world.time }));
  // dua papan hias di atas gelagar
  world.add(makeBody('box', { x: 540, y: FLOOR - 131, w: 90, h: 12, material: 'wood', bornAt: world.time }));
  world.add(makeBody('box', { x: 740, y: FLOOR - 131, w: 90, h: 12, material: 'wood', bornAt: world.time }));
  // kereta: bak + 2 roda karet di atas papan (permukaan papan y = 532)
  const cartY = FLOOR - 181;
  world.add(makeBody('box', { x: 560, y: cartY, w: 120, h: 34, material: 'wood', bornAt: world.time, label: 'KERETA' }));
  world.add(makeBody('circle', { x: 520, y: cartY + 36, r: 20, material: 'rubber', bornAt: world.time }));
  world.add(makeBody('circle', { x: 600, y: cartY + 36, r: 20, material: 'rubber', bornAt: world.time }));
  world.add(makeBody('circle', { x: 640, y: cartY - 30, r: 18, material: 'steel', bornAt: world.time }));
  // beban di lantai kanan
  world.add(makeBody('box', { x: 980, y: FLOOR - 30, w: 60, h: 60, material: 'ice', bornAt: world.time }));
  return 'Jembatan papan + kereta roda dua';
}

// Domino berliku + bola pemicu.
export function buildDomino(world, rng) {
  let x = 220;
  const y = FLOOR;
  for (let i = 0; i < 14; i++) {
    world.add(makeBody('box', {
      x, y: y - 34, w: 14, h: 68, angle: i === 0 ? -0.22 : (rng() - 0.5) * 0.02,
      material: i % 3 === 0 ? 'rubber' : 'wood', bornAt: world.time,
    }));
    x += 52;
    if (i === 6) x += 60; // lompatan kecil
  }
  world.add(makeBody('circle', { x: 150, y: FLOOR - 24, r: 24, vx: 260, material: 'steel', bornAt: world.time }));
  // menara kecil di ujung sebagai hadiah
  for (let row = 0; row < 3; row++) {
    world.add(makeBody('box', { x: 1080, y: FLOOR - 17 - row * 34, w: 70, h: 34, material: 'glass', bornAt: world.time }));
  }
  world.add(makeBody('circle', { x: 1080, y: FLOOR - 128, r: 20, material: 'balloon', bornAt: world.time }));
  return 'Domino 14 keping + bola pemicu';
}

// Kastil: tembok bata + bola penghancur baja di atas.
export function buildCastle(world, rng) {
  const cx = 640;
  for (let row = 0; row < 5; row++) {
    const n = 5 - (row % 2);
    for (let i = 0; i < n; i++) {
      world.add(makeBody('box', {
        x: cx + (i - (n - 1) / 2) * 74, y: FLOOR - 20 - row * 40,
        w: 70, h: 40, material: row % 2 ? 'ice' : 'wood', bornAt: world.time,
      }));
    }
  }
  // dua menara samping
  for (const sx of [cx - 260, cx + 260]) {
    for (let row = 0; row < 3; row++) {
      world.add(makeBody('box', { x: sx, y: FLOOR - 17 - row * 34, w: 64, h: 34, material: 'steel', bornAt: world.time }));
    }
  }
  world.add(makeBody('circle', { x: cx, y: 150, r: 34, material: 'steel', bornAt: world.time }));
  world.add(makeBody('circle', { x: cx - 120, y: 190, r: 22, material: 'bomb', bornAt: world.time }));
  world.add(makeBody('circle', { x: cx + 120, y: 190, r: 22, material: 'bomb', bornAt: world.time }));
  return 'Kastil bata + bola penghancur';
}

// Kereta di atas tanjakan + rintangan.
export function buildCart(world, rng) {
  // tanjakan: papan miring tetap
  world.add(makeBody('box', { x: 330, y: FLOOR - 60, w: 420, h: 20, angle: -0.28, fixed: true, material: 'wood' }));
  world.add(makeBody('box', { x: 180, y: FLOOR - 20, w: 90, h: 90, fixed: true, material: 'steel' }));
  // kereta
  world.add(makeBody('box', { x: 250, y: FLOOR - 190, w: 130, h: 36, material: 'wood', bornAt: world.time, label: 'KERETA' }));
  world.add(makeBody('circle', { x: 210, y: FLOOR - 152, r: 22, material: 'rubber', bornAt: world.time }));
  world.add(makeBody('circle', { x: 295, y: FLOOR - 152, r: 22, material: 'rubber', bornAt: world.time }));
  // rintangan di bawah: tumpukan kotak + bom
  for (let i = 0; i < 3; i++) {
    world.add(makeBody('box', { x: 760 + i * 66, y: FLOOR - 25 - (i % 2) * 50, w: 60, h: 50, material: i === 1 ? 'glass' : 'wood', bornAt: world.time }));
  }
  world.add(makeBody('circle', { x: 980, y: FLOOR - 24, r: 24, material: 'bomb', bornAt: world.time }));
  world.add(makeBody('circle', { x: 1050, y: FLOOR - 24, r: 24, material: 'rubber', bornAt: world.time }));
  world.add(makeBody('circle', { x: 1120, y: FLOOR - 24, r: 24, material: 'ice', bornAt: world.time }));
  return 'Kereta di tanjakan + rintangan';
}

// Tiga balon mengangkat peti + bola-bola beterbangan.
export function buildBalloonLift(world, rng) {
  const cx = 640;
  const crate = makeBody('box', { x: cx, y: 430, w: 110, h: 76, material: 'wood', bornAt: world.time, label: 'PETI' });
  world.add(crate);
  for (const dx of [-80, 0, 80]) {
    const bal = makeBody('circle', { x: cx + dx, y: 305, r: 36, material: 'balloon', bornAt: world.time });
    world.add(bal);
    world.link(bal, crate); // tali: balon benar-benar menarik peti
  }
  for (let i = 0; i < 5; i++) {
    world.add(makeBody('circle', {
      x: 220 + i * 200, y: 180 + (i % 2) * 90, r: 22 + (i % 3) * 6,
      material: ['rubber', 'ice', 'balloon'][i % 3], bornAt: world.time,
    }));
  }
  // tumpukan kecil di lantai sebagai pembanding
  for (let i = 0; i < 3; i++) {
    world.add(makeBody('box', { x: 1080, y: FLOOR - 17 - i * 34, w: 60, h: 34, material: 'wood', bornAt: world.time }));
  }
  return 'Tiga balon mengangkat peti kayu';
}

export const SCENES = { tower: buildTower, bridge: buildBridge, domino: buildDomino, castle: buildCastle, cart: buildCart, balloonlift: buildBalloonLift };

// Adegan untuk tangkapan layar: bangun preset lalu majukan fisika sejumlah
// langkah tetap supaya tangkapan menangkap momen aksi (bukan keadaan diam).
// Mengembalikan deskripsi adegan.
export function setupShot(world, name, seed) {
  const rng = mulberry32(seed || 7);
  const build = SCENES[name] || buildTower;
  const desc = build(world, rng);
  const steps = { tower: 110, bridge: 132, domino: 118, castle: 96, cart: 110, balloonlift: 150 }[name] || 120;
  // dorongan pembuka sesuai adegan
  if (name === 'tower') {
    world.add(makeBody('circle', { x: 260, y: 300, r: 30, vx: 680, vy: 60, material: 'steel', bornAt: 0 }));
  }
  if (name === 'castle') {
    world.add(makeBody('circle', { x: 640, y: 120, r: 26, vx: 0, vy: 120, material: 'bomb', bornAt: 0 }));
  }
  if (name === 'bridge') {
    const cart = world.bodies.find((b) => b.label === 'KERETA');
    if (cart) { cart.vx = 190; }
  }
  if (name === 'cart') {
    const cart = world.bodies.find((b) => b.label === 'KERETA');
    if (cart) { cart.vx = 260; cart.vy = -60; }
  }
  for (let i = 0; i < steps; i++) world.step(1 / 60);
  return desc;
}
