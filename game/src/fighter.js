// EMBER & TIDE — the rules engine. Pure logic, no DOM, no canvas, so the
// same file runs in the browser and in Node for the screenshot staging.
//
// A match holds the two fighters, the round number and wins, the phase
// (intro, fight, roundEnd, matchEnd), the phase timer, the round timer,
// the projectiles, particles and damage floaters, and the seeded RNG.
// Stepping runs at a fixed 1/60 s.

import {
  FIELD, STEP, ROUND_SECONDS, WINS_TO_TAKE_MATCH, GRAVITY,
  MOVES, FIGHTERS, DASH, INTRO_SECONDS, ROUND_END_SECONDS,
} from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createFighter(defId, x) {
  const def = FIGHTERS[defId];
  return {
    defId, def,
    x, y: FIELD.groundY, vx: 0, vy: 0,
    facing: 1, grounded: true,
    state: 'idle', move: null,
    hp: 100, meter: 0,
    stun: 0, flash: 0, blocked: false,
    dashT: 0, dashCd: 0, blastCd: 0,
    walkPhase: 0, wins: 0,
  };
}

export function createMatch(rng) {
  const match = {
    rng,
    time: 0,
    round: 1,
    phase: 'intro',
    phaseT: 0,
    roundTimer: ROUND_SECONDS,
    fighters: [createFighter('cinder', 380), createFighter('rill', 900)],
    projectiles: [],
    particles: [],
    floaters: [],
    hitstop: 0,
    shake: 0,
    winner: null,
    roundWinner: null,
    ambientT: 0,
  };
  match.fighters[0].facing = 1;
  match.fighters[1].facing = -1;
  return match;
}

export function resetRound(match) {
  const [a, b] = match.fighters;
  for (const [f, x, face] of [[a, 380, 1], [b, 900, -1]]) {
    f.x = x; f.y = FIELD.groundY; f.vx = 0; f.vy = 0;
    f.facing = face; f.grounded = true;
    f.state = 'idle'; f.move = null;
    f.hp = 100; f.meter = 0;
    f.stun = 0; f.flash = 0; f.blocked = false;
    f.dashT = 0; f.dashCd = 0; f.blastCd = 0;
  }
  match.projectiles = [];
  match.floaters = [];
  match.roundTimer = ROUND_SECONDS;
  match.phase = 'intro';
  match.phaseT = 0;
  match.hitstop = 0;
  match.shake = 0;
  match.roundWinner = null;
}

export function resetMatch(match) {
  match.round = 1;
  match.winner = null;
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  resetRound(match);
}

// Begin a move. Blast pays its meter cost here; the orb itself spawns
// from the step once the startup has passed.
export function startAttack(match, fighter, kind) {
  const mv = MOVES[kind];
  if (kind === 'blast') {
    if (fighter.meter < mv.cost || fighter.blastCd > 0) return false;
    fighter.meter -= mv.cost;
    fighter.blastCd = mv.cooldown;
  }
  fighter.state = 'attack';
  fighter.move = { kind, t: 0, landed: false, spawned: false };
  return true;
}

function reachOf(fighter, kind) {
  return kind === 'jab' ? fighter.def.jabReach : fighter.def.kickReach;
}

function spawnSparks(match, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = match.rng() * Math.PI * 2;
    const s = speed * (0.4 + match.rng() * 0.8);
    match.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      life: 0.28 + match.rng() * 0.2, maxLife: 0.45,
      color, size: 2 + match.rng() * 3,
    });
  }
}

function spawnGhost(match, fighter) {
  match.particles.push({
    kind: 'ghost', x: fighter.x, y: fighter.y, vx: 0, vy: 0,
    life: 0.25, maxLife: 0.25, color: fighter.def.color,
    size: 0, facing: fighter.facing, defId: fighter.defId,
  });
}

function spawnDust(match, x, y) {
  for (let i = 0; i < 6; i++) {
    match.particles.push({
      kind: 'dust', x: x + (match.rng() - 0.5) * 40, y,
      vx: (match.rng() - 0.5) * 120, vy: -30 - match.rng() * 50,
      life: 0.35, maxLife: 0.35, color: '#8a7a66', size: 3 + match.rng() * 3,
    });
  }
}

