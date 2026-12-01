'use strict';
/* VOID HARVEST — tiny WebAudio bleeps. No audio files, no network.
   The context is created lazily on the first user gesture (browsers block
   audio before that), and M toggles mute. Every call is mute-safe: if the
   context does not exist yet, nothing happens. */

const AudioSys = {
  ctx: null,
  muted: false,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  /* One oscillator blip: frequency slides from f0 to f1 over `dur` seconds. */
  blip(f0, f1, dur, type, vol) {
    if (this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(Math.max(20, f0), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      gain.gain.setValueAtTime(vol || 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* audio is garnish; never break the game */ }
  },

  shoot()    { this.blip(880, 320, 0.07, 'square', 0.045); },
  enemyHit() { this.blip(300, 140, 0.06, 'triangle', 0.05); },
  explosion(big) {
    this.blip(big ? 220 : 320, 40, big ? 0.5 : 0.28, 'sawtooth', big ? 0.14 : 0.09);
    this.blip(90, 30, 0.35, 'triangle', 0.10);
  },
  pickup()   { this.blip(660, 1320, 0.12, 'sine', 0.09); },
  shard()    { this.blip(1180, 1560, 0.05, 'sine', 0.035); },
  powerup()  { this.blip(520, 1040, 0.18, 'sine', 0.10); this.blip(780, 1560, 0.18, 'sine', 0.06); },
  waveClear(){ this.blip(440, 440, 0.10, 'sine', 0.08); this.blip(660, 660, 0.14, 'sine', 0.08); },
  dash()     { this.blip(240, 720, 0.12, 'sawtooth', 0.05); },
  hurt()     { this.blip(180, 60, 0.4, 'sawtooth', 0.14); },
  gameOver() {
    this.blip(392, 392, 0.22, 'triangle', 0.10);
    this.blip(311, 311, 0.22, 'triangle', 0.10);
    this.blip(233, 110, 0.55, 'triangle', 0.10);
  },
};
