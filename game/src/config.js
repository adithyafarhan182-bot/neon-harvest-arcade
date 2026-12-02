// Tuning for NEON HARVEST: every number the game balances on lives here, so a
// rebalance touches one file and nothing else.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const BEST_KEY = 'neon-harvest-best';

// The ship.
export const PLAYER = {
  radius: 14,
  accel: 1500,
  maxSpeed: 340,
  drag: 0.9,
  fireInterval: 0.16,
  bulletSpeed: 760,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnerableTime: 2.0,
  lives: 3,
};

// Rocks: size 2 big, 1 medium, 0 small. A big rock splits into mediums, a medium
// into smalls, a small into shards.
export const ROCK = {
  2: { radius: 44, hp: 3, score: 150, speed: 55, split: 2, shards: 2 },
  1: { radius: 27, hp: 2, score: 100, speed: 85, split: 0, shards: 2 },
  0: { radius: 15, hp: 1, score: 50, speed: 120, split: 0, shards: 2 },
};

// Shards: the harvest. Collect before they fade, keep the chain alive.
export const SHARD = {
  radius: 7,
  collectRadius: 30,
  magnetRadius: 110,
  life: 6.0,
  blinkAt: 2.0,
  baseScore: 25,
  chainWindow: 3.5,
  chainMax: 12,
  dangerRadius: 110,
  greedWindow: 3.0,
  greedCount: 5,
  greedBonus: 250,
};

// Chaser drones (wave 3+) and spinner mines (wave 5+).
export const DRONE = { radius: 13, hp: 2, score: 200, speed: 150, shards: 2 };
export const SPINNER = { radius: 17, hp: 1, score: 150, speed: 26, shards: 3 };

// Power-ups: rare rock drops. Shield eats one hit, magnet pulls shards, rapid fires faster.
export const POWERUP = {
  dropChance: 0.07,
  life: 9.0,
  shieldTime: 20.0,
  magnetTime: 12.0,
  rapidTime: 10.0,
  kinds: ['shield', 'magnet', 'rapid'],
};

// Wave shape: rocks grow with the wave, drones join at 3, spinners at 5.
export function wavePlan(wave) {
  return {
    rocks: Math.min(4 + 2 * wave, 22),
    drones: Math.min(Math.max(0, wave - 2), 6),
    spinners: Math.min(Math.max(0, wave - 4), 4),
    rockSpeed: 1 + (wave - 1) * 0.06,
    clearBonus: 500 * wave,
  };
}
