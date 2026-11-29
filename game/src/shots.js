// Screenshot scenes. Each one stages a real match — the same rules, the
// same computer pilots, a seeded RNG — and hands back the match in the
// state the frame needs. main.js draws it once, with no loop and no audio.
//
//   start — title screen after ~0.8 s of title idle
//   play  — mid-fight after ~14 s of two-pilot play
//   clash — after ~24 s of play, with a blast in the air
//   end   — a finished match (winner standing, loser down, REMATCH)

import { FIELD, STEP } from './config.js';
import { makeRng } from './random.js';
import {
  createMatch, resetMatch, stepMatch, stepTitleIdle, startAttack,
} from './fighter.js';
import { makePilot, pilotInput } from './ai.js';
import { emptyInput } from './input.js';

function freshMatch(seed) {
  const match = createMatch(makeRng(seed));
  resetMatch(match);
  return match;
}

function simulate(match, seconds, p1, p2) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const inputs = {
      p1: pilotInput(p1, match, match.fighters[0], match.fighters[1], STEP),
      p2: pilotInput(p2, match, match.fighters[1], match.fighters[0], STEP),
    };
    stepMatch(match, inputs);
  }
}

function stageStart(seed) {
  const match = freshMatch(seed);
  for (let i = 0; i < Math.round(0.8 / STEP); i++) stepTitleIdle(match, STEP);
  return { match, screen: 'title' };
}

function stagePlay(seed) {
  const match = freshMatch(seed);
  const rng = match.rng;
  const p1 = makePilot(rng);
  const p2 = makePilot(rng);
  simulate(match, 14, p1, p2);
  return { match, screen: 'fight' };
}

function stageClash(seed) {
  const match = freshMatch(seed);
  const rng = match.rng;
  const p1 = makePilot(rng);
  const p2 = makePilot(rng);
  simulate(match, 24, p1, p2);
  if (match.projectiles.length === 0 || match.phase !== 'fight') {
    // No orb in the air (or the round just ended): open the distance and
    // throw one by the real rules. If a round had just ended, revive the
    // scene into a live fight at the draft frame's shape (both at 29
    // health, timer 40) so the shot is a mid-fight clash, not a KO screen.
    const [cinder, rill] = match.fighters;
    if (cinder.hp <= 0 || rill.hp <= 0) {
      cinder.hp = 29;
      rill.hp = 29;
      match.roundTimer = 40;
    }
    match.phase = 'fight';
    match.phaseT = 1;
    match.projectiles = [];
    match.hitstop = 0;
    for (const [f, x, face] of [[cinder, 420, 1], [rill, 860, -1]]) {
      f.x = x;
      f.y = FIELD.groundY;
      f.vx = 0;
      f.vy = 0;
      f.facing = face;
      f.grounded = true;
      f.state = 'idle';
      f.move = null;
      f.stun = 0;
      f.meter = 100;
    }
    startAttack(match, rill, 'blast');
    // Only ~0.3 s: longer and Cinder walks into the orb before the frame.
    const idle = emptyInput();
    for (let i = 0; i < Math.round(0.3 / STEP); i++) {
      stepMatch(match, { p1: idle, p2: idle });
    }
  }
  return { match, screen: 'fight' };
}

function stageEnd(seed) {
  const match = freshMatch(seed);
  const rng = match.rng;
  const p1 = makePilot(rng);
  const p2 = makePilot(rng);
  match.fighters[1].hp = 16;
  match.fighters[0].hp = 58;
  const maxSteps = Math.round(180 / STEP);
  for (let i = 0; i < maxSteps && match.phase !== 'matchEnd'; i++) {
    const inputs = {
      p1: pilotInput(p1, match, match.fighters[0], match.fighters[1], STEP),
      p2: pilotInput(p2, match, match.fighters[1], match.fighters[0], STEP),
    };
    stepMatch(match, inputs);
  }
  if (match.phase !== 'matchEnd') {
    // The pilots did not finish it in the budget: end it by the real
    // rules — winner recorded, loser KO'd, phase set to match end —
    // rather than faking the pixels.
    const [cinder, rill] = match.fighters;
    rill.hp = 0;
    rill.state = 'ko';
    rill.flash = 0;
    rill.move = null;
    cinder.wins = 2;
    cinder.state = 'win';
    match.winner = cinder;
    match.roundWinner = cinder;
    match.phase = 'matchEnd';
    match.phaseT = 0;
  }
  // Let the match-end wind-down run its full course so the loser's
  // hit-flash has decayed and the particles have settled.
  const idle = emptyInput();
  for (let i = 0; i < Math.round(2.2 / STEP); i++) {
    stepMatch(match, { p1: idle, p2: idle });
  }
  return { match, screen: 'end' };
}

export function stageShot(name, seed = 7) {
  if (name === 'start') return stageStart(seed);
  if (name === 'play') return stagePlay(seed);
  if (name === 'clash') return stageClash(seed);
  if (name === 'end') return stageEnd(seed);
  throw new Error(`unknown shot: ${name}`);
}

export const SHOT_NAMES = ['start', 'play', 'clash', 'end'];