function addFloater(match, x, y, text, color) {
  match.floaters.push({ x, y, text, life: 0.8, maxLife: 0.8, color });
}

function spawnProjectile(match, fighter) {
  const mv = MOVES.blast;
  match.projectiles.push({
    x: fighter.x + fighter.facing * 44,
    y: fighter.y - 78,
    vx: fighter.facing * fighter.def.blastSpeed,
    owner: fighter,
    damage: mv.damage, hitstun: mv.hitstun, knockback: mv.knockback,
    hitstop: mv.hitstop, meter: mv.meter,
    color: fighter.def.color, light: fighter.def.light,
    trail: [],
  });
  if (match.sfx) match.sfx.blast();
}

// Apply one hit from `atk` onto `def` using the move table entry `mv`.
// Handles blocking (chip, meter, blockstun, no knockback) and KOs.
function applyHit(match, atk, def, mv) {
  const dir = Math.sign(def.x - atk.x) || atk.facing;
  const hx = def.x;
  const hy = def.y - 70;
  const front = (atk.x - def.x) * def.facing > 0;
  if (def.state === 'block' && front) {
    def.hp = Math.max(0, def.hp - 1);
    def.meter = Math.min(100, def.meter + 3);
    atk.meter = Math.min(100, atk.meter + 2);
    def.stun = 0.12;
    def.state = 'hitstun';
    def.blocked = true;
    match.hitstop = 0.04;
    spawnSparks(match, hx + dir * -14, hy, '#cfe8ff', 6, 180);
    addFloater(match, hx, hy - 30, 'BLOCKED', '#cfe8ff');
    if (match.sfx) match.sfx.block();
  } else {
    def.hp = Math.max(0, def.hp - mv.damage);
    def.meter = Math.min(100, def.meter + mv.meter);
    atk.meter = Math.min(100, atk.meter + mv.meter);
    def.stun = mv.hitstun;
    def.state = 'hitstun';
    def.blocked = false;
    def.flash = 0.18;
    def.vx = dir * mv.knockback;
    match.hitstop = mv.hitstop;
    match.shake = Math.min(11, 3 + mv.knockback / 40);
    spawnSparks(match, hx, hy, atk.def.light, mv.kind === 'kick' ? 14 : 9);
    addFloater(match, hx, hy - 30, `-${mv.damage}`, '#ffffff');
    if (match.sfx) {
      if (mv.kind === 'jab') match.sfx.jab();
      else if (mv.kind === 'kick') match.sfx.kick();
      else match.sfx.blast();
    }
  }
  if (def.hp <= 0) {
    def.hp = 0;
    def.state = 'ko';
    def.vx = dir * 120;
    def.move = null;
    endRound(match, atk);
  }
}

// Record a round win and move the match into its round-end wind-down.
export function endRound(match, winner) {
  winner.wins += 1;
  match.roundWinner = winner;
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.hitstop = 0;
  if (match.sfx) {
    match.sfx.ko();
    match.sfx.bell();
  }
}

function stepProjectiles(match, dt) {
  const removals = new Set();
  const foes = match.fighters;
  for (let i = 0; i < match.projectiles.length; i++) {
    const p = match.projectiles[i];
    p.x += p.vx * dt;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.shift();
    if (p.x < 30 || p.x > 1250) {
      removals.add(i);
      continue;
    }
    if (match.phase !== 'fight') continue;
    const foe = foes[0] === p.owner ? foes[1] : foes[0];
    if (foe.state === 'ko') continue;
    if (Math.abs(p.x - foe.x) < 46 && Math.abs(p.y - (foe.y - 55)) < 75) {
      applyHit(match, p.owner, foe, MOVES.blast);
      removals.add(i);
    }
  }
  if (removals.size > 0) {
    match.projectiles = match.projectiles.filter((_, i) => !removals.has(i));
  }
}

