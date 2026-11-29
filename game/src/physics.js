// Bengkel Gravitasi — mesin fisika 2D tulisan tangan (tanpa library).
// Benda: lingkaran dan kotak berputar (OBB). Tabrakan: lingkaran-lingkaran,
// lingkaran-kotak (titik terdekat), kotak-kotak (SAT + impuls + gesekan).
// Satuan: piksel, detik. Gravitasi default 980 px/s^2 ke bawah.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MATERIALS = {
  wood:   { name: 'Kayu',  color: '#c98a4b', dark: '#8a5a28', density: 1.0, rest: 0.15, fric: 0.55 },
  steel:  { name: 'Baja',  color: '#8d9bb0', dark: '#4d5a6e', density: 3.2, rest: 0.08, fric: 0.35 },
  rubber: { name: 'Karet', color: '#ef476f', dark: '#a11f42', density: 0.9, rest: 0.88, fric: 0.75 },
  ice:    { name: 'Es',    color: '#a8e6f0', dark: '#5fb8cc', density: 0.9, rest: 0.25, fric: 0.02 },
  balloon:{ name: 'Balon', color: '#ff5d8f', dark: '#c22a5e', density: 0.12, rest: 0.45, fric: 0.10 },
  bomb:   { name: 'Bom',   color: '#2b2f38', dark: '#101218', density: 1.4, rest: 0.20, fric: 0.45 },
  glass:  { name: 'Kaca',  color: '#bfe9ff', dark: '#6fa8c9', density: 0.8, rest: 0.35, fric: 0.15 },
};

let nextId = 1;

export function makeBody(shape, opts) {
  const m = MATERIALS[opts.material || 'wood'];
  const b = {
    id: nextId++,
    shape, // 'circle' | 'box'
    material: opts.material || 'wood',
    x: opts.x || 0, y: opts.y || 0,
    vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, va: opts.va || 0,
    r: opts.r || 0, w: opts.w || 0, h: opts.h || 0,
    fixed: !!opts.fixed,
    lift: 0, // gaya angkat balon (diisi tiap frame)
    dead: false, exploded: false,
    bornAt: opts.bornAt || 0,
    rest: m.rest, fric: m.fric,
    color: m.color, dark: m.dark,
    label: opts.label || '',
  };
  if (shape === 'circle') {
    b.mass = Math.PI * b.r * b.r * m.density / 1000;
  } else {
    b.mass = b.w * b.h * m.density / 1000;
  }
  if (b.fixed) { b.mass = Infinity; b.invMass = 0; }
  else b.invMass = 1 / Math.max(b.mass, 0.05);
  b.inertia = b.fixed ? 0 : (shape === 'circle'
    ? 0.5 * b.mass * b.r * b.r
    : b.mass * (b.w * b.w + b.h * b.h) / 12);
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  return b;
}

// --- geometri kotak ---
export function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}
function boxAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}
function project(corners, ax) {
  let mn = Infinity, mx = -Infinity;
  for (const p of corners) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < mn) mn = d; if (d > mx) mx = d;
  }
  return { mn, mx };
}

