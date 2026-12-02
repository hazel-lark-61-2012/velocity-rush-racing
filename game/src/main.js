// VELOCITY RUSH RACING — boot and the one loop. Input is read every frame,
// the race advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, countdown, racing, paused, finished.
//
// ?seed=N fixes the race. ?shot=start|cover|corner|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?demo=1 starts on the title screen
// over the live attract race (the default).
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRace, EVENT_BOOST, EVENT_FINISH, EVENT_LAP, SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PAUSED, SCREEN_RACING, SCREEN_TITLE } from './race.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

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
    // Storage can be off: the best time then lasts this visit only.
  }
}

let best = readBest();
let lastCountdownShown = -1;

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw({ race, bestMs: best });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function startRace() {
    audio.unlock();
    audio.click();
    race.startCountdown();
    lastCountdownShown = -1;
    announce('Race starting. Three, two, one, go.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && race.screen !== SCREEN_TITLE) {
      startRace();
      return;
    }
    const click = input.takeClick();
    if (click) {
      for (const b of renderer.buttons()) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          if (b.id === 'start' || b.id === 'again') startRace();
          else if (b.id === 'resume') race.resume();
          return;
        }
      }
      if (race.screen === SCREEN_TITLE) startRace();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (race.screen === SCREEN_TITLE || race.screen === SCREEN_FINISHED) startRace();
      else if (race.screen === SCREEN_PAUSED) race.resume();
    } else if (actions & ACTION_PAUSE) {
      if (race.screen === SCREEN_RACING) {
        race.pause();
        announce('Paused.');
      } else if (race.screen === SCREEN_PAUSED) {
        race.resume();
        announce('Racing.');
      }
    }
  }

  function step() {
    if (race.screen === SCREEN_TITLE) {
      race.step({ steer: 0, throttle: 0, brake: 0 }, STEP, false);
      return;
    }
    const events = race.step(
      { steer: input.steer(), throttle: input.throttle(), brake: input.brake() },
      STEP,
      false,
    );
    if (events & EVENT_LAP) {
      audio.lap();
      announce(`Lap ${Math.min(race.player().lap, 3)} of 3.`);
    }
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_FINISH && race.player().finished) {
      audio.finish();
      const ms = race.player().finishMs;
      if (!best || ms < best) {
        best = ms;
        saveBest(best);
      }
      announce(`Finished P${race.player().position} in ${renderer.fmtMs(ms)}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const wasCountdown = race.screen === SCREEN_COUNTDOWN;
    if (race.screen === SCREEN_COUNTDOWN) {
      const shown = Math.ceil(race.countdown);
      if (shown !== lastCountdownShown && shown > 0) {
        lastCountdownShown = shown;
        audio.countdown(false);
      }
    }
    if (race.screen === SCREEN_TITLE || race.screen === SCREEN_RACING || race.screen === SCREEN_COUNTDOWN) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (race.screen === SCREEN_PAUSED || race.screen === SCREEN_FINISHED) break;
      }
    } else {
      accumulator = 0;
    }
    if (wasCountdown && race.screen === SCREEN_RACING) {
      lastCountdownShown = 0;
      audio.countdown(true);
    }
    audio.engine(
      Math.min(1, Math.abs(race.player().forwardSpeed) / race.player().def.top),
      race.screen === SCREEN_RACING,
    );
    renderer.draw({ race, bestMs: best });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && race.screen === SCREEN_RACING) race.pause();
  });

  announce('Velocity Rush Racing. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Exposed for playtests and screenshots: the live race object.
window.__velocityGame = {
  get screen() {
    return race.screen;
  },
  get race() {
    return race;
  },
  get player() {
    const p = race.player();
    return {
      x: p.x, y: p.y, lap: p.lap, position: p.position,
      speed: p.forwardSpeed, progress: p.progress, finished: p.finished,
    };
  },
};
