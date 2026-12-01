'use strict';
/* VOID HARVEST — keyboard + mouse. WASD/arrows to move, mouse to aim,
   hold left-click to shoot, Space dash, P pause, R restart, M mute.
   The game reads this module's state each frame; nothing here decides
   what a press *means* — main.js owns that. */

const Input = {
  keys: {},            // code -> true while held
  mouse: { x: CFG.W / 2, y: CFG.H / 2 - 120, down: false },
  dashQueued: false,   // set on Space keydown, consumed by main.js
  pauseQueued: false,  // set on P keydown
  restartQueued: false,// set on R keydown
  muteQueued: false,   // set on M keydown
  anyGesture: false,   // first click/key: wakes audio + starts from title

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'Space') this.dashQueued = true;
        if (e.code === 'KeyP') this.pauseQueued = true;
        if (e.code === 'KeyR') this.restartQueued = true;
        if (e.code === 'KeyM') this.muteQueued = true;
        this.anyGesture = true;
      }
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    const track = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (CFG.W / r.width);
      this.mouse.y = (e.clientY - r.top) * (CFG.H / r.height);
    };
    canvas.addEventListener('mousemove', track);
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        track(e);
        this.mouse.down = true;
        this.anyGesture = true;
        AudioSys.ensure();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Lose focus mid-hold: never keep firing or thrusting on stale input.
    window.addEventListener('blur', () => {
      this.keys = {};
      this.mouse.down = false;
    });
  },

  down(code) { return !!this.keys[code]; },

  /* Movement vector from WASD + arrows, normalized. */
  moveVector() {
    let x = 0, y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  },

  takeDash()    { const v = this.dashQueued;    this.dashQueued = false;    return v; },
  takePause()   { const v = this.pauseQueued;   this.pauseQueued = false;   return v; },
  takeRestart() { const v = this.restartQueued; this.restartQueued = false; return v; },
  takeMute()    { const v = this.muteQueued;    this.muteQueued = false;    return v; },
};
