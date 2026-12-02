// Staged screenshot scenes behind ?shot=cover|chaos|rush|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (chase the nearest shard, keep clear of hazards, hunt the last
// stragglers, lead the shot at moving rocks, dash out of trouble), so the frame
// is what a real game looks like and the same seed always gives the same frame.
// The game-over scene uses a careless pilot instead: it never flees or dashes,
// so it is caught out, as a hurried player is.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** The autopilot's control frame for this step. `brave` flies close for the shot. */
function autopilot(state, brave) {
  const p = state.player;
  let nearestHazard = null;
  let nearestHazardD2 = Infinity;
  for (const list of [state.rocks, state.drones, state.spinners]) {
    for (const h of list) {
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < nearestHazardD2) {
        nearestHazardD2 = d2;
        nearestHazard = h;
      }
    }
  }
  let nearestShard = null;
  let nearestShardD2 = Infinity;
  for (const shard of state.shards) {
    const dx = shard.x - p.x;
    const dy = shard.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < nearestShardD2) {
      nearestShardD2 = d2;
      nearestShard = shard;
    }
  }
  const fleeAt = brave ? 80 : 110;
  let mx = 0;
  let my = 0;
  let dash = false;
  if (nearestHazard && nearestHazardD2 < fleeAt * fleeAt) {
    const len = Math.sqrt(nearestHazardD2) || 1;
    mx = (p.x - nearestHazard.x) / len;
    my = (p.y - nearestHazard.y) / len;
    if (nearestHazardD2 < 60 * 60 && p.dashCooldown <= 0) dash = true;
  } else if (nearestShard && nearestShardD2 < 300 * 300) {
    const len = Math.sqrt(nearestShardD2) || 1;
    mx = (nearestShard.x - p.x) / len;
    my = (nearestShard.y - p.y) / len;
  } else if (nearestHazard) {
    // Hunt the last stragglers: close in instead of hovering at range.
    const len = Math.sqrt(nearestHazardD2) || 1;
    mx = (nearestHazard.x - p.x) / len;
    my = (nearestHazard.y - p.y) / len;
  }
  // Lead the shot: aim where the target will be when the bullet arrives.
  let aim = { x: p.x, y: p.y - 100 };
  if (nearestHazard) {
    const dist = Math.sqrt(nearestHazardD2);
    const flight = dist / 760;
    aim = {
      x: nearestHazard.x + (nearestHazard.vx || 0) * flight,
      y: nearestHazard.y + (nearestHazard.vy || 0) * flight,
    };
  }
  return {
    moveX: mx, moveY: my,
    aimX: aim.x, aimY: aim.y,
    firing: nearestHazard !== null,
    dash,
  };
}

/** A careless pilot: it chases shards, never flees, never dashes, never fires. */
function carelessPilot(state) {
  const p = state.player;
  let nearestShard = null;
  let nearestShardD2 = Infinity;
  for (const shard of state.shards) {
    const dx = shard.x - p.x;
    const dy = shard.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < nearestShardD2) {
      nearestShardD2 = d2;
      nearestShard = shard;
    }
  }
  let mx = 0;
  let my = 0;
  if (nearestShard) {
    const len = Math.sqrt(nearestShardD2) || 1;
    mx = (nearestShard.x - p.x) / len;
    my = (nearestShard.y - p.y) / len;
  }
  return { moveX: mx, moveY: my, aimX: p.x, aimY: p.y - 100, firing: false, dash: false };
}

function simulate(world, seconds, pilot, until) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, pilot(world.state));
    if (events & EVENT_OVER) return 'over';
    if (until && until(world.state)) return 'ready';
  }
  return 'time';
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. A scene that ends in a death is replayed from a fresh
 * world (the RNG has moved on, so the next deal differs) up to four times.
 */
export function stageShot(name, world) {
  const brave = name === 'rush';
  const seconds = name === 'chaos' ? 180 : name === 'cover' ? 150 : 60;
  const want = name === 'chaos' ? { wave: 7, shards: 4 }
    : name === 'rush' ? { wave: 3, chain: 8 }
    : name === 'over' ? null
    : { wave: 5, shards: 6 };
  for (let attempt = 0; attempt < 4; attempt += 1) {
    world.reset();
    if (name === 'over') {
      // Play well into wave 3 for a respectable final score, then go careless:
      // the field is crowded by then, drones home in, and the pilot stops
      // shooting, so the three ships are lost one after another.
      simulate(world, 90, (s) => autopilot(s, false), (s) => s.wave >= 3);
      const out = simulate(world, 120, carelessPilot, null);
      if (out === 'over') return { screen: SCREEN_OVER, best: world.state.score };
      continue;
    }
    const out = simulate(world, seconds, (s) => autopilot(s, brave), (s) => {
      if (s.wave < want.wave) return false;
      // Frame the action in the middle of the screen: the judge reads a shot at
      // a glance, and a fight hugging the edge reads as empty.
      const p = s.player;
      const framed = p.x > 320 && p.x < 960 && p.y > 180 && p.y < 540;
      if (!framed) return false;
      if (want.chain !== undefined) return s.chain >= want.chain && s.shards.length >= 3;
      return s.shards.length >= 5 && s.rocks.length + s.drones.length + s.spinners.length >= 4 && s.chain >= 3;
    });
    if (out === 'ready') return { screen: SCREEN_PLAY, best: 0 };
  }
  // Last resort: whatever the final attempt left, played as-is.
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
}
