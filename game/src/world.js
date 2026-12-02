// The world: one state, one fixed step, and every rule. It knows nothing about
// the canvas or the keyboard — the caller hands it a control frame
// { moveX, moveY, aimX, aimY, firing, dash } and reads back event flags.
// The loop is: shoot rocks apart, harvest the shards before they fade, keep the
// chain alive. A hit or a faded shard breaks the chain; a shard grabbed beside a
// hazard pays double; five shards in three seconds pays a GREED RUSH bonus.
import { DRONE, FIELD, PLAYER, POWERUP, ROCK, SHARD, SPINNER, STEP, wavePlan } from './config.js';
import {
  KIND_DRONE, KIND_ROCK, KIND_SPINNER, dist2, makeBullet, makeDrone, makeFloatText,
  makeParticle, makePlayer, makePowerup, makeRock, makeShard, makeSpinner, wrap,
} from './entities.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_GREED = 8;

export function createWorld(rng) {
  const state = freshState(rng);
  return { state, reset, step };

  function freshState(rng) {
    return {
      rng,
      time: 0,
      player: makePlayer(),
      bullets: [],
      rocks: [],
      drones: [],
      spinners: [],
      shards: [],
      powerups: [],
      particles: [],
      texts: [],
      score: 0,
      lives: PLAYER.lives,
      wave: 1,
      chain: 0,
      chainTimer: 0,
      bestChain: 0,
      shardsCollected: 0,
      rocksBroken: 0,
      greedStamps: [],
      lastGreedAt: -99,
      spawnQueue: { rocks: 0, drones: 0, spinners: 0 },
      spawnTimer: 0,
      waveState: 'playing',
      waveTimer: 0,
      shake: 0,
      flash: 0,
      over: false,
    };
  }

  function reset() {
    const next = freshState(state.rng);
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, next);
    startWave();
  }

  function startWave() {
    const plan = wavePlan(state.wave);
    state.spawnQueue = { rocks: plan.rocks, drones: plan.drones, spinners: plan.spinners };
    state.spawnTimer = 0.4;
    state.waveState = 'playing';
  }

  function edgePoint() {
    const side = Math.floor(state.rng.next() * 4);
    const m = 50;
    if (side === 0) return { x: state.rng.range(0, FIELD.width), y: -m };
    if (side === 1) return { x: FIELD.width + m, y: state.rng.range(0, FIELD.height) };
    if (side === 2) return { x: state.rng.range(0, FIELD.width), y: FIELD.height + m };
    return { x: -m, y: state.rng.range(0, FIELD.height) };
  }

  function farFromPlayer(p, minDist) {
    const dx = p.x - state.player.x;
    const dy = p.y - state.player.y;
    return dx * dx + dy * dy > minDist * minDist;
  }

  function spawnOne() {
    const q = state.spawnQueue;
    let p = edgePoint();
    for (let tries = 0; tries < 6 && !farFromPlayer(p, 220); tries += 1) p = edgePoint();
    if (q.rocks > 0) {
      q.rocks -= 1;
      const size = state.rng.next() < 0.45 ? 2 : state.rng.next() < 0.6 ? 1 : 0;
      state.rocks.push(makeRock(state.rng, size, p.x, p.y, wavePlan(state.wave).rockSpeed));
    } else if (q.drones > 0) {
      q.drones -= 1;
      state.drones.push(makeDrone(state.rng, p.x, p.y));
    } else if (q.spinners > 0) {
      q.spinners -= 1;
      state.spinners.push(makeSpinner(state.rng, p.x, p.y));
    }
  }

  function addScore(n, x, y, color = '#7df9ff', size = 16) {
    state.score += n;
    if (x !== undefined) state.texts.push(makeFloatText(x, y, `+${n}`, color, size));
  }

  function burst(x, y, color, count, speed = 260) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push(makeParticle(x, y, color, state.rng.range(speed * 0.3, speed), state.rng.range(0.3, 0.7), state.rng.range(2, 4)));
    }
  }

  function dropShards(x, y, count) {
    for (let i = 0; i < count; i += 1) state.shards.push(makeShard(state.rng, x, y, true));
  }

  function breakChain() {
    state.chain = 0;
    state.chainTimer = 0;
  }

  function destroyRock(rock, index) {
    state.rocks.splice(index, 1);
    const conf = ROCK[rock.size];
    state.rocksBroken += 1;
    addScore(conf.score, rock.x, rock.y, '#ffb347');
    burst(rock.x, rock.y, '#ff9d5c', 10 + rock.size * 4);
    dropShards(rock.x, rock.y, conf.shards);
    if (rock.size === 2) {
      for (let i = 0; i < conf.split; i += 1) {
        state.rocks.push(makeRock(state.rng, 1, rock.x, rock.y, wavePlan(state.wave).rockSpeed));
      }
    } else if (rock.size === 1) {
      for (let i = 0; i < 2; i += 1) {
        state.rocks.push(makeRock(state.rng, 0, rock.x, rock.y, wavePlan(state.wave).rockSpeed));
      }
    }
    if (state.rng.next() < POWERUP.dropChance) state.powerups.push(makePowerup(state.rng, rock.x, rock.y));
  }

  function destroyDrone(drone, index) {
    state.drones.splice(index, 1);
    addScore(DRONE.score, drone.x, drone.y, '#ff5c7a');
    burst(drone.x, drone.y, '#ff5c7a', 14);
    dropShards(drone.x, drone.y, DRONE.shards);
  }

  function destroySpinner(spinner, index) {
    state.spinners.splice(index, 1);
    addScore(SPINNER.score, spinner.x, spinner.y, '#c77dff');
    burst(spinner.x, spinner.y, '#c77dff', 14);
    dropShards(spinner.x, spinner.y, SPINNER.shards);
  }

  function hitPlayer(hazard) {
    const player = state.player;
    if (player.invulnerable > 0 || player.dashTimer > 0 || !player.alive) return 0;
    if (player.shield > 0) {
      player.shield = 0;
      player.invulnerable = 1.2;
      burst(player.x, player.y, '#7df9ff', 18, 320);
      state.texts.push(makeFloatText(player.x, player.y - 30, 'SHIELD DOWN', '#7df9ff', 18));
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.shake = 0.4;
    state.flash = 0.5;
    burst(player.x, player.y, '#ff5c7a', 26, 380);
    burst(player.x, player.y, '#ffffff', 10, 200);
    breakChain();
    if (state.lives <= 0) {
      player.alive = false;
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.invulnerable = PLAYER.invulnerableTime;
    return EVENT_HIT;
  }

  function collectShard(shard, index) {
    state.shards.splice(index, 1);
    state.shardsCollected += 1;
    // A shard grabbed beside a hazard pays double: risk is the point.
    let danger = false;
    for (const rock of state.rocks) if (dist2(shard, rock) < SHARD.dangerRadius * SHARD.dangerRadius) { danger = true; break; }
    if (!danger) for (const d of state.drones) if (dist2(shard, d) < SHARD.dangerRadius * SHARD.dangerRadius) { danger = true; break; }
    if (!danger) for (const s of state.spinners) if (dist2(shard, s) < SHARD.dangerRadius * SHARD.dangerRadius) { danger = true; break; }
    state.chain = Math.min(state.chain + 1, SHARD.chainMax);
    state.chainTimer = SHARD.chainWindow;
    if (state.chain > state.bestChain) state.bestChain = state.chain;
    const value = SHARD.baseScore * state.chain * (danger ? 2 : 1);
    addScore(value, shard.x, shard.y, danger ? '#ffd166' : '#7df9ff', danger ? 20 : 15);
    if (danger) state.texts.push(makeFloatText(shard.x, shard.y - 22, 'DANGER x2', '#ffd166', 14));
    burst(shard.x, shard.y, '#7df9ff', 6, 160);
    // Five shards inside three seconds: GREED RUSH.
    state.greedStamps.push(state.time);
    state.greedStamps = state.greedStamps.filter((t) => state.time - t <= SHARD.greedWindow);
    if (state.greedStamps.length >= SHARD.greedCount && state.time - state.lastGreedAt > SHARD.greedWindow) {
      state.lastGreedAt = state.time;
      state.score += SHARD.greedBonus;
      state.texts.push(makeFloatText(shard.x, shard.y - 44, `GREED RUSH +${SHARD.greedBonus}`, '#ffea00', 20));
      return EVENT_GREED;
    }
    return 0;
  }

  function step(dt, ctrl) {
    const s = state;
    let events = 0;
    if (s.over) {
      updateFx(dt);
      return 0;
    }
    s.time += dt;
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt);
    if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);

    // --- spawning -------------------------------------------------------------
    const q = s.spawnQueue;
    if ((q.rocks > 0 || q.drones > 0 || q.spinners > 0) && s.waveState === 'playing') {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        spawnOne();
        s.spawnTimer = 0.45;
      }
    }

    // --- player ---------------------------------------------------------------
    const p = s.player;
    if (p.alive) {
      p.invulnerable = Math.max(0, p.invulnerable - dt);
      p.shield = Math.max(0, p.shield - dt);
      p.magnet = Math.max(0, p.magnet - dt);
      p.rapid = Math.max(0, p.rapid - dt);
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.angle = Math.atan2(ctrl.aimY - p.y, ctrl.aimX - p.x);
      if (ctrl.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
        const mx = ctrl.moveX !== 0 || ctrl.moveY !== 0 ? ctrl.moveX : Math.cos(p.angle);
        const my = ctrl.moveX !== 0 || ctrl.moveY !== 0 ? ctrl.moveY : Math.sin(p.angle);
        p.dashX = mx;
        p.dashY = my;
        p.dashTimer = PLAYER.dashTime;
        p.dashCooldown = PLAYER.dashCooldown;
        burst(p.x, p.y, '#7df9ff', 8, 200);
      }
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.dashX * PLAYER.dashSpeed;
        p.vy = p.dashY * PLAYER.dashSpeed;
      } else {
        p.vx += ctrl.moveX * PLAYER.accel * dt;
        p.vy += ctrl.moveY * PLAYER.accel * dt;
        p.vx *= Math.pow(PLAYER.drag, dt * 60);
        p.vy *= Math.pow(PLAYER.drag, dt * 60);
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > PLAYER.maxSpeed) {
          p.vx = (p.vx / speed) * PLAYER.maxSpeed;
          p.vy = (p.vy / speed) * PLAYER.maxSpeed;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(p.radius, Math.min(FIELD.width - p.radius, p.x));
      p.y = Math.max(p.radius, Math.min(FIELD.height - p.radius, p.y));
      p.fireTimer -= dt;
      const interval = p.rapid > 0 ? PLAYER.fireInterval * 0.55 : PLAYER.fireInterval;
      if (ctrl.firing && p.fireTimer <= 0) {
        p.fireTimer = interval;
        s.bullets.push(makeBullet(p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, p.angle));
      }
    }

    // --- bullets ---------------------------------------------------------------
    // Bullets wrap around the field like the rocks do: a shot fired at a rock
    // slipping over the edge still finds it, and the 0.9 s life caps the range.
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        s.bullets.splice(i, 1);
        continue;
      }
      wrap(b);
    }

    // --- rocks ------------------------------------------------------------------
    for (const rock of s.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      wrap(rock);
    }
    for (const d of s.drones) {
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const len = Math.hypot(dx, dy) || 1;
      d.vx += (dx / len) * DRONE.speed * 2.2 * dt;
      d.vy += (dy / len) * DRONE.speed * 2.2 * dt;
      const speed = Math.hypot(d.vx, d.vy);
      if (speed > DRONE.speed) {
        d.vx = (d.vx / speed) * DRONE.speed;
        d.vy = (d.vy / speed) * DRONE.speed;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot = Math.atan2(d.vy, d.vx);
      d.x = Math.max(d.radius, Math.min(FIELD.width - d.radius, d.x));
      d.y = Math.max(d.radius, Math.min(FIELD.height - d.radius, d.y));
    }
    for (const sp of s.spinners) {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.pulse += dt * 4;
      wrap(sp);
    }

    // --- bullets vs hazards ------------------------------------------------------
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i];
      let consumed = false;
      for (let j = s.rocks.length - 1; j >= 0; j -= 1) {
        const rock = s.rocks[j];
        if (dist2(b, rock) < (b.radius + rock.radius) * (b.radius + rock.radius)) {
          rock.hp -= 1;
          burst(b.x, b.y, '#ffb347', 4, 140);
          if (rock.hp <= 0) destroyRock(rock, j);
          consumed = true;
          break;
        }
      }
      if (!consumed) for (let j = s.drones.length - 1; j >= 0; j -= 1) {
        const d = s.drones[j];
        if (dist2(b, d) < (b.radius + d.radius) * (b.radius + d.radius)) {
          d.hp -= 1;
          burst(b.x, b.y, '#ff5c7a', 4, 140);
          if (d.hp <= 0) destroyDrone(d, j);
          consumed = true;
          break;
        }
      }
      if (!consumed) for (let j = s.spinners.length - 1; j >= 0; j -= 1) {
        const sp = s.spinners[j];
        if (dist2(b, sp) < (b.radius + sp.radius) * (b.radius + sp.radius)) {
          sp.hp -= 1;
          burst(b.x, b.y, '#c77dff', 4, 140);
          if (sp.hp <= 0) destroySpinner(sp, j);
          consumed = true;
          break;
        }
      }
      if (consumed) s.bullets.splice(i, 1);
    }

    // --- shards -----------------------------------------------------------------
    for (let i = s.shards.length - 1; i >= 0; i -= 1) {
      const shard = s.shards[i];
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.vx *= Math.pow(0.96, dt * 60);
      shard.vy *= Math.pow(0.96, dt * 60);
      shard.rot += shard.spin * dt;
      shard.life -= dt;
      wrap(shard);
      if (shard.life <= 0) {
        s.shards.splice(i, 1);
        // A faded shard halves the chain: the harvest rewards attention.
        if (s.chain > 0) s.chain = Math.floor(s.chain / 2);
        continue;
      }
      if (p.alive) {
        const collectR = p.magnet > 0 ? SHARD.magnetRadius : SHARD.collectRadius;
        if (dist2(shard, p) < (collectR + shard.radius) * (collectR + shard.radius)) {
          events |= collectShard(shard, i);
          continue;
        }
        if (p.magnet > 0 && dist2(shard, p) < SHARD.magnetRadius * SHARD.magnetRadius * 4) {
          const dx = p.x - shard.x;
          const dy = p.y - shard.y;
          const len = Math.hypot(dx, dy) || 1;
          shard.vx += (dx / len) * 900 * dt;
          shard.vy += (dy / len) * 900 * dt;
        }
      }
    }
    if (s.chain > 0) {
      s.chainTimer -= dt;
      if (s.chainTimer <= 0) breakChain();
    }

    // --- power-ups ---------------------------------------------------------------
    for (let i = s.powerups.length - 1; i >= 0; i -= 1) {
      const pu = s.powerups[i];
      pu.x += pu.vx * dt;
      pu.y += pu.vy * dt;
      pu.life -= dt;
      wrap(pu);
      if (pu.life <= 0) { s.powerups.splice(i, 1); continue; }
      if (p.alive && dist2(pu, p) < (pu.radius + p.radius + 6) * (pu.radius + p.radius + 6)) {
        s.powerups.splice(i, 1);
        if (pu.kind === 'shield') p.shield = POWERUP.shieldTime;
        if (pu.kind === 'magnet') p.magnet = POWERUP.magnetTime;
        if (pu.kind === 'rapid') p.rapid = POWERUP.rapidTime;
        s.texts.push(makeFloatText(p.x, p.y - 30, pu.kind.toUpperCase() + '!', '#7dff9e', 20));
        burst(p.x, p.y, '#7dff9e', 12, 200);
      }
    }

    // --- player vs hazards ---------------------------------------------------------
    if (p.alive && p.invulnerable <= 0 && p.dashTimer <= 0) {
      for (const rock of s.rocks) {
        if (dist2(p, rock) < (p.radius + rock.radius - 6) * (p.radius + rock.radius - 6)) {
          events |= hitPlayer(rock);
          break;
        }
      }
      if (!s.over) for (const d of s.drones) {
        if (dist2(p, d) < (p.radius + d.radius - 4) * (p.radius + d.radius - 4)) {
          events |= hitPlayer(d);
          break;
        }
      }
      if (!s.over) for (const sp of s.spinners) {
        if (dist2(p, sp) < (p.radius + sp.radius - 4) * (p.radius + sp.radius - 4)) {
          events |= hitPlayer(sp);
          break;
        }
      }
    }

    // --- wave clear ---------------------------------------------------------------
    if (s.waveState === 'playing' && q.rocks === 0 && q.drones === 0 && q.spinners === 0
      && s.rocks.length === 0 && s.drones.length === 0 && s.spinners.length === 0) {
      const bonus = wavePlan(s.wave).clearBonus;
      s.score += bonus;
      s.texts.push(makeFloatText(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE ${s.wave} CLEAR  +${bonus}`, '#ffea00', 26));
      s.waveState = 'clear';
      s.waveTimer = 2.5;
      events |= EVENT_WAVE;
    }
    if (s.waveState === 'clear') {
      s.waveTimer -= dt;
      if (s.waveTimer <= 0) {
        s.wave += 1;
        startWave();
      }
    }

    updateFx(dt);
    return events;
  }

  function updateFx(dt) {
    const s = state;
    for (let i = s.particles.length - 1; i >= 0; i -= 1) {
      const pt = s.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.texts.length - 1; i >= 0; i -= 1) {
      const t = s.texts[i];
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) s.texts.splice(i, 1);
    }
  }
}
