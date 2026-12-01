'use strict';
/* VOID HARVEST — game loop and state machine: title / play / pause /
   gameover, waves, combo + scoring, lives, and the ?scene= presets used
   only to stage screenshots (the game is fully playable with no params). */

const G = {
  state: 'title',        // title | play | pause | gameover
  time: 0,               // wall-clock seconds since load (drives blink/twinkle)
  playTime: 0,
  score: 0,
  best: 0,
  wave: 0,
  lives: 3,
  kills: 0,
  shotsFired: 0,
  combo: 0,              // kills in the current chain
  comboTimer: 0,         // seconds left before the chain breaks
  multiplier: 1,         // x1..x8, derived from combo
  player: null,
  enemies: [],
  bullets: [],
  ebullets: [],
  shards: [],
  powerups: [],
  particles: [],
  texts: [],
  waveState: 'idle',     // idle | banner | fighting | breather
  waveTimer: 0,
  spawnQueue: [],        // enemy types still to spawn this wave
  spawnTimer: 0,
  banner: '',
  bannerSub: '',
  bannerTimer: 0,
  shake: 0,
  finalScore: 0,
};

const Main = {

  init(canvas) {
    try {
      G.best = Number(localStorage.getItem('voidharvest_best') || 0) || 0;
    } catch (e) { G.best = 0; }
    World.init();
    Render.init(canvas);
    Input.attach(canvas);
    G.player = Entities.makePlayer();
    this.applyScene(new URLSearchParams(window.location.search).get('scene'));
    window.addEventListener('mousedown', () => {
      AudioSys.ensure();
      if (G.state === 'title') this.startGame();
      else if (G.state === 'gameover') this.startGame();
      else if (G.state === 'pause') this.togglePause();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && (G.state === 'title' || G.state === 'gameover')) this.startGame();
    });
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  /* ---- state transitions ---- */

  startGame() {
    G.score = 0;
    G.wave = 0;
    G.lives = 3;
    G.kills = 0;
    G.shotsFired = 0;
    G.combo = 0;
    G.comboTimer = 0;
    G.multiplier = 1;
    G.enemies = [];
    G.bullets = [];
    G.ebullets = [];
    G.shards = [];
    G.powerups = [];
    G.texts = [];
    G.particles = [];
    G.player = Entities.makePlayer();
    G.state = 'play';
    this.nextWave();
  },

  togglePause() {
    if (G.state === 'play') G.state = 'pause';
    else if (G.state === 'pause') G.state = 'play';
  },

  gameOver() {
    G.state = 'gameover';
    G.finalScore = G.score;
    if (G.score > G.best) {
      G.best = G.score;
      try { localStorage.setItem('voidharvest_best', String(G.best)); } catch (e) {}
    }
    AudioSys.gameOver();
    G.shake = 16;
  },

  /* ---- waves ---- */

  nextWave() {
    G.wave++;
    G.waveState = 'banner';
    G.waveTimer = CFG.bannerTime;
    G.banner = 'WAVE ' + G.wave;
    G.bannerSub = G.wave % 5 === 0 ? '⚠ HARVESTER ELITE INBOUND ⚠' : 'Hostiles incoming — harvest them all';
    G.bannerTimer = CFG.bannerTime;
    // Build the spawn queue: escalating count + mix, elite every 5th wave.
    const mix = WAVE_MIX[Math.min(G.wave - 1, WAVE_MIX.length - 1)];
    const queue = [];
    const n = waveSize(G.wave);
    for (let i = 0; i < n; i++) queue.push(mix[Math.floor(Math.random() * mix.length)]);
    if (G.wave % 5 === 0) queue.push('harvester');
    // Shuffle so the mix does not arrive in clumps.
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = queue[i]; queue[i] = queue[j]; queue[j] = t;
    }
    G.spawnQueue = queue;
    G.spawnTimer = 0.4;
  },

  updateWaves(dt) {
    if (G.waveState === 'banner') {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) G.waveState = 'fighting';
      return;
    }
    if (G.waveState === 'fighting') {
      if (G.spawnQueue.length > 0) {
        G.spawnTimer -= dt;
        if (G.spawnTimer <= 0) {
          G.spawnTimer = 0.55;
          const type = G.spawnQueue.shift();
          const at = Entities.edgeSpawn();
          Entities.spawnEnemy(type, at.x, at.y);
        }
      } else if (G.enemies.length === 0) {
        // Wave cleared: bonus + breather, then the next wave.
        const bonus = 100 * G.wave * G.multiplier;
        G.score += bonus;
        World.addText(CFG.W / 2, CFG.H / 2 - 60, 'WAVE ' + G.wave + ' CLEAR  +' + bonus, '#ffe14d', true);
        AudioSys.waveClear();
        G.waveState = 'breather';
        G.waveTimer = CFG.waveBreather;
      }
      return;
    }
    if (G.waveState === 'breather') {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) this.nextWave();
    }
  },

  /* ---- scoring / combo / lives ---- */

  registerKill(e) {
    G.kills++;
    G.combo++;
    G.comboTimer = CFG.comboWindow;
    G.multiplier = Math.min(CFG.comboMax, Math.max(1, G.combo));
    const pts = e.score * G.multiplier;
    G.score += pts;
    World.addText(e.x, e.y - 18, '+' + pts, '#ffffff');
    if (G.combo > 0 && G.combo % 5 === 0) {
      World.addText(G.player.x, G.player.y - 34, 'COMBO x' + G.multiplier + '!', '#ffe14d', true);
    }
  },

  collectShard(s) {
    const pts = CFG.shardValue * G.multiplier;
    G.score += pts;
    World.addText(s.x, s.y - 12, '+' + pts, '#ffe14d');
    AudioSys.shard();
  },

  collectPowerup(u) {
    const info = POWERUPS[u.key];
    const p = G.player;
    if (u.key === 'shield') {
      p.shield = true;
      World.addText(p.x, p.y - 30, 'SHIELD UP', info.color, true);
    } else {
      p.power[u.key] = CFG.powerupDuration;
      World.addText(p.x, p.y - 30, info.label + '!', info.color, true);
    }
    AudioSys.powerup();
  },

  hurtPlayer() {
    const p = G.player;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      World.addText(p.x, p.y - 30, 'SHIELD DOWN', '#54c8ff', true);
      World.spawnExplosion(p.x, p.y, '#54c8ff', 18, 200);
      AudioSys.enemyHit();
      return;
    }
    G.lives--;
    G.combo = 0;
    G.comboTimer = 0;
    G.multiplier = 1;
    p.invuln = CFG.player.invulnTime;
    G.shake = Math.max(G.shake, CFG.shakeOnHit);
    World.spawnExplosion(p.x, p.y, '#ff5d73', 30, 260);
    AudioSys.hurt();
    if (G.lives <= 0) {
      p.alive = false;
      World.spawnExplosion(p.x, p.y, '#e8f6ff', 60, 320);
      this.gameOver();
    }
  },

  /* ---- per-frame ---- */

  frame(dt) {
    G.time += dt;
    if (Input.takeMute()) AudioSys.toggleMute();

    if (G.state === 'title') {
      World.update(dt);
      if (Input.takeRestart() || Input.takePause()) { /* ignore on title */ }
      Render.draw();
      Render.updateHUD();
      return;
    }
    if (G.state === 'pause') {
      if (Input.takePause()) this.togglePause();
      Render.draw();
      Render.updateHUD();
      return;
    }
    if (G.state === 'gameover') {
      World.update(dt);
      World.updateParticles(dt);
      if (G.shake > 0) G.shake = Math.max(0, G.shake - CFG.shakeDecay * dt);
      if (Input.takeRestart()) this.startGame();
      Render.draw();
      Render.updateHUD();
      return;
    }

    // play
    G.playTime += dt;
    if (Input.takePause()) { this.togglePause(); Render.draw(); Render.updateHUD(); return; }
    if (Input.takeDash()) Entities.tryDash();

    // Combo decay.
    if (G.comboTimer > 0) {
      G.comboTimer -= dt;
      if (G.comboTimer <= 0) {
        G.combo = 0;
        G.multiplier = 1;
      }
    }

    this.updateWaves(dt);
    Entities.updatePlayer(dt);
    Entities.updateEnemies(dt);
    Entities.updateBullets(dt);
    Entities.updateShards(dt);
    Entities.collide();
    World.update(dt);
    World.updateParticles(dt);
    if (G.bannerTimer > 0) G.bannerTimer -= dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - CFG.shakeDecay * dt);

    Render.draw();
    Render.updateHUD();
  },

  /* ---- ?scene= presets (screenshots only; normal play needs no params) ---- */

  applyScene(scene) {
    if (!scene) return;
    if (scene === 'title') {
      G.state = 'title';
      return;
    }
    if (scene === 'gameover') {
      // A finished run's game-over screen: real values the game can produce.
      G.state = 'gameover';
      G.score = 12840;
      G.finalScore = 12840;
      G.wave = 7;
      G.kills = 86;
      G.lives = 0;
      G.best = 12840;
      G.player.alive = false;
      return;
    }
    // Combat presets: start a real wave in progress.
    this.startGame();
    if (scene === 'wave3') {
      G.wave = 3;
      G.score = 2450;
      G.combo = 4;
      G.multiplier = 4;
      G.comboTimer = CFG.comboWindow * 0.8;
      G.waveState = 'fighting';
      G.spawnQueue = [];
      G.bannerTimer = 0;
      G.player.power.spread = 7;
      const spots = [[820, 200], [980, 320], [420, 180], [1050, 480], [300, 480], [700, 150]];
      const types = ['drifter', 'darter', 'spinner', 'splitter', 'drifter', 'darter'];
      spots.forEach((s, i) => Entities.spawnEnemy(types[i], s[0], s[1]));
      Entities.dropShards(920, 200, 8);
      Entities.dropShards(420, 540, 5);
      World.spawnExplosion(980, 320, '#ff5d73', 20, 220);
      Entities.dropPowerup(880, 500, 'shield');
    } else if (scene === 'action') {
      // Mid-wave-2 firefight for the cover shot.
      G.wave = 2;
      G.score = 1180;
      G.combo = 3;
      G.multiplier = 3;
      G.comboTimer = CFG.comboWindow * 0.7;
      G.waveState = 'fighting';
      G.spawnQueue = [];
      G.bannerTimer = 0;
      const spots = [[840, 220], [960, 380], [420, 200], [1020, 520], [330, 460]];
      const types = ['drifter', 'darter', 'drifter', 'darter', 'drifter'];
      spots.forEach((s, i) => Entities.spawnEnemy(types[i], s[0], s[1]));
      Entities.dropShards(950, 180, 7);
      Entities.dropShards(400, 560, 5);
      World.spawnExplosion(840, 220, '#ff5d73', 18, 220);
      // Ship fires from the preset: aim right and hold the trigger via input.
      Input.mouse.x = 900;
      Input.mouse.y = 300;
      Input.mouse.down = true;
    } else if (scene === 'combo') {
      // High-combo spread-shot moment.
      G.wave = 4;
      G.score = 6920;
      G.combo = 7;
      G.multiplier = 7;
      G.comboTimer = CFG.comboWindow * 0.85;
      G.waveState = 'fighting';
      G.spawnQueue = [];
      G.bannerTimer = 0;
      G.player.power.spread = 8;
      G.player.power.rapid = 6;
      G.player.shield = true;
      const spots = [[820, 190], [950, 300], [430, 170], [1040, 460], [310, 500], [700, 140], [880, 560], [560, 560]];
      const types = ['drifter', 'darter', 'spinner', 'splitter', 'drifter', 'darter', 'mini', 'drifter'];
      spots.forEach((s, i) => Entities.spawnEnemy(types[i], s[0], s[1]));
      Entities.dropShards(680, 300, 10);
      Entities.dropShards(520, 430, 7);
      Entities.dropShards(900, 420, 6);
      World.spawnExplosion(820, 190, '#ffb02e', 24, 240);
      Input.mouse.x = 880;
      Input.mouse.y = 280;
      Input.mouse.down = true;
    } else if (scene === 'elite') {
      // Wave-5 Harvester fight, dash in use, shield visible.
      G.wave = 5;
      G.score = 4310;
      G.combo = 5;
      G.multiplier = 5;
      G.comboTimer = CFG.comboWindow * 0.75;
      G.waveState = 'fighting';
      G.spawnQueue = [];
      G.banner = 'WAVE 5';
      G.bannerSub = '⚠ HARVESTER ELITE INBOUND ⚠';
      G.bannerTimer = 1.6;
      G.player.shield = true;
      G.player.dashCooldown = 0;
      Entities.spawnEnemy('harvester', 980, 280);
      Entities.spawnEnemy('drifter', 700, 180);
      Entities.spawnEnemy('spinner', 1040, 480);
      Entities.spawnEnemy('darter', 420, 500);
      Entities.dropShards(760, 380, 5);
      Entities.dropPowerup(560, 240, 'shield');
      Input.mouse.x = 980;
      Input.mouse.y = 280;
      Input.mouse.down = true;
    }
  },
};

// Debug handle for the screenshot driver (read-only checks, no cheats).
window.VOID_HARVEST = G;

document.addEventListener('DOMContentLoaded', () => {
  Main.init(document.getElementById('game'));
});
