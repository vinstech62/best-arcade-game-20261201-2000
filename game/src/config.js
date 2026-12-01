'use strict';
/* VOID HARVEST — tuning constants, enemy types and the power-up table.
   One job: every number the game balances on lives here, so tuning never
   means hunting through logic. */

const CFG = {
  W: 1280,
  H: 720,

  player: {
    radius: 14,
    accel: 1500,       // thrust pixels / s^2
    maxSpeed: 340,
    drag: 0.90,        // velocity kept per 60fps frame (exponential)
    fireRate: 0.16,    // seconds between shots
    bulletSpeed: 660,
    bulletRadius: 4,
    dashSpeed: 950,
    dashTime: 0.18,    // seconds of dash flight
    dashCooldown: 2.5, // seconds before the next dash
    invulnTime: 2.0,   // seconds of mercy after a hit
  },

  comboWindow: 3.0,    // seconds a kill chain stays alive
  comboMax: 8,         // highest multiplier
  shardValue: 25,      // score per shard, before the multiplier
  shardMagnetRadius: 150,  // shards drift in from this far
  shardVacuumRadius: 460,  // MAGNET power-up pull radius
  shardLife: 14,       // seconds before a shard fades

  powerupDropChance: 0.12, // chance a kill drops a power-up
  powerupLife: 12,     // seconds a power-up floats before vanishing
  powerupDuration: 10, // seconds a picked-up power-up lasts

  waveBreather: 2.5,   // seconds between waves
  bannerTime: 2.0,     // seconds the WAVE N banner stays up
  shakeDecay: 26,      // screen-shake units lost per second
  shakeOnHit: 14,
  shakeOnDeath: 9,
};

const ENEMY_TYPES = {
  drifter: {
    label: 'DRIFTER', hp: 1, radius: 16, speed: 46, score: 50,
    color: '#ff5d73', glow: '#ff8fa0', shards: 2,
    desc: 'Slow rock that drifts toward your ship.',
  },
  darter: {
    label: 'DARTER', hp: 1, radius: 13, speed: 95, score: 100,
    color: '#ffb02e', glow: '#ffd27a', shards: 2, lungeSpeed: 420,
    desc: 'Fast hunter: telegraphs, then lunges.',
  },
  spinner: {
    label: 'SPINNER', hp: 3, radius: 18, speed: 34, score: 150,
    color: '#b78cff', glow: '#d3b3ff', shards: 3, orbSpeed: 130,
    desc: 'Orbits you and spits slow orbs.',
  },
  splitter: {
    label: 'SPLITTER', hp: 2, radius: 20, speed: 38, score: 120,
    color: '#4de3a5', glow: '#8ff5c8', shards: 2,
    desc: 'Splits into two minis when destroyed.',
  },
  mini: {
    label: 'MINI', hp: 1, radius: 9, speed: 150, score: 25,
    color: '#4de3a5', glow: '#8ff5c8', shards: 1,
    desc: 'A fast fragment of a splitter.',
  },
  harvester: {
    label: 'HARVESTER', hp: 42, radius: 46, speed: 26, score: 1000,
    color: '#ff3df0', glow: '#ff8df7', shards: 14,
    desc: 'Elite of every fifth wave. Radial bursts, huge haul.',
  },
};

/* Which enemy types may appear from which wave on. */
const WAVE_MIX = [
  ['drifter'],                                  // wave 1
  ['drifter', 'darter'],                        // wave 2
  ['drifter', 'darter', 'spinner'],             // wave 3
  ['drifter', 'darter', 'spinner', 'splitter'], // wave 4+
];

const POWERUPS = {
  shield: { label: 'SHIELD', color: '#54c8ff', desc: 'Blocks one hit' },
  rapid:  { label: 'RAPID',  color: '#ffe14d', desc: 'Faster fire · 10s' },
  spread: { label: 'SPREAD', color: '#ff7ad9', desc: '3-way shot · 10s' },
  magnet: { label: 'MAGNET', color: '#7dff6a', desc: 'Shard vacuum · 10s' },
};
const POWERUP_KEYS = ['shield', 'rapid', 'spread', 'magnet'];

/* Wave size: base + growth per wave, capped so the arena stays readable. */
function waveSize(n) {
  return Math.min(6 + n * 2, 26);
}
