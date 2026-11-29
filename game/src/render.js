// Bengkel Gravitasi — gambar arena & benda di canvas 2D.

import { boxCorners } from './physics.js';

const W = 1280, H = 720, FLOOR = 656;

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 120, s: 1.0, v: 6 }, { x: 480, y: 80, s: 0.7, v: 9 },
      { x: 820, y: 150, s: 1.2, v: 5 }, { x: 1120, y: 90, s: 0.8, v: 8 },
    ];
    this.shake = 0;
    this.particles = [];
    this.trails = [];
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.5 + Math.random() * 0.5, max: 1, size: 2 + Math.random() * 5, color,
      });
    }
  }
  puff(x, y, n) { this.burst(x, y, '#cfd8e6', n, 90); }

  draw(world, grabbed, mouse, time) {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    } else this.shake = 0;

    // langit
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7ec8f7');
    sky.addColorStop(0.55, '#bfe6fb');
    sky.addColorStop(0.75, '#ffe9b8');
    sky.addColorStop(1, '#ffd166');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // matahari + awan
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(1080, 92, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath(); ctx.arc(1080, 92, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (const c of this.clouds) {
      const cx = ((c.x + time * c.v) % (W + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * c.s, c.y + 6, 38 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 34 * c.s, c.y + 7, 34 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // bukit jauh
    ctx.fillStyle = '#8fce7e';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR);
    ctx.quadraticCurveTo(220, FLOOR - 150, 470, FLOOR);
    ctx.quadraticCurveTo(760, FLOOR - 190, 1010, FLOOR);
    ctx.quadraticCurveTo(1180, FLOOR - 110, 1280, FLOOR);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6db35f';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR);
    ctx.quadraticCurveTo(320, FLOOR - 90, 640, FLOOR);
    ctx.quadraticCurveTo(980, FLOOR - 120, 1280, FLOOR);
    ctx.closePath(); ctx.fill();

    // tanah
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(0, FLOOR, W, 6);
    ctx.fillStyle = '#58a34a';
    ctx.fillRect(0, FLOOR - 4, W, 10);
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    for (let x = 24; x < W; x += 64) ctx.fillRect(x, FLOOR + 22, 30, 5);

    // garis grid halus di udara
    ctx.strokeStyle = 'rgba(255,255,255,.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < W; x += 80) { ctx.moveTo(x, 90); ctx.lineTo(x, FLOOR); }
    for (let y = 170; y < FLOOR; y += 80) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // bayangan + benda
    for (const b of world.bodies) {
      if (b.fixed) continue;
      this.drawShadow(ctx, b);
    }
    for (const b of world.bodies) {
      if (b.fixed && b.material === 'steel') this.drawBody(ctx, b, true);
    }
    for (const b of world.bodies) {
      if (!b.fixed) this.drawBody(ctx, b, false);
    }

    // tali balon ke peti (hiasan): garis dari balon ke benda kayu terdekat di bawahnya
    for (const b of world.bodies) {
      if (b.material !== 'balloon' || b.fixed) continue;
      let best = null, bd = 1e9;
      for (const o of world.bodies) {
        if (o === b || o.fixed || o.material === 'balloon') continue;
        const d = Math.hypot(o.x - b.x, o.y - b.y);
        if (o.y > b.y && d < bd) { bd = d; best = o; }
      }
      if (best && bd < 320) {
        ctx.strokeStyle = 'rgba(60,40,20,.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.r * 0.7);
        ctx.lineTo(best.x, best.y - 6);
        ctx.stroke();
      }
    }

    // garis pegang (mouse joint)
    if (grabbed && mouse) {
      ctx.strokeStyle = 'rgba(255,209,102,.95)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(grabbed.x, grabbed.y);
      ctx.lineTo(mouse.x, mouse.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5b12';
      ctx.lineWidth = 2; ctx.stroke();
    }

    // partikel
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= 1 / 60;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 300 / 60;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // panah angin
    if (Math.abs(world.wind) > 30) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      const dir = world.wind > 0 ? '→ → → ANGIN → → →' : '← ← ← ANGIN ← ← ←';
      ctx.fillText(dir, W / 2, 150);
    }
    // label gravitasi terbalik
    if (world.gravityDir < 0) {
      ctx.fillStyle = 'rgba(255,107,107,.95)';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⬆ GRAVITASI TERBALIK! ⬆', W / 2, 190);
    }
    ctx.restore();
  }

  drawShadow(ctx, b) {
    const gy = FLOOR + 2;
    const h = Math.max(0, gy - (b.y + (b.shape === 'circle' ? b.r : b.h / 2)));
    const a = Math.max(0.04, 0.22 - h / 1600);
    const w = (b.shape === 'circle' ? b.r : b.w / 2) * (1 + h / 900);
    ctx.fillStyle = `rgba(20,30,20,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(b.x, gy, w, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBody(ctx, b, isStatic) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const m = b.material;
    if (b.shape === 'circle') {
      const r = b.r;
      // bayangan sisi
      ctx.fillStyle = b.dark;
      ctx.beginPath(); ctx.arc(2, 3, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0,0,0,.28)';
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.28, 0, Math.PI * 2); ctx.fill();
      if (m === 'bomb') {
        ctx.strokeStyle = '#0c0e12';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.5, -r * 1.5, r * 0.7, -r * 1.1); ctx.stroke();
        ctx.fillStyle = '#ffb703';
        ctx.beginPath(); ctx.arc(r * 0.7, -r * 1.15, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.max(11, r * 0.7)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💣', 0, 1);
      } else if (m === 'balloon') {
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.moveTo(-r * 0.4, r * 0.55); ctx.lineTo(0, r * 1.15); ctx.lineTo(r * 0.4, r * 0.55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.62, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else if (m === 'steel') {
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(r * 0.35, r * 0.3, r * 0.12, 0, Math.PI * 2); ctx.fill();
      } else if (m === 'rubber') {
        ctx.strokeStyle = 'rgba(255,255,255,.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      } else if (m === 'ice') {
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.5); ctx.stroke();
      }
    } else {
      const w = b.w, h = b.h;
      ctx.fillStyle = b.dark;
      ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
      ctx.fillStyle = b.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0,0,0,.30)';
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (m === 'wood') {
        ctx.strokeStyle = 'rgba(90,50,15,.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, 0); ctx.lineTo(w / 2 - 6, 0);
        ctx.moveTo(-w / 2 + 10, -h / 4); ctx.lineTo(w / 2 - 10, -h / 4);
        ctx.moveTo(-w / 2 + 10, h / 4); ctx.lineTo(w / 2 - 10, h / 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(60,30,5,.5)';
        ctx.beginPath(); ctx.arc(-w / 2 + 8, -h / 2 + 8, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w / 2 - 8, h / 2 - 8, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (m === 'steel') {
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.arc(-w / 2 + 9, -h / 2 + 9, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w / 2 - 9, -h / 2 + 9, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-w / 2 + 9, h / 2 - 9, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w / 2 - 9, h / 2 - 9, 3, 0, Math.PI * 2); ctx.fill();
      } else if (m === 'ice' || m === 'glass') {
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 5);
      }
      if (b.label) {
        ctx.fillStyle = 'rgba(20,20,20,.75)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(b.label, 0, 1);
      }
    }
    ctx.restore();
    // garis tepi benda yang dipegang
    if (b.grabbed) {
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(b.angle);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2); ctx.stroke(); }
      else ctx.strokeRect(-b.w / 2 - 4, -b.h / 2 - 4, b.w + 8, b.h + 8);
      ctx.restore();
    }
  }
}
