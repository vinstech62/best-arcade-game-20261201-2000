'use strict';
/* VOID HARVEST — the arena backdrop: parallax starfield, drifting dust,
   explosion particles and floating score text. Nothing here knows about
   gameplay rules; it only makes the void look alive. */

const World = {
  stars: [],
  dust: [],

  init() {
    this.stars = [];
    // Three parallax layers: far (slow, dim), mid, near (fast, bright).
    for (let layer = 0; layer < 3; layer++) {
      const count = [90, 60, 36][layer];
      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: Math.random() * CFG.W,
          y: Math.random() * CFG.H,
          layer,
          size: [1, 1.6, 2.4][layer] * (0.7 + Math.random() * 0.6),
          tw: Math.random() * Math.PI * 2, // twinkle phase
          twSpeed: 0.5 + Math.random() * 2,
        });
      }
    }
    this.dust = [];
    for (let i = 0; i < 26; i++) {
      this.dust.push({
        x: Math.random() * CFG.W,
        y: Math.random() * CFG.H,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 12,
        r: 1 + Math.random() * 2.2,
        a: 0.10 + Math.random() * 0.16,
      });
    }
  },

  /* Parallax: stars slide a little against the player's position so the
     arena feels deep instead of flat. */
  starOffset(layer, px, py) {
    const f = [0.02, 0.05, 0.09][layer];
    return { x: (CFG.W / 2 - px) * f, y: (CFG.H / 2 - py) * f };
  },

  update(dt) {
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < -4) d.x = CFG.W + 4;
      if (d.x > CFG.W + 4) d.x = -4;
      if (d.y < -4) d.y = CFG.H + 4;
      if (d.y > CFG.H + 4) d.y = -4;
    }
    for (const s of this.stars) s.tw += s.twSpeed * dt;
  },

  spawnExplosion(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (speed || 220) * (0.3 + Math.random() * 0.9);
      G.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        size: 1.5 + Math.random() * 3,
        color,
        drag: 0.92,
      });
    }
    // A few slow embers that linger after the flash.
    for (let i = 0; i < Math.floor(count / 3); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 60;
      G.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.9 + Math.random() * 0.6,
        maxLife: 1.5,
        size: 1 + Math.random() * 1.6,
        color: '#ffffff',
        drag: 0.97,
      });
    }
  },

  spawnMuzzle(x, y, angle) {
    for (let i = 0; i < 4; i++) {
      const spread = (Math.random() - 0.5) * 0.7;
      const sp = 260 + Math.random() * 160;
      G.particles.push({
        x, y,
        vx: Math.cos(angle + spread) * sp,
        vy: Math.sin(angle + spread) * sp,
        life: 0.10 + Math.random() * 0.08,
        maxLife: 0.18,
        size: 1.5 + Math.random() * 2,
        color: '#ffd27a',
        drag: 0.90,
      });
    }
  },

  addText(x, y, str, color, big) {
    G.texts.push({ x, y, str, color: color || '#ffffff', life: 1.0, maxLife: 1.0, big: !!big });
  },

  updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d;
      p.vy *= d;
    }
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) G.texts.splice(i, 1);
    }
  },
};