export class World {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.bodies = [];
    this.gravity = 980;
    this.gravityDir = 1; // 1 = ke bawah, -1 = ke atas
    this.wind = 0;
    this.time = 0;
    this.paused = false;
    this.slowmo = false;
    this.floorY = height - 64;
    this.events = []; // {type:'hit'|'explode', x, y, speed}
    this.links = []; // tali: {a, b, len} — hanya menahan saat tegang
  }

  add(b) { this.bodies.push(b); return b; }
  remove(b) { b.dead = true; }
  clear() { this.bodies = this.bodies.filter((b) => b.fixed); this.links = []; }

  // tali antara dua benda (mis. balon ke peti)
  link(a, b) {
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    this.links.push({ a, b, len });
  }

  // dinding + lantai sebagai kotak statis tak terlihat (dipakai tabrakan)
  bounds() {
    const t = 200;
    return [
      makeBody('box', { x: this.w / 2, y: this.floorY + t / 2, w: this.w + 400, h: t, fixed: true, material: 'wood' }),
      // langit-langit di bawah toolbar (y=110) supaya balon tetap terlihat
      makeBody('box', { x: this.w / 2, y: 10, w: this.w + 400, h: t, fixed: true, material: 'wood' }),
      makeBody('box', { x: -t / 2, y: this.h / 2, w: t, h: this.h + 400, fixed: true, material: 'wood' }),
      makeBody('box', { x: this.w + t / 2, y: this.h / 2, w: t, h: this.h + 400, fixed: true, material: 'wood' }),
    ];
  }

  step(dt) {
    if (this.paused) return;
    const sub = 2;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) this.integrate(h);
    this.time += dt;
    this.bodies = this.bodies.filter((b) => !b.dead);
  }

  integrate(h) {
    const g = this.gravity * this.gravityDir;
    for (const b of this.bodies) {
      if (b.fixed) continue;
      // balon: gaya angkat ke atas melawan gravitasi + sedikit goyang
      if (b.material === 'balloon') {
        b.vy -= 6500 * h;
        b.vx += Math.sin(this.time * 2 + b.id) * 12 * h;
      } else {
        b.vy += g * h;
      }
      b.vx += this.wind * h;
      // hambatan udara ringan
      b.vx *= (1 - 0.02 * h * 60 * 0.016);
      b.vy *= (1 - 0.005 * h * 60 * 0.016);
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.va * h;
      b.va *= (1 - 0.6 * h);
      // batasi kecepatan agar stabil
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2400) { b.vx *= 2400 / sp; b.vy *= 2400 / sp; }
    }
    const walls = this.bounds();
    const all = this.bodies.concat(walls);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], c = all[j];
        if (a.fixed && c.fixed) continue;
        this.collide(a, c);
      }
    }
    // tali: hanya menahan saat tegang (seperti tambang)
    this.links = this.links.filter((l) => !l.a.dead && !l.b.dead);
    for (let k = 0; k < 2; k++) {
      for (const l of this.links) {
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d <= l.len) continue;
        const nx = dx / d, ny = dy / d;
        const totalInv = l.a.invMass + l.b.invMass;
        if (totalInv === 0) continue;
        const corr = (d - l.len) / totalInv;
        l.a.x += nx * corr * l.a.invMass; l.a.y += ny * corr * l.a.invMass;
        l.b.x -= nx * corr * l.b.invMass; l.b.y -= ny * corr * l.b.invMass;
        const rvx = l.b.vx - l.a.vx, rvy = l.b.vy - l.a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) {
          const j = vn / totalInv;
          l.a.vx += nx * j * l.a.invMass; l.a.vy += ny * j * l.a.invMass;
          l.b.vx -= nx * j * l.b.invMass; l.b.vy -= ny * j * l.b.invMass;
        }
      }
    }
    // bom meledak saat benturan keras
    for (const b of this.bodies) {
      if (b.material === 'bomb' && !b.exploded) {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 620 && this.time - b.bornAt > 0.25) this.explode(b);
      }
    }
    this.wind *= (1 - 1.4 * h);
    if (Math.abs(this.wind) < 1) this.wind = 0;
  }

  explode(bomb) {
    bomb.exploded = true;
    bomb.dead = true;
    this.events.push({ type: 'explode', x: bomb.x, y: bomb.y, speed: 900 });
    const R = 260;
    for (const b of this.bodies) {
      if (b === bomb || b.fixed) continue;
      const dx = b.x - bomb.x, dy = b.y - bomb.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        const f = (1 - d / R) * 1500;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f - 260;
        b.va += (Math.random() - 0.5) * 14;
      }
    }
  }

  collide(a, b) {
    if (a.shape === 'circle' && b.shape === 'circle') return this.circleCircle(a, b);
    if (a.shape === 'circle' && b.shape === 'box') return this.circleBox(a, b);
    if (a.shape === 'box' && b.shape === 'circle') return this.circleBox(b, a);
    return this.boxBox(a, b);
  }

  // impuls di satu titik kontak (dengan torsi sederhana)
  impulse(a, b, nx, ny, pen, px, py) {
    const raX = px - a.x, raY = py - a.y;
    const rbX = px - b.x, rbY = py - b.y;
    const rvx = (b.vx + -b.va * rbY) - (a.vx + -a.va * raY);
    const rvy = (b.vy + b.va * rbX) - (a.vy + a.va * raX);
    const vn = rvx * nx + rvy * ny;
    if (vn > 0) return vn;
    const e = Math.min(a.rest, b.rest);
    const raCn = raX * ny - raY * nx;
    const rbCn = rbX * ny - rbY * nx;
    const kn = a.invMass + b.invMass + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
    if (kn === 0) return vn;
    let jn = -(1 + e) * vn / kn;
    const jx = jn * nx, jy = jn * ny;
    this.applyImpulse(a, -jx, -jy, raX, raY);
    this.applyImpulse(b, jx, jy, rbX, rbY);
    // gesekan
    const tx = -ny, ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.fric * b.fric);
    let jt = -vt / kn;
    const maxF = Math.abs(jn) * mu;
    jt = Math.max(-maxF, Math.min(maxF, jt));
    this.applyImpulse(a, -jt * tx, -jt * ty, raX, raY);
    this.applyImpulse(b, jt * tx, jt * ty, rbX, rbY);
    // koreksi posisi
    const totalInv = a.invMass + b.invMass;
    if (totalInv > 0) {
      const corr = Math.max(pen - 0.5, 0) * 0.8 / totalInv;
      a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
      b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
    }
    if (-vn > 240) {
      this.events.push({ type: 'hit', x: px, y: py, speed: -vn });
    }
    return vn;
  }

  applyImpulse(b, jx, jy, rx, ry) {
    if (b.invMass === 0) return;
    b.vx += jx * b.invMass;
    b.vy += jy * b.invMass;
    b.va += (rx * jy - ry * jx) * b.invInertia;
  }

  circleCircle(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const pen = a.r + b.r - d;
    if (pen <= 0) return;
    const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0;
    const px = a.x + nx * (a.r - pen / 2), py = a.y + ny * (a.r - pen / 2);
    this.impulse(a, b, nx, ny, pen, px, py);
  }

  circleBox(c, bx) {
    // bawa lingkaran ke ruang lokal kotak
    const cos = Math.cos(-bx.angle), sin = Math.sin(-bx.angle);
    const dx = c.x - bx.x, dy = c.y - bx.y;
    const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
    const hw = bx.w / 2, hh = bx.h / 2;
    const qx = Math.max(-hw, Math.min(hw, lx));
    const qy = Math.max(-hh, Math.min(hh, ly));
    let nx, ny, pen, px, py;
    // Normal mengikut konvensi impulse(): dari lingkaran (a) ke kotak (b),
    // yaitu dari pusat lingkaran menuju pusat kotak.
    if (qx === lx && qy === ly) {
      // pusat lingkaran di dalam kotak: dorong keluar lewat sisi terdekat;
      // normal menunjuk dari lingkaran ke pusat kotak.
      const dLeft = lx + hw, dRight = hw - lx, dTop = ly + hh, dBot = hh - ly;
      const m = Math.min(dLeft, dRight, dTop, dBot);
      let ax = 0, ay = 0;
      if (m === dLeft) ax = 1; else if (m === dRight) ax = -1;
      else if (m === dTop) ay = 1; else ay = -1;
      pen = c.r + m;
      const c2 = Math.cos(bx.angle), s2 = Math.sin(bx.angle);
      nx = ax * c2 - ay * s2; ny = ax * s2 + ay * c2;
      px = c.x; py = c.y;
    } else {
      const ddx = lx - qx, ddy = ly - qy;
      const d = Math.hypot(ddx, ddy);
      if (d >= c.r) return;
      pen = c.r - d;
      const c2 = Math.cos(bx.angle), s2 = Math.sin(bx.angle);
      // (ddx, ddy) menunjuk dari kotak ke lingkaran; balikkan.
      nx = -((ddx / d) * c2 - (ddy / d) * s2);
      ny = -((ddx / d) * s2 + (ddy / d) * c2);
      px = bx.x + (qx * c2 - qy * s2);
      py = bx.y + (qx * s2 + qy * c2);
    }
    this.impulse(c, bx, nx, ny, pen, px, py);
  }

  boxBox(a, b) {
    const ca = boxCorners(a), cb = boxCorners(b);
    const axes = boxAxes(a).concat(boxAxes(b));
    let minPen = Infinity, best = null;
    for (const ax of axes) {
      const pa = project(ca, ax), pb = project(cb, ax);
      const overlap = Math.min(pa.mx, pb.mx) - Math.max(pa.mn, pb.mn);
      if (overlap <= 0) return;
      if (overlap < minPen) { minPen = overlap; best = ax; }
    }
    // arah normal: dari a ke b
    let nx = best.x, ny = best.y;
    if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
    // titik kontak: rata-rata sudut yang menembus kotak lain (manifold kasar).
    // Rata-rata semua sudut SALAH: titiknya jatuh jauh dari kontak dan
    // mengubah impuls lurus menjadi putaran liar.
    const inside = (p, bx) => {
      const cos = Math.cos(-bx.angle), sin = Math.sin(-bx.angle);
      const dx = p.x - bx.x, dy = p.y - bx.y;
      const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
      return Math.abs(lx) <= bx.w / 2 + 1 && Math.abs(ly) <= bx.h / 2 + 1;
    };
    const pts = [];
    for (const p of ca) if (inside(p, b)) pts.push(p);
    for (const p of cb) if (inside(p, a)) pts.push(p);
    let px, py;
    if (pts.length > 0) {
      px = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      py = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    } else {
      px = (a.x + b.x) / 2; py = (a.y + b.y) / 2;
    }
    this.impulse(a, b, nx, ny, minPen, px, py);
  }

  // benda teratas di titik (x, y)
  pick(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.fixed) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
      } else {
        const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
        const dx = x - b.x, dy = y - b.y;
        const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  kineticEnergy() {
    let e = 0;
    for (const b of this.bodies) {
      if (b.fixed) continue;
      e += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy);
    }
    return e;
  }
}
