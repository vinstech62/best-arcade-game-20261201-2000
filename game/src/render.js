'use strict';
/* VOID HARVEST — all drawing: arena, starfield, entities, particles and
   the canvas screens (title / pause / wave banner / game over). The DOM
   HUD (score, wave, lives, combo, dash, power-ups) is updated here too,
   because drawing and HUD are the same "what the player sees" job. */

const Render = {
  ctx: null,
  hud: {},

  init(canvas) {
    this.ctx = canvas.getContext('2d');
    const id = (n) => document.getElementById(n);
    this.hud = {
      root: id('hud'),
      wave: id('hud-wave'),
      score: id('hud-score'),
      comboLabel: id('hud-combo-label'),
      comboBar: id('hud-combo-bar'),
      lives: id('hud-lives'),
      credits: id('hud-credits'),
      dashBar: id('hud-dash-bar'),
      dashLabel: id('hud-dash-label'),
      powerups: id('hud-powerups'),
      mute: id('hud-mute'),
    };
  },

  draw() {
    const ctx = this.ctx;
    const p = G.player;
    ctx.save();
    // Screen shake: offset everything by a decaying random vector.
    if (G.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    }
    this.drawArena(ctx, p);
    this.drawShards(ctx);
    this.drawPowerups(ctx);
    this.drawEnemies(ctx);
    if (p.alive && (G.state === 'play' || G.state === 'pause')) this.drawPlayer(ctx, p);
    this.drawBullets(ctx);
    this.drawParticles(ctx);
    this.drawTexts(ctx);
    ctx.restore();

    if (G.state === 'title') this.drawTitle(ctx);
    if (G.state === 'pause') this.drawPause(ctx);
    if (G.state === 'gameover') this.drawGameOver(ctx);
    if (G.state === 'play' && G.bannerTimer > 0) this.drawBanner(ctx);
  },

  drawArena(ctx, p) {
    // Deep-space gradient.
    const g = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, 80, CFG.W / 2, CFG.H / 2, 900);
    g.addColorStop(0, '#0b1030');
    g.addColorStop(0.6, '#070a1e');
    g.addColorStop(1, '#03040a');
    ctx.fillStyle = g;
    ctx.fillRect(-30, -30, CFG.W + 60, CFG.H + 60);

    // Parallax starfield.
    for (const s of World.stars) {
      const off = World.starOffset(s.layer, p ? p.x : CFG.W / 2, p ? p.y : CFG.H / 2);
      const tw = 0.55 + 0.45 * Math.sin(s.tw);
      ctx.globalAlpha = tw * [0.5, 0.75, 1][s.layer];
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(s.x + off.x, s.y + off.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    // Drifting dust motes.
    for (const d of World.dust) {
      ctx.globalAlpha = d.a;
      ctx.fillStyle = '#8fa8ff';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Arena border: a glowing frame so the walls read at a glance.
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, CFG.W - 12, CFG.H - 12);
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.12)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, CFG.W - 6, CFG.H - 6);
  },

  drawPlayer(ctx, p) {
    // Invulnerability blink.
    if (p.invuln > 0 && Math.floor(G.time * 14) % 2 === 0 && p.dashTimer <= 0) {
      ctx.globalAlpha = 0.35;
    }
    // Engine flame when thrusting.
    if (p.thrusting) {
      const bx = p.x - Math.cos(p.angle) * (p.radius + 2);
      const by = p.y - Math.sin(p.angle) * (p.radius + 2);
      const fl = 12 + Math.random() * 10;
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.moveTo(bx - Math.cos(p.angle) * fl, by - Math.sin(p.angle) * fl);
      ctx.lineTo(bx + Math.cos(p.angle + 2.5) * 7, by + Math.sin(p.angle + 2.5) * 7);
      ctx.lineTo(bx + Math.cos(p.angle - 2.5) * 7, by + Math.sin(p.angle - 2.5) * 7);
      ctx.closePath();
      ctx.fill();
    }
    // Shield ring.
    if (p.shield) {
      ctx.strokeStyle = 'rgba(84, 200, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10 + Math.sin(G.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Ship: a sleek arrow with a cyan cockpit glow.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius + 14);
    glow.addColorStop(0, 'rgba(84, 200, 255, 0.5)');
    glow.addColorStop(1, 'rgba(84, 200, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    ctx.strokeStyle = '#54c8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.radius + 6, 0);
    ctx.lineTo(-p.radius * 0.8, p.radius * 0.85);
    ctx.lineTo(-p.radius * 0.35, 0);
    ctx.lineTo(-p.radius * 0.8, -p.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#54c8ff';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;

    // Aim reticle at the mouse.
    ctx.strokeStyle = 'rgba(232, 246, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(Input.mouse.x, Input.mouse.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(Input.mouse.x - 14, Input.mouse.y);
    ctx.lineTo(Input.mouse.x - 6, Input.mouse.y);
    ctx.moveTo(Input.mouse.x + 6, Input.mouse.y);
    ctx.lineTo(Input.mouse.x + 14, Input.mouse.y);
    ctx.moveTo(Input.mouse.x, Input.mouse.y - 14);
    ctx.lineTo(Input.mouse.x, Input.mouse.y - 6);
    ctx.moveTo(Input.mouse.x, Input.mouse.y + 6);
    ctx.lineTo(Input.mouse.x, Input.mouse.y + 14);
    ctx.stroke();
  },

  drawEnemies(ctx) {
    for (const e of G.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, e.radius + 16);
      glow.addColorStop(0, e.glow + '55');
      glow.addColorStop(1, e.glow + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
      ctx.strokeStyle = e.glow;
      ctx.lineWidth = 2;
      if (e.type === 'drifter') {
        // Jagged rock.
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + e.seed;
          const r = e.radius * (0.75 + 0.25 * Math.sin(e.seed + k * 2.3));
          const px = Math.cos(a) * r, py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.type === 'darter') {
        // Dart: telegraphs with a bright core while about to lunge.
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(e.radius + 4, 0);
        ctx.lineTo(-e.radius * 0.7, e.radius * 0.7);
        ctx.lineTo(-e.radius * 0.3, 0);
        ctx.lineTo(-e.radius * 0.7, -e.radius * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (e.lungeTimer < 0.45 && e.lunging <= 0) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (e.type === 'spinner') {
        // Spiked orb, rotating.
        ctx.rotate(e.angle);
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const r = k % 2 === 0 ? e.radius : e.radius * 0.55;
          const px = Math.cos(a) * r, py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'splitter' || e.type === 'mini') {
        // Hex cell.
        ctx.rotate(e.seed + G.time * 0.6);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = Math.cos(a) * e.radius, py = Math.sin(a) * e.radius;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'harvester') {
        // Elite: big ringed maw with rotating teeth.
        ctx.rotate(e.angle);
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const r = k % 2 === 0 ? e.radius : e.radius * 0.72;
          const px = Math.cos(a) * r, py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1a0518';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // HP bar for tough enemies.
      if (e.maxHp > 1 && e.hp < e.maxHp) {
        const w = e.radius * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 5);
      }
    }
  },

  drawBullets(ctx) {
    for (const b of G.bullets) {
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffb02e';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (const b of G.ebullets) {
      ctx.fillStyle = '#ff5df0';
      ctx.shadowColor = '#ff3df0';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  },

  drawShards(ctx) {
    for (const s of G.shards) {
      const blink = s.life < 3 ? (Math.floor(s.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      const pulse = 1 + 0.25 * Math.sin(s.pulse);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.pulse * 0.6);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffb02e';
      ctx.shadowBlur = 10;
      const r = s.radius * pulse;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.6, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  },

  drawPowerups(ctx) {
    const glyph = { shield: 'S', rapid: 'R', spread: 'W', magnet: 'M' };
    for (const u of G.powerups) {
      const blink = u.life < 3 ? (Math.floor(u.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      const info = POWERUPS[u.key];
      const bob = Math.sin(u.pulse) * 3;
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.globalAlpha = blink;
      ctx.fillStyle = 'rgba(4, 8, 24, 0.8)';
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = info.color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph[u.key], 0, 1);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  drawParticles(ctx) {
    for (const p of G.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of G.texts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = t.big ? 'bold 26px system-ui, sans-serif' : 'bold 16px system-ui, sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  },

  /* ---- full-screen canvas states ---- */

  panel(ctx, w, h) {
    ctx.fillStyle = 'rgba(3, 5, 16, 0.72)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.fillStyle = 'rgba(10, 16, 44, 0.92)';
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.5)';
    ctx.lineWidth = 2;
    const x = (CFG.W - w) / 2, y = (CFG.H - h) / 2;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    return { x, y };
  },

  drawTitle(ctx) {
    const { x, y } = this.panel(ctx, 640, 460);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#54c8ff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('VOID HARVEST', CFG.W / 2, y + 88);
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('A TWIN-STICK ARENA SHOOTER', CFG.W / 2, y + 126);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '17px system-ui, sans-serif';
    const lines = [
      'Blast the waves. Harvest the shards. Chain the combo.',
      '',
      'WASD / arrows — move      Mouse — aim      Hold click — fire',
      'SPACE — dash (invulnerable)      P — pause      M — mute',
      '',
      'Shards raise your score and feed the combo (x1–x8).',
      'Every 5th wave a giant HARVESTER elite arrives.',
      'Power-ups: SHIELD · RAPID · SPREAD · MAGNET.',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, CFG.W / 2, y + 168 + i * 26));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.floor(G.time * 2) % 2 === 0;
    if (blink) ctx.fillText('CLICK OR PRESS ENTER TO START', CFG.W / 2, y + 412);
    if (G.best > 0) {
      ctx.fillStyle = '#8fa8ff';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('BEST SCORE: ' + G.best.toLocaleString('en-US'), CFG.W / 2, y + 440);
    }
    void x;
  },

  drawPause(ctx) {
    this.panel(ctx, 420, 170);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', CFG.W / 2, CFG.H / 2 - 18);
    ctx.fillStyle = '#8fa8ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P or click to resume', CFG.W / 2, CFG.H / 2 + 26);
  },

  drawBanner(ctx) {
    const a = Math.min(1, G.bannerTimer / 0.4, (CFG.bannerTime - G.bannerTimer) / 0.4 + 0.6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 24;
    ctx.fillText(G.banner, CFG.W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(G.bannerSub || '', CFG.W / 2, 228);
    ctx.restore();
  },

  drawGameOver(ctx) {
    const { y } = this.panel(ctx, 560, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('GAME OVER', CFG.W / 2, y + 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE  ' + G.score.toLocaleString('en-US'), CFG.W / 2, y + 140);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('WAVE REACHED  ' + G.wave, CFG.W / 2, y + 180);
    ctx.fillText('ENEMIES DESTROYED  ' + G.kills, CFG.W / 2, y + 212);
    ctx.fillText('BEST SCORE  ' + G.best.toLocaleString('en-US'), CFG.W / 2, y + 244);
    if (G.score >= G.best && G.score > 0) {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', CFG.W / 2, y + 282);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', CFG.W / 2, y + 330);
  },

  /* ---- DOM HUD ---- */

  updateHUD() {
    const h = this.hud;
    const inGame = G.state === 'play' || G.state === 'pause' || G.state === 'gameover';
    h.root.style.display = inGame ? 'block' : 'none';
    if (!inGame) return;
    h.wave.textContent = 'WAVE ' + Math.max(1, G.wave);
    h.score.textContent = G.score.toLocaleString('en-US');
    const mult = G.multiplier;
    h.comboLabel.textContent = mult > 1 ? 'COMBO x' + mult : 'COMBO';
    h.comboLabel.style.color = mult >= 6 ? '#ffe14d' : mult >= 3 ? '#ff9a3d' : '#8fa8ff';
    const frac = G.comboTimer > 0 ? G.comboTimer / CFG.comboWindow : 0;
    h.comboBar.style.width = Math.round(frac * 100) + '%';
    h.comboBar.style.background = mult >= 6 ? '#ffe14d' : '#54c8ff';
    h.lives.textContent = '▲'.repeat(Math.max(0, G.lives)) + '◇'.repeat(Math.max(0, 3 - G.lives));
    h.credits.textContent = 'CREDITS ' + Math.max(0, G.lives);
    const p = G.player;
    const dashFrac = p ? 1 - Math.max(0, p.dashCooldown) / CFG.player.dashCooldown : 1;
    h.dashBar.style.width = Math.round(dashFrac * 100) + '%';
    h.dashLabel.textContent = dashFrac >= 1 ? 'DASH READY [SPACE]' : 'DASH…';
    let pu = '';
    if (p) {
      if (p.shield) pu += '<span class="pu" style="color:#54c8ff">SHIELD ●</span>';
      for (const k of ['rapid', 'spread', 'magnet']) {
        if (p.power[k] > 0) {
          pu += '<span class="pu" style="color:' + POWERUPS[k].color + '">' +
            POWERUPS[k].label + ' ' + Math.ceil(p.power[k]) + 's</span>';
        }
      }
    }
    h.powerups.innerHTML = pu;
    h.mute.textContent = AudioSys.muted ? 'MUTED [M]' : 'SOUND ON [M]';
  },
};
