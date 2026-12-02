// Every thing that moves: the ship, bullets, rocks, shards, drones, spinners,
// power-ups, particles and floating score text. Factories make them, step functions
// move them, and nothing here knows about waves or scoring — that is world.js.
import { DRONE, FIELD, PLAYER, POWERUP, ROCK, SHARD, SPINNER } from './config.js';

export const KIND_ROCK = 'rock';
export const KIND_DRONE = 'drone';
export const KIND_SPINNER = 'spinner';

export function makePlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 80,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invulnerable: 0,
    shield: 0,
    magnet: 0,
    rapid: 0,
    alive: true,
  };
}

export function makeBullet(x, y, angle) {
  return {
    x, y,
    vx: Math.cos(angle) * PLAYER.bulletSpeed,
    vy: Math.sin(angle) * PLAYER.bulletSpeed,
    life: 0.9,
    radius: 3,
  };
}

export function makeRock(rng, size, x, y, speedMul = 1) {
  const conf = ROCK[size];
  const angle = rng.range(0, Math.PI * 2);
  const speed = conf.speed * speedMul * rng.range(0.7, 1.3);
  const verts = [];
  const count = 9 + size * 2;
  for (let i = 0; i < count; i += 1) verts.push(rng.range(0.72, 1.08));
  return {
    kind: KIND_ROCK,
    size,
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: conf.radius,
    hp: conf.hp,
    rot: rng.range(0, Math.PI * 2),
    spin: rng.range(-1.2, 1.2),
    verts,
  };
}

export function makeDrone(rng, x, y) {
  return {
    kind: KIND_DRONE,
    x, y,
    vx: 0, vy: 0,
    radius: DRONE.radius,
    hp: DRONE.hp,
    rot: 0,
  };
}

export function makeSpinner(rng, x, y) {
  return {
    kind: KIND_SPINNER,
    x, y,
    vx: rng.range(-1, 1) * SPINNER.speed,
    vy: rng.range(-1, 1) * SPINNER.speed,
    radius: SPINNER.radius,
    hp: SPINNER.hp,
    pulse: rng.range(0, Math.PI * 2),
  };
}

export function makeShard(rng, x, y, burst = false) {
  const angle = rng.range(0, Math.PI * 2);
  const speed = burst ? rng.range(60, 190) : rng.range(10, 50);
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: SHARD.life,
    radius: SHARD.radius,
    rot: rng.range(0, Math.PI * 2),
    spin: rng.range(-3, 3),
  };
}

export function makePowerup(rng, x, y) {
  return {
    kind: rng.pick(POWERUP.kinds),
    x, y,
    vx: rng.range(-20, 20),
    vy: rng.range(-20, 20),
    life: POWERUP.life,
    radius: 13,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const angle = Math.random() * Math.PI * 2;
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color, life, maxLife: life, size,
  };
}

export function makeFloatText(x, y, text, color, size = 16) {
  return { x, y, text, color, size, life: 1.1 };
}

// Wrap a point around the field edges; rocks and shards drift forever.
export function wrap(body) {
  const m = 60;
  if (body.x < -m) body.x += FIELD.width + m * 2;
  else if (body.x > FIELD.width + m) body.x -= FIELD.width + m * 2;
  if (body.y < -m) body.y += FIELD.height + m * 2;
  else if (body.y > FIELD.height + m) body.y -= FIELD.height + m * 2;
}

export function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}
