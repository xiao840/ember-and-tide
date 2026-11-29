// Keyboard and pointer input, kept separate from the rules so the engine
// can be driven by the computer pilot with the exact same input shape.
//
// One step's input for a fighter:
//   { left, right, jump, block, jab, kick, blast, dashLeft, dashRight }
// left/right/block are held states; jump/jab/kick/blast are edge flags
// that are true for a single step; dashLeft/dashRight fire on a
// double-tap of the matching move key.

import { DOUBLE_TAP_WINDOW } from './config.js';

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', blast: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: ['Comma', 'Numpad1'], kick: ['Period', 'Numpad2'], blast: ['Slash', 'Numpad3'],
};

function blankInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jab: false, kick: false, blast: false, dashLeft: false, dashRight: false,
  };
}

function keySet(keys, code) {
  if (Array.isArray(keys)) return keys.includes(code);
  return keys === code;
}

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.lastTap = { p1Left: -9, p1Right: -9, p2Left: -9, p2Right: -9 };
    this.now = 0;
    this.clicks = [];
    this.onKey = (event) => {
      if (event.repeat) return;
      const code = event.code;
      this.held.add(code);
      this.pressed.add(code);
      const t = this.now;
      if (code === P1_KEYS.left) this.tapDash('p1Left', 'p1DashLeft', t);
      if (code === P1_KEYS.right) this.tapDash('p1Right', 'p1DashRight', t);
      if (code === P2_KEYS.left) this.tapDash('p2Left', 'p2DashLeft', t);
      if (code === P2_KEYS.right) this.tapDash('p2Right', 'p2DashRight', t);
    };
    this.onKeyUp = (event) => {
      this.held.delete(event.code);
    };
    this.onPointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.clicks.push({ x, y });
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointerdown', this.onPointer);
  }

  tapDash(slot, dashFlag, t) {
    const last = this.lastTap[slot];
    if (t - last <= DOUBLE_TAP_WINDOW) {
      this.pressed.add(dashFlag);
      this.lastTap[slot] = -9;
    } else {
      this.lastTap[slot] = t;
    }
  }

  // Build one step's input for a player from the current key state.
  // `player` is 'p1' or 'p2'; `now` is the match clock, used for
  // double-tap timing.
  readPlayer(map, player, now) {
    this.now = now;
    const held = this.held;
    const pressed = this.pressed;
    const out = blankInput();
    out.left = held.has(map.left);
    out.right = held.has(map.right);
    out.block = held.has(map.block);
    out.jump = [...pressed].some((c) => keySet(map.jump, c));
    out.jab = [...pressed].some((c) => keySet(map.jab, c));
    out.kick = [...pressed].some((c) => keySet(map.kick, c));
    out.blast = [...pressed].some((c) => keySet(map.blast, c));
    out.dashLeft = pressed.has(`${player}DashLeft`);
    out.dashRight = pressed.has(`${player}DashRight`);
    return out;
  }

  // Edge flags live for exactly one step: clear them after the step.
  endStep() {
    this.pressed.clear();
  }

  // Take and clear the click queue.
  takeClicks() {
    const clicks = this.clicks;
    this.clicks = [];
    return clicks;
  }

  // Global keys that are not part of a fighter's input.
  confirmPressed() {
    return this.pressed.has('Enter') || this.pressed.has('NumpadEnter');
  }

  mutePressed() {
    return this.pressed.has('KeyM');
  }

  cpuTogglePressed() {
    return this.pressed.has('KeyC');
  }

  pausePressed() {
    return this.pressed.has('KeyP') || this.pressed.has('Escape');
  }
}

export function emptyInput() {
  return blankInput();
}
