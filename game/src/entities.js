'use strict';
/* VOID HARVEST — everything that moves and collides: the player ship,
   four enemy types + minis + the Harvester elite, bullets, star shards
   and power-ups. Spawning, movement, firing and death all live here;
   waves, scoring and the state machine live in main.js. */

const Entities = {

  /* ---------------- player ---------------- */

  makePlayer() {
    return {
      x: CFG.W / 2, y: CFG.H / 2,
      vx: 0, vy: 0,
      angle: -Math.PI / 2,       // aim direction (mouse)
      radius: CFG.player.radius,
      fireTimer: 0,
      dashTimer: 0,              // >0 while dashing
      dashCooldown: 0,
      dashDir: { x: 0, y: -1 },
      invuln: 0,                 // mercy seconds after a hit
      shield: false,
      power: { rapid: 0, spread: 0, magnet: 0 }, // remaining seconds
      thrusting: false,
      alive: true,
    };
  },

  updatePlayer(dt) {
    const p = G.player;
    if (!p.alive) return;
    const mv = Input.moveVector();
    p.thrusting = mv.x !== 0 || mv.y !== 0;

    if (p.dashTimer > 0) {
      // Dashing: locked direction, huge speed, invulnerable.
      p.dashTimer -= dt;
      p.vx = p.dashDir.x * CFG.player.dashSpeed;
      p.vy = p.dashDir.y * CFG.player.dashSpeed;
    } else {
      p.vx += mv.x * CFG.player.accel * dt;
      p.vy += mv.y * CFG.player.accel * dt;
      const d = Math.pow(CFG.player.drag, dt * 60);
      p.vx *= d;
      p.vy *= d;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > CFG.player.maxSpeed) {
        p.vx = p.vx / sp * CFG.player.maxSpeed;
        p.vy = p.vy / sp * CFG.player.maxSpeed;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Soft walls: clamp inside the arena with a small bounce.
    if (p.x < p.radius) { p.x = p.radius; p.vx = Math.abs(p.vx) * 0.4; }
    if (p.x > CFG.W - p.radius) { p.x = CFG.W - p.radius; p.vx = -Math.abs(p.vx) * 0.4; }
    if (p.y < p.radius) { p.y = p.radius; p.vy = Math.abs(p.vy) * 0.4; }
    if (p.y > CFG.H - p.radius) { p.y = CFG.H - p.radius; p.vy = -Math.abs(p.vy) * 0.4; }

    // Aim at the mouse, always.
    p.angle = Math.atan2(Input.mouse.y - p.y, Input.mouse.x - p.x);

    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    for (const k of Object.keys(p.power)) {
      if (p.power[k] > 0) p.power[k] -= dt;
    }

    // Fire while the mouse is held.
    p.fireTimer -= dt;
    const rate = p.power.rapid > 0 ? CFG.player.fireRate * 0.55 : CFG.player.fireRate;
    if (Input.mouse.down && p.fireTimer <= 0) {
      p.fireTimer = rate;
      this.firePlayerBullet(p);
    }
  },

  tryDash() {
    const p = G.player;
    if (!p.alive || p.dashCooldown > 0 || p.dashTimer > 0) return false;
    const mv = Input.moveVector();
    let dx = mv.x, dy = mv.y;
    if (dx === 0 && dy === 0) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
    const len = Math.hypot(dx, dy);
    p.dashDir = { x: dx / len, y: dy / len };
    p.dashTimer = CFG.player.dashTime;
    p.dashCooldown = CFG.player.dashCooldown;
    p.invuln = Math.max(p.invuln, CFG.player.dashTime + 0.08);
    AudioSys.dash();
    World.spawnMuzzle(p.x, p.y, p.angle);
    return true;
  },

  firePlayerBullet(p) {
    const angles = p.power.spread > 0 ? [-0.16, 0, 0.16] : [0];
    for (const off of angles) {
      const a = p.angle + off;
      const nx = p.x + Math.cos(a) * (p.radius + 6);
      const ny = p.y + Math.sin(a) * (p.radius + 6);
      G.bullets.push({
        x: nx, y: ny,
        vx: Math.cos(a) * CFG.player.bulletSpeed + p.vx * 0.35,
        vy: Math.sin(a) * CFG.player.bulletSpeed + p.vy * 0.35,
        radius: CFG.player.bulletRadius,
        life: 1.1, damage: 1,
      });
    }
    World.spawnMuzzle(p.x + Math.cos(p.angle) * (p.radius + 4), p.y + Math.sin(p.angle) * (p.radius + 4), p.angle);
    AudioSys.shoot();
    G.shotsFired++;
  },

  /* ---------------- enemies ---------------- */

  spawnEnemy(type, x, y) {
    const t = ENEMY_TYPES[type];
    const e = {
      type, x, y,
      vx: 0, vy: 0,
      hp: t.hp, maxHp: t.hp,
      radius: t.radius,
      speed: t.speed,
      score: t.score,
      color: t.color, glow: t.glow,
      angle: Math.random() * Math.PI * 2,
      spin: 0,                    // spinner orbit angle
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      shootTimer: 1.5 + Math.random() * 1.5,
      lungeTimer: 1.2 + Math.random() * 1.2, // darter telegraph
      lunging: 0,                 // >0 while lunging
      lungeDir: { x: 0, y: 0 },
      flash: 0,                   // white hit-flash timer
      seed: Math.random() * 1000,
    };
    G.enemies.push(e);
    return e;
  },

  /* Edge spawn point at least 260px from the player. */
  edgeSpawn() {
    for (let tries = 0; tries < 12; tries++) {
      const side = Math.floor(Math.random() * 4);
      let x, y;
      const m = 30;
      if (side === 0) { x = m + Math.random() * (CFG.W - 2 * m); y = m; }
      else if (side === 1) { x = m + Math.random() * (CFG.W - 2 * m); y = CFG.H - m; }
      else if (side === 2) { x = m; y = m + Math.random() * (CFG.H - 2 * m); }
      else { x = CFG.W - m; y = m + Math.random() * (CFG.H - 2 * m); }
      if (Math.hypot(x - G.player.x, y - G.player.y) > 260) return { x, y };
    }
    return { x: 40, y: 40 };
  },

  updateEnemies(dt) {
    const p = G.player;
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist, ny = dy / dist;

      if (e.type === 'drifter' || e.type === 'splitter' || e.type === 'mini') {
        e.vx = nx * e.speed;
        e.vy = ny * e.speed;
        e.angle = Math.atan2(dy, dx);
      } else if (e.type === 'darter') {
        if (e.lunging > 0) {
          e.lunging -= dt;
          e.vx = e.lungeDir.x * ENEMY_TYPES.darter.lungeSpeed;
          e.vy = e.lungeDir.y * ENEMY_TYPES.darter.lungeSpeed;
        } else {
          e.lungeTimer -= dt;
          // Telegraph: creep slowly, then lunge.
          e.vx = nx * e.speed * 0.45;
          e.vy = ny * e.speed * 0.45;
          if (e.lungeTimer <= 0 && dist < 420 && p.alive) {
            e.lunging = 0.42;
            e.lungeDir = { x: nx, y: ny };
            e.lungeTimer = 1.6 + Math.random() * 1.2;
          }
        }
        e.angle = Math.atan2(e.vy, e.vx);
      } else if (e.type === 'spinner') {
        // Orbit the player at ~190px while slowly closing in.
        e.spin += dt * 0.9 * e.orbitDir;
        const want = 190;
        const tx = p.x + Math.cos(e.spin) * want;
        const ty = p.y + Math.sin(e.spin) * want;
        e.vx = (tx - e.x) * 1.6;
        e.vy = (ty - e.y) * 1.6;
        e.angle += dt * 2.4;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && p.alive && dist < 560) {
          e.shootTimer = 2.4 + Math.random() * 0.8;
          G.ebullets.push({
            x: e.x, y: e.y,
            vx: nx * ENEMY_TYPES.spinner.orbSpeed,
            vy: ny * ENEMY_TYPES.spinner.orbSpeed,
            radius: 6, life: 6,
          });
          World.spawnMuzzle(e.x, e.y, Math.atan2(dy, dx));
        }
      } else if (e.type === 'harvester') {
        e.vx = nx * e.speed;
        e.vy = ny * e.speed;
        e.angle += dt * 0.8;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && p.alive) {
          e.shootTimer = 2.8;
          // Radial burst of 10 orbs.
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + e.angle;
            G.ebullets.push({
              x: e.x + Math.cos(a) * (e.radius + 8),
              y: e.y + Math.sin(a) * (e.radius + 8),
              vx: Math.cos(a) * 110, vy: Math.sin(a) * 110,
              radius: 6, life: 7,
            });
          }
          AudioSys.enemyHit();
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      // Enemies stay inside the arena (they slide along the walls).
      e.x = Math.max(e.radius, Math.min(CFG.W - e.radius, e.x));
      e.y = Math.max(e.radius, Math.min(CFG.H - e.radius, e.y));
    }
  },

  /* ---------------- bullets & shards ---------------- */

  updateBullets(dt) {
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.x < -20 || b.x > CFG.W + 20 || b.y < -20 || b.y > CFG.H + 20) {
        G.bullets.splice(i, 1);
      }
    }
    for (let i = G.ebullets.length - 1; i >= 0; i--) {
      const b = G.ebullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.x < -20 || b.x > CFG.W + 20 || b.y < -20 || b.y > CFG.H + 20) {
        G.ebullets.splice(i, 1);
      }
    }
  },

  dropShards(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 120;
      G.shards.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        radius: 6, life: CFG.shardLife, maxLife: CFG.shardLife,
        pulse: Math.random() * Math.PI * 2,
      });
    }
  },

  dropPowerup(x, y, forceKey) {
    const key = forceKey || POWERUP_KEYS[Math.floor(Math.random() * POWERUP_KEYS.length)];
    G.powerups.push({
      key, x, y,
      vx: (Math.random() - 0.5) * 24,
      vy: (Math.random() - 0.5) * 24,
      radius: 15, life: CFG.powerupLife, maxLife: CFG.powerupLife,
      pulse: Math.random() * Math.PI * 2,
    });
  },

  updateShards(dt) {
    const p = G.player;
    const vacuum = p.alive && p.power.magnet > 0;
    const pullR = vacuum ? CFG.shardVacuumRadius : CFG.shardMagnetRadius;
    for (let i = G.shards.length - 1; i >= 0; i--) {
      const s = G.shards[i];
      s.life -= dt;
      s.pulse += dt * 6;
      if (s.life <= 0) { G.shards.splice(i, 1); continue; }
      const dx = p.x - s.x, dy = p.y - s.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (p.alive && dist < pullR) {
        const pull = vacuum ? 900 : 520;
        s.vx += (dx / dist) * pull * dt;
        s.vy += (dy / dist) * pull * dt;
      }
      const d = Math.pow(0.90, dt * 60);
      s.vx *= d;
      s.vy *= d;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (let i = G.powerups.length - 1; i >= 0; i--) {
      const u = G.powerups[i];
      u.life -= dt;
      u.pulse += dt * 5;
      if (u.life <= 0) { G.powerups.splice(i, 1); continue; }
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      if (u.x < u.radius || u.x > CFG.W - u.radius) u.vx *= -1;
      if (u.y < u.radius || u.y > CFG.H - u.radius) u.vy *= -1;
    }
  },

  /* ---------------- collisions ---------------- */

  collide() {
    const p = G.player;
    // Player bullets vs enemies.
    for (let bi = G.bullets.length - 1; bi >= 0; bi--) {
      const b = G.bullets[bi];
      let hit = false;
      for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
        const e = G.enemies[ei];
        const rr = b.radius + e.radius;
        if ((b.x - e.x) * (b.x - e.x) + (b.y - e.y) * (b.y - e.y) < rr * rr) {
          e.hp -= b.damage;
          e.flash = 0.09;
          hit = true;
          if (e.hp <= 0) this.killEnemy(ei);
          else AudioSys.enemyHit();
          break;
        }
      }
      if (hit) G.bullets.splice(bi, 1);
    }

    if (!p.alive) return;

    // Enemies vs player.
    if (p.invuln <= 0 && p.dashTimer <= 0) {
      for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
        const e = G.enemies[ei];
        const rr = p.radius + e.radius - 4;
        if ((p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y) < rr * rr) {
          this.killEnemy(ei, true); // rammed enemy dies too
          Main.hurtPlayer();
          break;
        }
      }
    }
    // Enemy orbs vs player.
    if (p.invuln <= 0 && p.dashTimer <= 0) {
      for (let i = G.ebullets.length - 1; i >= 0; i--) {
        const b = G.ebullets[i];
        const rr = p.radius + b.radius - 2;
        if ((p.x - b.x) * (p.x - b.x) + (p.y - b.y) * (p.y - b.y) < rr * rr) {
          G.ebullets.splice(i, 1);
          Main.hurtPlayer();
          break;
        }
      }
    }
    // Shards vs player.
    for (let i = G.shards.length - 1; i >= 0; i--) {
      const s = G.shards[i];
      const rr = p.radius + s.radius + 6;
      if ((p.x - s.x) * (p.x - s.x) + (p.y - s.y) * (p.y - s.y) < rr * rr) {
        G.shards.splice(i, 1);
        Main.collectShard(s);
      }
    }
    // Power-ups vs player.
    for (let i = G.powerups.length - 1; i >= 0; i--) {
      const u = G.powerups[i];
      const rr = p.radius + u.radius + 4;
      if ((p.x - u.x) * (p.x - u.x) + (p.y - u.y) * (p.y - u.y) < rr * rr) {
        G.powerups.splice(i, 1);
        Main.collectPowerup(u);
      }
    }
  },

  /* Remove enemy ei, pay out score/shards, split splitters, maybe drop a
     power-up. `rammed` means the player touched it: no combo credit. */
  killEnemy(ei, rammed) {
    const e = G.enemies[ei];
    G.enemies.splice(ei, 1);
    const big = e.type === 'harvester';
    World.spawnExplosion(e.x, e.y, e.color, big ? 60 : 22, big ? 320 : 220);
    G.shake = Math.min(G.shake + (big ? CFG.shakeOnDeath : 5), 18);
    AudioSys.explosion(big);
    this.dropShards(e.x, e.y, ENEMY_TYPES[e.type].shards);
    if (e.type === 'splitter') {
      for (let k = 0; k < 2; k++) {
        const m = this.spawnEnemy('mini', e.x + (k === 0 ? -14 : 14), e.y);
        m.vx = (k === 0 ? -1 : 1) * 120;
      }
    }
    if (e.type === 'harvester') {
      this.dropPowerup(e.x, e.y);
      World.addText(e.x, e.y - 30, 'HARVESTER DOWN!', '#ff8df7', true);
    }
    if (!rammed) {
      Main.registerKill(e);
    }
    if (!rammed && e.type !== 'mini' && Math.random() < CFG.powerupDropChance) {
      this.dropPowerup(e.x, e.y);
    }
  },
};