function stepParticles(match, dt) {
  for (const p of match.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 500 * dt;
    if (p.kind === 'dust') p.vy += 200 * dt;
    if (p.kind === 'ember' || p.kind === 'mote') {
      p.vy -= 12 * dt;
      p.x += Math.sin(match.time * 2 + p.y * 0.05) * 12 * dt;
    }
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  for (const f of match.floaters) {
    f.life -= dt;
    f.y -= 42 * dt;
  }
  match.floaters = match.floaters.filter((f) => f.life > 0);
}

function spawnAmbient(match, dt) {
  match.ambientT += dt;
  if (match.ambientT < 0.14) return;
  match.ambientT = 0;
  const left = match.rng() < 0.5;
  match.particles.push({
    kind: left ? 'ember' : 'mote',
    x: left ? 90 + match.rng() * 520 : 670 + match.rng() * 520,
    y: FIELD.groundY - 10 - match.rng() * 40,
    vx: (match.rng() - 0.5) * 14,
    vy: -26 - match.rng() * 30,
    life: 2.4 + match.rng(), maxLife: 3,
    color: left ? '#ff9a3c' : '#5fe0d8',
    size: 1.5 + match.rng() * 2,
  });
}

function separate(match) {
  const [a, b] = match.fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const dist = Math.abs(a.x - b.x);
  if (dist >= FIELD.minSeparation) return;
  const push = (FIELD.minSeparation - dist) / 2;
  const dir = a.x <= b.x ? -1 : 1;
  a.x = clamp(a.x + dir * push, FIELD.minX, FIELD.maxX);
  b.x = clamp(b.x - dir * push, FIELD.minX, FIELD.maxX);
}

function landFighter(match, f) {
  if (f.y >= FIELD.groundY) {
    const wasAir = !f.grounded;
    f.y = FIELD.groundY;
    f.vy = 0;
    f.grounded = true;
    if (f.state === 'jump') f.state = 'idle';
    if (wasAir) spawnDust(match, f.x, FIELD.groundY);
  }
}

function stepFighter(match, f, foe, inp, dt) {
  if (f.flash > 0) f.flash -= dt;
  if (f.state === 'ko' || f.state === 'win') {
    f.x += f.vx * dt;
    f.vx *= Math.max(0, 1 - 6 * dt);
    f.x = clamp(f.x, FIELD.minX, FIELD.maxX);
    return;
  }

  if (f.state === 'hitstun') {
    f.stun -= dt;
    f.x += f.vx * dt;
    f.vx *= Math.max(0, 1 - 6 * dt);
    if (!f.grounded) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      landFighter(match, f);
    }
    if (f.stun <= 0) {
      f.state = 'idle';
      f.blocked = false;
      f.vx = 0;
    }
    f.x = clamp(f.x, FIELD.minX, FIELD.maxX);
    return;
  }

  if (f.state === 'attack' && f.move) {
    const mv = MOVES[f.move.kind];
    f.move.t += dt;
    if (f.move.kind === 'blast' && !f.move.spawned && f.move.t >= mv.startup) {
      spawnProjectile(match, f);
      f.move.spawned = true;
    }
    if (!f.move.landed && f.move.t >= mv.startup && f.move.t < mv.startup + mv.active) {
      const reach = reachOf(f, f.move.kind);
      const inFront = (foe.x - f.x) * f.facing > 0;
      const close = Math.abs(foe.x - f.x) <= reach && Math.abs(foe.y - f.y) < 110;
      if (inFront && close && foe.state !== 'ko') {
        applyHit(match, f, foe, mv);
        f.move.landed = true;
      }
    }
    if (f.move.t >= mv.startup + mv.active + mv.recovery) {
      f.state = 'idle';
      f.move = null;
    }
    return;
  }

  if (inp.block && f.grounded) {
    f.state = 'block';
    f.vx = 0;
    if (f.state !== 'block') f.state = 'block';
    f.x = clamp(f.x, FIELD.minX, FIELD.maxX);
    return;
  }

  if (inp.jump && f.grounded) {
    f.vy = -f.def.jumpSpeed;
    f.grounded = false;
    f.state = 'jump';
    if (match.sfx) match.sfx.jump();
  }

  if (f.dashCd > 0) f.dashCd -= dt;
  if (f.blastCd > 0) f.blastCd -= dt;

  if ((inp.dashLeft || inp.dashRight) && f.dashCd <= 0 && f.grounded && f.dashT <= 0) {
    f.dashT = DASH.duration;
    f.dashCd = DASH.cooldown;
    f.vx = (inp.dashLeft ? -1 : 1) * DASH.speed;
    f.state = 'dash';
    spawnGhost(match, f);
    if (match.sfx) match.sfx.dash();
  }

  if (f.dashT > 0) {
    f.dashT -= dt;
    f.x += f.vx * dt;
    if (match.rng() < 0.5) spawnGhost(match, f);
    if (f.dashT <= 0) {
      f.state = 'idle';
      f.vx = 0;
    }
  } else if (!f.grounded) {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    f.vx = dir * f.def.walkSpeed * 0.6;
    f.x += f.vx * dt;
  } else {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir !== 0) {
      f.vx = dir * f.def.walkSpeed;
      f.x += f.vx * dt;
      f.state = 'walk';
      f.walkPhase += dt * 11;
    } else {
      f.vx = 0;
      if (f.state !== 'jump') f.state = 'idle';
    }
  }

  if (f.grounded && f.dashT <= 0) {
    if (inp.blast) startAttack(match, f, 'blast');
    else if (inp.jab) startAttack(match, f, 'jab');
    else if (inp.kick) startAttack(match, f, 'kick');
  }

  if (!f.grounded) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    landFighter(match, f);
  }

  if (f.state !== 'attack' && f.state !== 'hitstun') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
  f.x = clamp(f.x, FIELD.minX, FIELD.maxX);
}

