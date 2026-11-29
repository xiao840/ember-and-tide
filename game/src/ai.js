// The computer pilot: drives one fighter, for CPU P2 and for the
// screenshot scenes (where the same decision function drives both).
//
// It re-decides roughly every 0.12 s with a little jitter and a random
// aggression per pilot. It never strikes from farther than its jab can
// reach — whiffing from mid-range is the one thing it must not do.

import { MOVES } from './config.js';
import { emptyInput } from './input.js';

export function makePilot(rng, aggression = null) {
  const pilot = {
    rng,
    aggression: aggression === null ? 0.35 + rng() * 0.5 : aggression,
    nextDecision: 0,
    held: emptyInput(),
  };
  return pilot;
}

function incomingProjectile(match, me) {
  for (const p of match.projectiles) {
    if (p.owner === me) continue;
    const closing = (p.vx > 0 && p.x < me.x) || (p.vx < 0 && p.x > me.x);
    if (closing && Math.abs(p.x - me.x) < 230) return p;
  }
  return null;
}

// Recompute the held input for `me` against `foe`. Called every step;
// it only re-decides when the decision timer runs out, so the pilot
// commits to a short plan instead of twitching every frame.
export function pilotInput(pilot, match, me, foe, dt) {
  const rng = pilot.rng;
  pilot.nextDecision -= dt;
  const held = pilot.held;
  // Edge flags are one-step only: clear them unless this step re-decides.
  held.jump = false;
  held.jab = false;
  held.kick = false;
  held.blast = false;
  held.dashLeft = false;
  held.dashRight = false;

  if (pilot.nextDecision > 0) return held;
  pilot.nextDecision = 0.1 + rng() * 0.05;

  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 1 : -1;
  const jabReach = me.def.jabReach;

  // Fresh decision: reset the held movement first.
  held.left = false;
  held.right = false;
  held.block = false;

  const incoming = incomingProjectile(match, me);
  if (incoming) {
    if (rng() < pilot.aggression * 0.6) {
      held.jump = true;
    } else {
      held.block = true;
    }
    return held;
  }

  // Foe winding up an attack nearby: sometimes block.
  if (foe.state === 'attack' && foe.move && foe.move.t < 0.12 && dist < 210 && rng() < 0.45) {
    held.block = true;
    return held;
  }

  if (dist > 300) {
    // Long range: close in, and throw a blast when the meter allows.
    if (toward > 0) held.right = true;
    else held.left = true;
    if (rng() < 0.12) {
      if (toward > 0) held.dashRight = true;
      else held.dashLeft = true;
    }
    if (me.meter >= MOVES.blast.cost && rng() < 0.4) held.blast = true;
    return held;
  }

  if (dist > 115) {
    // Mid range: keep closing; a kick now and then.
    if (toward > 0) held.right = true;
    else held.left = true;
    if (rng() < 0.09) held.kick = true;
    if (rng() < 0.05) held.jump = true;
    return held;
  }

  // In range: mix jabs and kicks, sometimes jump, sometimes back off.
  const roll = rng();
  if (dist < 70 && roll < 0.22) {
    if (toward > 0) held.left = true;
    else held.right = true;
    return held;
  }
  if (dist <= jabReach + 6) {
    if (roll < 0.5) held.jab = true;
    else if (roll < 0.8) held.kick = true;
    else if (roll < 0.88) held.jump = true;
    else if (me.meter >= MOVES.blast.cost && rng() < 0.3) held.blast = true;
  } else {
    // Between jab reach and 115: step in, do not swing at air.
    if (toward > 0) held.right = true;
    else held.left = true;
  }
  return held;
}
