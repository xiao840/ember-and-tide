// EMBER & TIDE — wiring. Two modes:
//
//   ?shot=<name>&seed=7 — stage one screenshot scene and draw it once,
//   with no loop and no audio (headless capture).
//   live — the title / fight / match-end screens on a fixed-step loop.
//
// A small read-only debug handle is exposed on the window so a play-test
// can inspect the live match.

import { STEP } from './config.js';
import { makeRng } from './random.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { Sound } from './audio.js';
import {
  createMatch, resetMatch, stepMatch, stepTitleIdle,
} from './fighter.js';
import { makePilot, pilotInput } from './ai.js';
import { render, UI, pointInRect } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const sound = new Sound();

const debug = {
  match: null,
  screen: 'title',
  paused: false,
  cpuP2: false,
};
Object.defineProperty(window, '__emberTide', { value: debug });

function startMatch(match) {
  resetMatch(match);
  debug.screen = 'fight';
  debug.paused = false;
}

if (params.has('shot')) {
  // Screenshot mode: one staged frame, drawn once.
  const name = params.get('shot') || 'start';
  const seed = Number(params.get('seed') || '7');
  const staged = stageShot(name, seed);
  debug.match = staged.match;
  debug.screen = staged.screen;
  document.body.classList.add('shot');
  render(ctx, staged.match, { screen: staged.screen, paused: false, cpuP2: false });
  document.title = `EMBER & TIDE — shot ${name}`;
} else {
  const match = createMatch(makeRng((Math.random() * 0x7fffffff) | 0));
  match.sfx = sound;
  debug.match = match;
  const input = new Input(canvas);
  const cpuPilot = makePilot(makeRng((Math.random() * 0x7fffffff) | 0));
  debug.cpuP2 = false;

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    sound.ensure();
  });
  window.addEventListener('pointerdown', () => sound.ensure());

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (debug.paused) {
      render(ctx, match, { screen: debug.screen, paused: true, cpuP2: debug.cpuP2 });
      const resume = input.pausePressed();
      input.endStep();
      input.takeClicks();
      if (resume) debug.paused = false;
      return;
    }
    accumulator += elapsed;

    while (accumulator >= STEP) {
      accumulator -= STEP;
      input.now = match.time;

      // Global keys.
      if (input.mutePressed()) sound.toggleMute();
      if (input.cpuTogglePressed() && debug.screen === 'title') debug.cpuP2 = !debug.cpuP2;
      if (input.pausePressed() && debug.screen === 'fight') debug.paused = true;
      if (input.confirmPressed()) {
        if (debug.screen === 'title') startMatch(match);
        else if (debug.screen === 'end') startMatch(match);
      }

      // Clicks.
      for (const click of input.takeClicks()) {
        if (debug.screen === 'title') {
          if (pointInRect(click.x, click.y, UI.fightButton)) startMatch(match);
          else if (pointInRect(click.x, click.y, UI.p2Toggle)) debug.cpuP2 = !debug.cpuP2;
        } else if (debug.screen === 'end') {
          if (pointInRect(click.x, click.y, UI.rematchButton)) startMatch(match);
        }
      }

      if (debug.screen === 'title') {
        stepTitleIdle(match, STEP);
      } else if (debug.screen === 'fight' || debug.screen === 'end') {
        const p1 = input.readPlayer(P1_KEYS, 'p1', match.time);
        const p2 = debug.cpuP2
          ? pilotInput(cpuPilot, match, match.fighters[1], match.fighters[0], STEP)
          : input.readPlayer(P2_KEYS, 'p2', match.time);
        stepMatch(match, { p1, p2 });
        if (match.phase === 'matchEnd' && debug.screen === 'fight') debug.screen = 'end';
      }
      input.endStep();
    }

    render(ctx, match, { screen: debug.screen, paused: debug.paused, cpuP2: debug.cpuP2 });
  }

  requestAnimationFrame(frame);
}