function idleFighter(match, f, dt) {
  if (f.flash > 0) f.flash -= dt;
  if (f.state === 'ko') {
    f.x += f.vx * dt;
    f.vx *= Math.max(0, 1 - 6 * dt);
    return;
  }
  if (f.state === 'hitstun') {
    f.stun -= dt;
    if (f.stun <= 0) {
      f.state = 'idle';
      f.blocked = false;
    }
  } else if (f.state !== 'win') {
    f.state = 'idle';
  }
  f.walkPhase += dt * 2;
}

// Step the whole match one fixed step. `inputs` is { p1, p2 } in the
// input shape from input.js / ai.js. `sfx` is attached to the match by
// the live loop (match.sfx) and left unset in headless staging.
export function stepMatch(match, inputs, dt = STEP) {
  match.time += dt;
  if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 26);

  if (match.hitstop > 0) {
    match.hitstop -= dt;
    return;
  }

  if (match.phase === 'intro') {
    match.phaseT += dt;
    spawnAmbient(match, dt);
    stepParticles(match, dt);
    if (match.phaseT >= INTRO_SECONDS) {
      match.phase = 'fight';
      match.phaseT = 0;
      if (match.sfx) match.sfx.bell();
    }
    return;
  }

  if (match.phase === 'fight') {
    match.phaseT += dt;
    match.roundTimer -= dt;
    const [a, b] = match.fighters;
    stepFighter(match, a, b, inputs.p1, dt);
    stepFighter(match, b, a, inputs.p2, dt);
    separate(match);
    stepProjectiles(match, dt);
    spawnAmbient(match, dt);
    stepParticles(match, dt);
    if (match.roundTimer <= 0 && match.phase === 'fight') {
      match.roundTimer = 0;
      let winner = a;
      if (b.hp > a.hp) winner = b;
      else if (b.hp === a.hp) {
        if (b.meter > a.meter) winner = b;
        else winner = a;
      }
      endRound(match, winner);
    }
    return;
  }

  // roundEnd / matchEnd: fighters idle, projectiles and particles keep moving.
  match.phaseT += dt;
  const [a, b] = match.fighters;
  idleFighter(match, a, dt);
  idleFighter(match, b, dt);
  stepProjectiles(match, dt);
  spawnAmbient(match, dt);
  stepParticles(match, dt);
  if (match.phase === 'roundEnd' && match.phaseT >= ROUND_END_SECONDS) {
    const winner = match.roundWinner;
    if (winner && winner.wins >= WINS_TO_TAKE_MATCH) {
      match.winner = winner;
      match.phase = 'matchEnd';
      match.phaseT = 0;
      const loser = winner === a ? b : a;
      loser.state = 'ko';
      winner.state = 'win';
    } else {
      match.round += 1;
      resetRound(match);
    }
  }
}

// The title screen's slow idle: fighters breathe at the edges while the
// stage's embers drift. No fighting happens here.
export function stepTitleIdle(match, dt) {
  match.time += dt;
  spawnAmbient(match, dt);
  stepParticles(match, dt);
  for (const f of match.fighters) {
    f.walkPhase += dt * 2;
    if (f.flash > 0) f.flash -= dt;
  }
}

export { STEP };
