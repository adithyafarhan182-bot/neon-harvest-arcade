// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the dealt field. ?shot=cover|chaos|rush|over (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GREED, EVENT_HIT, EVENT_OVER, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Keep the 16:9 canvas fitted inside the window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__shotInfo = { screen: scene.screen, score: world.state.score, wave: world.state.wave, chain: world.state.chain };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevShards = 0;
  let prevRocks = 0;

  // A read-only handle for smoke tests: score, wave, lives, screen.
  window.__game = {
    world,
    get screen() { return screen; },
    get score() { return world.state.score; },
  };

  function setStatus(text) {
    status.textContent = text;
  }

  function startGame() {
    world.reset();
    prevShards = 0;
    prevRocks = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    setStatus('Playing NEON HARVEST. Score at the top, ships top right, wave top left.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    setStatus(`Game over. Final score ${world.state.score}. Press R to fly again.`);
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const s = world.state;

    if (input.takePressed(ACTION_MUTE)) audio.toggleMute();

    if (screen === SCREEN_TITLE) {
      if (input.takePressed(ACTION_CONFIRM) || input.mouse.down) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (input.takePressed(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        setStatus('Paused. Press P to resume.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const ctrl = {
            moveX: input.moveVector().x,
            moveY: input.moveVector().y,
            aimX: input.mouse.x,
            aimY: input.mouse.y,
            firing: input.firing(),
            dash: input.takePressed(ACTION_DASH),
          };
          const events = world.step(STEP, ctrl);
          if (s.shardsCollected > prevShards) {
            audio.pickup(Math.max(1, s.chain));
            prevShards = s.shardsCollected;
          }
          if (s.rocksBroken > prevRocks) {
            audio.shatter(1);
            prevRocks = s.rocksBroken;
          }
          if (events & EVENT_HIT) audio.hit();
          if (events & EVENT_WAVE) audio.wave();
          if (events & EVENT_GREED) audio.greed();
          if (events & EVENT_OVER) endGame();
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.takePressed(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        last = performance.now();
      }
    } else if (screen === SCREEN_OVER) {
      if (input.takePressed(ACTION_RESTART) || input.takePressed(ACTION_CONFIRM)) startGame();
    }

    renderer.draw(s, screen, best, s.time);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  setStatus('NEON HARVEST. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
