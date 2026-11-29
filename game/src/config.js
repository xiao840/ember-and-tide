// EMBER & TIDE — all tuning in one place.
// Cinder (ember, orange) is slow and heavy; Rill (tide, teal) is fast
// with longer legs. Both fighters share the move table; the per-fighter
// numbers below are what makes the matchup different.

export const FIELD = {
  width: 1280,
  height: 720,
  groundY: 612,
  minX: 66,
  maxX: 1214,
  minSeparation: 58,
};

export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const WINS_TO_TAKE_MATCH = 2;
export const GRAVITY = 2600;

export const MOVES = {
  jab: {
    kind: 'jab', startup: 0.10, active: 0.07, recovery: 0.22,
    damage: 5, hitstun: 0.28, knockback: 120, meter: 6, hitstop: 0.07,
  },
  kick: {
    kind: 'kick', startup: 0.17, active: 0.08, recovery: 0.32,
    damage: 9, hitstun: 0.42, knockback: 260, meter: 9, hitstop: 0.11,
  },
  blast: {
    kind: 'blast', startup: 0.28, active: 0.08, recovery: 0.44,
    damage: 7, hitstun: 0.35, knockback: 150, meter: 4, hitstop: 0.07,
    cost: 25, cooldown: 0.55,
  },
};

export const FIGHTERS = {
  cinder: {
    id: 'cinder',
    name: 'CINDER',
    epithet: 'The Ember Brawler',
    blurb: 'Slow, heavy, and hard to push around. Every hit lands like a forge hammer.',
    color: '#e86a1e',
    dark: '#8a3d10',
    light: '#ffb347',
    skin: '#e8b98a',
    walkSpeed: 250,
    jumpSpeed: 940,
    jabReach: 112,
    kickReach: 155,
    blastSpeed: 540,
  },
  rill: {
    id: 'rill',
    name: 'RILL',
    epithet: 'The Tide Dancer',
    blurb: 'Fast feet and long legs. Dances around the slow and stings from range.',
    color: '#1fa8a0',
    dark: '#0d5f5a',
    light: '#7fe3d8',
    skin: '#f2c9a0',
    walkSpeed: 300,
    jumpSpeed: 980,
    jabReach: 122,
    kickReach: 165,
    blastSpeed: 640,
  },
};

export const DASH = { speed: 760, duration: 0.16, cooldown: 0.55 };
export const DOUBLE_TAP_WINDOW = 0.28;

export const COLORS = {
  skyTop: '#241536',
  skyMid: '#4a2140',
  skyLow: '#8a3a2a',
  sun: '#ff9a3c',
  sunGlow: 'rgba(255, 140, 50, 0.35)',
  ridgeFar: '#2c1a33',
  ridgeNear: '#1c1024',
  platformTop: '#6b4a2f',
  platformBody: '#3d2a1a',
  lava: '#ff7a1e',
  tide: '#2ec8c0',
  gold: '#f2c14e',
  ink: '#120a1c',
  panel: 'rgba(18, 10, 28, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const INTRO_SECONDS = 1.1;
export const ROUND_END_SECONDS = 2.2;
