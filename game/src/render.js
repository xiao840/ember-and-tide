// EMBER & TIDE — all canvas drawing: the dusk forge-island stage, the
// two shape-drawn fighters in every pose, projectiles, particles, the
// HUD, banners, title screen and match-end screen. One entry point,
// render(), draws a match in a given screen state.

import { FIELD, COLORS, FONT, FIGHTERS } from './config.js';

export const UI = {
  fightButton: { x: 490, y: 516, w: 300, h: 62 },
  rematchButton: { x: 490, y: 310, w: 300, h: 62 },
  p2Toggle: { x: 390, y: 598, w: 500, h: 26 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function pointInRect(px, py, rect) {
  return inRect(px, py, rect);
}

// ---- stage ----

function drawStage(ctx, match) {
  const t = match.time;
  const W = FIELD.width;
  const H = FIELD.height;
  const groundY = FIELD.groundY;

  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundY + 4);

  // Low sun with glow.
  const glow = ctx.createRadialGradient(640, 440, 10, 640, 440, 190);
  glow.addColorStop(0, COLORS.sunGlow);
  glow.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(420, 230, 440, 420);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(640, 440, 46, 0, Math.PI * 2);
  ctx.fill();

  // Jagged ridge silhouettes.
  ctx.fillStyle = COLORS.ridgeFar;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  const far = [0, 520, 90, 430, 170, 490, 260, 410, 360, 500, 470, 440, 580, 510, 700, 420, 800, 495, 900, 430, 1010, 505, 1120, 445, 1200, 500, 1280, 460, 1280, 620, 0, 620];
  for (let i = 0; i < far.length; i += 2) ctx.lineTo(far[i], far[i + 1]);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.ridgeNear;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  const near = [0, 560, 120, 500, 240, 555, 380, 505, 520, 560, 660, 515, 820, 565, 960, 510, 1100, 560, 1280, 520, 1280, 620, 0, 620];
  for (let i = 0; i < near.length; i += 2) ctx.lineTo(near[i], near[i + 1]);
  ctx.closePath();
  ctx.fill();

  // Three chimney glow windows on the far ridge.
  ctx.fillStyle = '#ffb347';
  for (const cx of [300, 640, 980]) {
    ctx.fillRect(cx - 7, 528, 14, 18);
  }

  // Platform: wooden top, dark body, lava strip left, tide strip right.
  ctx.fillStyle = COLORS.platformBody;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = COLORS.platformTop;
  ctx.fillRect(0, groundY, W, 12);
  ctx.fillStyle = '#7d5a38';
  ctx.fillRect(0, groundY + 12, W, 3);

  const lava = ctx.createLinearGradient(66, 0, 420, 0);
  lava.addColorStop(0, 'rgba(255, 122, 30, 0.85)');
  lava.addColorStop(1, 'rgba(255, 122, 30, 0)');
  ctx.fillStyle = lava;
  ctx.fillRect(66, groundY + 2, 354, 8);
  const tide = ctx.createLinearGradient(1214, 0, 860, 0);
  tide.addColorStop(0, 'rgba(46, 200, 192, 0.85)');
  tide.addColorStop(1, 'rgba(46, 200, 192, 0)');
  ctx.fillStyle = tide;
  ctx.fillRect(860, groundY + 2, 354, 8);

  // Torches at both ends, flames swaying with time.
  for (const tx of [92, 1188]) {
    ctx.strokeStyle = '#4a2f1c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(tx, groundY);
    ctx.lineTo(tx, groundY - 64);
    ctx.stroke();
    const sway = Math.sin(t * 3 + tx) * 5;
    ctx.fillStyle = '#ff8a1e';
    ctx.beginPath();
    ctx.moveTo(tx + sway - 9, groundY - 62);
    ctx.quadraticCurveTo(tx + sway - 12, groundY - 88, tx + sway, groundY - 100);
    ctx.quadraticCurveTo(tx + sway + 12, groundY - 88, tx + sway + 9, groundY - 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(tx + sway, groundY - 74, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- fighters ----

function drawFighter(ctx, f, time) {
  const def = f.def;
  const flashOn = f.flash > 0;
  const body = flashOn ? '#ffffff' : def.color;
  const dark = flashOn ? '#ffffff' : def.dark;
  const light = flashOn ? '#ffffff' : def.light;
  const skin = flashOn ? '#ffffff' : def.skin;
  const cloth = flashOn ? '#ffffff' : (f.defId === 'cinder' ? '#6b4423' : '#0f7d76');

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    // Lying on the ground, head toward the foe.
    ctx.scale(f.facing, 1);
    ctx.rotate(Math.PI / 2 * 0.94);
    ctx.translate(0, -6);
    drawBody(ctx, f, def, body, dark, light, skin, cloth, time, 'ko');
    ctx.restore();
    return;
  }

  // Shadow ellipse on the ground.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(f.facing, 1);
  drawBody(ctx, f, def, body, dark, light, skin, cloth, time, f.state);
  ctx.restore();
}

// Draws a fighter facing +x, feet at (0, 0), about 118 px tall.
function drawBody(ctx, f, def, body, dark, light, skin, cloth, time, state) {
  const bob = state === 'idle' ? Math.sin(time * 2.2 + f.walkPhase) * 2 : 0;
  const lean = state === 'hitstun' ? -0.22 : state === 'walk' ? 0.08 : 0;
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(lean);

  const legSwing = state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
  const legLift = state === 'jump' ? -16 : 0;

  // Legs.
  ctx.fillStyle = dark;
  if (state === 'kick') {
    // Front leg extended.
    ctx.save();
    ctx.translate(4, -52);
    ctx.rotate(-1.35);
    rr(ctx, -6, 0, 12, 46, 5);
    ctx.fill();
    ctx.restore();
    rr(ctx, -16, -52 + legLift, 11, 52, 5);
    ctx.fill();
  } else {
    rr(ctx, -16 + legSwing * 0.4, -52 + legLift, 11, 52, 5);
    ctx.fill();
    rr(ctx, 5 - legSwing * 0.4, -52 + legLift, 11, 52, 5);
    ctx.fill();
  }

  // Torso.
  ctx.fillStyle = cloth;
  if (f.defId === 'cinder') {
    rr(ctx, -17, -96, 36, 48, 9); // broad brown tunic
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-17, -62, 36, 7); // belt
    ctx.fillStyle = light;
    ctx.fillRect(-2, -62, 8, 7); // belt buckle
  } else {
    rr(ctx, -15, -96, 31, 48, 10); // teal dress
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); // sash
    ctx.moveTo(-15, -66);
    ctx.lineTo(16, -74);
    ctx.lineTo(16, -66);
    ctx.lineTo(-15, -58);
    ctx.closePath();
    ctx.fill();
  }

  // Arms.
  ctx.fillStyle = skin;
  if (state === 'jab') {
    rr(ctx, 8, -90, 38, 10, 5); // front arm extended
    ctx.fill();
    rr(ctx, -14, -88, 10, 30, 5);
    ctx.fill();
  } else if (state === 'blast') {
    rr(ctx, 8, -92, 34, 9, 4);
    ctx.fill();
    rr(ctx, 8, -80, 34, 9, 4);
    ctx.fill();
    // Gathering glow at the hands.
    const g = ctx.createRadialGradient(46, -86, 2, 46, -86, 22);
    g.addColorStop(0, light);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(46, -86, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (state === 'hitstun') {
    ctx.save();
    ctx.translate(-6, -92);
    ctx.rotate(-0.7);
    rr(ctx, 0, 0, 9, 30, 4);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(10, -92);
    ctx.rotate(0.5);
    rr(ctx, 0, 0, 9, 30, 4);
    ctx.fill();
    ctx.restore();
  } else if (state === 'win') {
    ctx.save();
    ctx.translate(10, -94);
    ctx.rotate(-2.6);
    rr(ctx, -5, 0, 10, 36, 5);
    ctx.fill();
    ctx.restore();
    rr(ctx, -16, -88, 10, 30, 5);
    ctx.fill();
  } else {
    // Idle / walk / jump / dash: arms at the sides, swinging when walking.
    const swing = state === 'walk' ? Math.sin(f.walkPhase) * 6 : 0;
    const up = state === 'jump' ? -14 : 0;
    rr(ctx, -18, -92 + up, 10, 32, 5);
    ctx.fill();
    rr(ctx, 10, -92 + up - swing * 0.3, 10, 32, 5);
    ctx.fill();
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(2, -108, 13, 0, Math.PI * 2);
  ctx.fill();

  if (f.defId === 'cinder') {
    // Horned helm.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(2, -110, 13.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(-10, -114);
    ctx.quadraticCurveTo(-22, -124, -20, -134);
    ctx.quadraticCurveTo(-12, -126, -8, -118);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -114);
    ctx.quadraticCurveTo(26, -124, 24, -134);
    ctx.quadraticCurveTo(16, -126, 12, -118);
    ctx.closePath();
    ctx.fill();
    // Small beard.
    ctx.fillStyle = '#3d2a1a';
    ctx.beginPath();
    ctx.moveTo(-6, -98);
    ctx.lineTo(10, -98);
    ctx.lineTo(2, -88);
    ctx.closePath();
    ctx.fill();
  } else {
    // Flowing hair and headband.
    ctx.fillStyle = '#123a3f';
    ctx.beginPath();
    ctx.moveTo(-11, -108);
    ctx.quadraticCurveTo(-16, -128, 2, -126);
    ctx.quadraticCurveTo(16, -124, 13, -106);
    ctx.quadraticCurveTo(6, -116, -2, -116);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-14, -104);
    ctx.quadraticCurveTo(-26, -78, -18, -60);
    ctx.quadraticCurveTo(-12, -80, -10, -96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.fillRect(-11, -118, 26, 4);
  }

  // Block shield arc.
  if (state === 'block' || f.blocked) {
    ctx.strokeStyle = 'rgba(207, 232, 255, 0.85)';
    ctx.fillStyle = 'rgba(160, 200, 255, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(26, -70, 34, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// ---- projectiles, particles, floaters ----

function drawProjectiles(ctx, match) {
  for (const p of match.projectiles) {
    // Dotted trail.
    ctx.fillStyle = p.light;
    for (let i = 0; i < p.trail.length; i += 2) {
      const tp = p.trail[i];
      ctx.globalAlpha = 0.12 + (i / p.trail.length) * 0.3;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, p.light);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'ghost') {
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 55, 16, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of match.floaters) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ----

function drawBar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(8, 4, 14, 0.85)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * frac), (h - 4) / 2, (h - 4) / 4);
    ctx.fill();
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  ctx.textAlign = 'left';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CINDER', 42, 22);
  ctx.textAlign = 'right';
  ctx.fillText('RILL', 1238, 22);

  drawBar(ctx, 40, 28, 520, 24, a.hp / 100, FIGHTERS.cinder.color);
  drawBar(ctx, 720, 28, 520, 24, b.hp / 100, FIGHTERS.rill.color);

  // Round-win pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.wins ? COLORS.gold : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 22, 64, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? COLORS.gold : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1228 - i * 22, 64, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blast meters.
  drawBar(ctx, 40, 76, 520, 9, a.meter / 100, '#f2c14e');
  drawBar(ctx, 720, 76, 520, 9, b.meter / 100, '#f2c14e');
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('BLAST METER — 25 to fire', 42, 102);
  ctx.textAlign = 'right';
  ctx.fillText('BLAST METER — 25 to fire', 1238, 102);

  // Timer medallion.
  ctx.fillStyle = '#160d20';
  ctx.beginPath();
  ctx.arc(640, 42, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(Math.max(0, match.roundTimer))), 640, 53);

  // Controls hint at the bottom.
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillText(
    'P1: A/D move · W jump · S block · F jab · G kick · H blast      P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / blast',
    640, 700,
  );
}

function drawBanner(ctx, big, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 5, 18, 0.55)';
  ctx.fillRect(0, 250, FIELD.width, 110);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `900 72px ${FONT}`;
  ctx.fillText(big, 640, 312);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(sub, 640, 346);
  }
}

// ---- screens ----

function drawTitle(ctx, match, cpuP2) {
  const [a, b] = match.fighters;
  // Fighters stand at the far edges, outside the cards.
  const savedA = { x: a.x, y: a.y, facing: a.facing, state: a.state };
  const savedB = { x: b.x, y: b.y, facing: b.facing, state: b.state };
  a.x = 108; a.y = FIELD.groundY; a.facing = 1; a.state = 'idle';
  b.x = 1172; b.y = FIELD.groundY; b.facing = -1; b.state = 'idle';
  drawFighter(ctx, a, match.time);
  drawFighter(ctx, b, match.time);
  a.x = savedA.x; a.y = savedA.y; a.facing = savedA.facing; a.state = savedA.state;
  b.x = savedB.x; b.y = savedB.y; b.facing = savedB.facing; b.state = savedB.state;

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText('EMBER & TIDE', 640, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('A two-player fighting game — one screen, one winner', 640, 162);

  const cards = [
    { def: FIGHTERS.cinder, x: 296, keys: 'A/D move · W jump · S block · F jab · G kick · H blast', moves: 'Jab 5 · Kick 9 · Blast 7 (25 meter)' },
    { def: FIGHTERS.rill, x: 684, keys: '←/→ move · ↑ jump · ↓ block · , jab · . kick · / blast', moves: 'Jab 5 · Kick 9 · Blast 7 (25 meter)' },
  ];
  for (const card of cards) {
    ctx.fillStyle = COLORS.panel;
    rr(ctx, card.x, 196, 300, 288, 14);
    ctx.fill();
    ctx.strokeStyle = card.def.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = card.def.color;
    ctx.font = `900 34px ${FONT}`;
    ctx.fillText(card.def.name, 640 + (card.x + 150 - 640), 240);
    ctx.fillStyle = COLORS.gold;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(card.def.epithet, card.x + 150, 268);
    ctx.fillStyle = '#e8e0f0';
    ctx.font = `500 15px ${FONT}`;
    wrapText(ctx, card.def.blurb, card.x + 150, 296, 264, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 14px ${FONT}`;
    wrapText(ctx, card.keys, card.x + 150, 380, 264, 19);
    ctx.fillStyle = card.def.light;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(card.moves, card.x + 150, 452);
  }

  // FIGHT button.
  const fb = UI.fightButton;
  ctx.fillStyle = '#e86a1e';
  rr(ctx, fb.x, fb.y, fb.w, fb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText('FIGHT', 640, fb.y + 42);

  // P2 toggle + mute hint.
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(
    cpuP2
      ? 'P2 is CPU-controlled — click here to make P2 a second player'
      : 'P2 is a second player — click here to switch P2 to CPU',
    640, 614,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText('Press Enter or click FIGHT — M mutes sound', 640, 642);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawMatchEnd(ctx, match) {
  const winner = match.winner;
  ctx.fillStyle = 'rgba(10, 6, 16, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  const name = winner ? winner.def.name : 'DRAW';
  const color = winner ? winner.def.color : '#ffffff';
  ctx.fillStyle = color;
  ctx.font = `900 84px ${FONT}`;
  ctx.fillText(`${name} WINS`, 640, 190);
  const [a, b] = match.fighters;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(`Final score  ${a.wins} – ${b.wins}`, 640, 245);
  ctx.font = `500 20px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Best of 3 rounds · first to 2 round wins', 640, 282);
  const rb = UI.rematchButton;
  ctx.fillStyle = '#e86a1e';
  rr(ctx, rb.x, rb.y, rb.w, rb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText('REMATCH', 640, rb.y + 40);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText('Press Enter or click REMATCH', 640, rb.y + 92);
}

// Vignette to pull the eye to the middle of the stage.
function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

// The single render entry point. `view` is
// { screen: 'title' | 'fight' | 'end', paused, cpuP2 }.
export function render(ctx, match, view) {
  ctx.save();
  // Deterministic screen shake from the match clock.
  if (match.shake > 0.1) {
    const sx = Math.sin(match.time * 97) * match.shake;
    const sy = Math.cos(match.time * 83) * match.shake * 0.7;
    ctx.translate(sx, sy);
  }
  drawStage(ctx, match);

  const [a, b] = match.fighters;
  // Farther fighter first so the nearer one overlaps.
  const order = a.x < b.x ? [b, a] : [a, b];
  // On the title screen the fighters are drawn by drawTitle at the edges.
  if (view.screen !== 'title') {
    for (const f of order) drawFighter(ctx, f, match.time);
  }
  drawProjectiles(ctx, match);
  drawParticles(ctx, match);

  if (view.screen === 'title') {
    drawTitle(ctx, match, view.cpuP2);
  } else {
    drawHud(ctx, match);
    if (match.phase === 'intro') {
      drawBanner(ctx, `ROUND ${match.round}`, 'First to 2 round wins takes the match');
    } else if (match.phase === 'fight' && match.phaseT < 0.6) {
      drawBanner(ctx, 'FIGHT!', null);
    } else if (match.phase === 'roundEnd') {
      drawBanner(ctx, match.roundTimer <= 0 ? 'TIME UP' : 'K.O.!', null);
    }
    if (view.screen === 'end') drawMatchEnd(ctx, match);
    if (view.paused) {
      ctx.fillStyle = 'rgba(10, 6, 16, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 56px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 350);
      ctx.font = `500 20px ${FONT}`;
      ctx.fillText('Press P to resume', 640, 390);
    }
  }

  drawVignette(ctx);
  ctx.restore();
}
