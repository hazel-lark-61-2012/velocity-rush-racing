// VELOCITY RUSH RACING — race logic: car physics, AI rivals, laps,
// positions, boost pads, countdown and results. No rendering here.
import { CARS, RACE, STEP, TRACK } from './config.js';
import { buildTrack } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACING = 'racing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Steer + throttle for a car that follows the racing line. Shared by the AI rivals and the autopilot. */
function driveLine(track, car, def, dt) {
  const look = 130 + car.forwardSpeed * 0.42;
  const ahead = Math.round(look / (track.length / track.count));
  const target = track.samples[(car.nearest + ahead) % track.count];
  const tx = target[0] + car.lineOffset * Math.cos(track.heading[car.nearest] + Math.PI / 2);
  const ty = target[1] + car.lineOffset * Math.sin(track.heading[car.nearest] + Math.PI / 2);
  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(wrapAngle(want - car.angle) * 2.2, -1, 1);
  // Brake early for corners: the sharper the bend ahead, the slower.
  const bend = track.curvatureAt(car.nearest, 420);
  const cornerSpeed = clamp(640 - bend * 620, 250, def.top);
  const throttle = car.forwardSpeed < cornerSpeed * def.skill ? 1 : 0;
  const brake = car.forwardSpeed > cornerSpeed * def.skill + 60 ? 1 : 0;
  return { steer, throttle, brake };
}

function makeCar(track, def, slot, random) {
  const spot = track.gridSpot(slot);
  const startIndex = (track.count - 26 - (RACE.cars - 1 - slot) * 13 + track.count) % track.count;
  return {
    def,
    slot,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    vx: 0,
    vy: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    nearest: startIndex,
    progress: -(26 + (RACE.cars - 1 - slot) * 13) * (track.length / track.count),
    lap: 1,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
    finished: false,
    finishMs: null,
    // Lap-by-lap record, for debugging and for the results screen.
    lapHistory: [],
    position: slot + 1,
    drifting: false,
    offTrack: false,
    boostUntil: 0,
    lineOffset: (random() - 0.5) * 70,
    smoke: 0,
    steerVis: 0,
  };
}

export function createRace(random) {
  const track = buildTrack();
  const sampleLen = track.length / track.count;
  const pads = TRACK.boostPads.map((f) => {
    const i = Math.floor(f * track.count) % track.count;
    return { x: track.samples[i][0], y: track.samples[i][1], index: i, taken: 0 };
  });
  let cars = [];
  let screen = SCREEN_TITLE;
  let countdown = RACE.countdownSeconds;
  let lastCount = RACE.countdownSeconds + 1;
  let raceMs = 0;
  let particles = [];
  let message = null;
  let messageUntil = 0;
  let demo = true;

  function reset() {
    cars = CARS.map((def, slot) => makeCar(track, def, slot, random));
    countdown = RACE.countdownSeconds;
    lastCount = RACE.countdownSeconds + 1;
    raceMs = 0;
    particles = [];
    message = null;
    for (const pad of pads) pad.taken = 0;
  }

  reset();

  function player() {
    return cars[0];
  }

  function stepCar(car, input, dt, now) {
    const def = car.def;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    car.forwardSpeed = car.vx * fx + car.vy * fy;
    const rx = -fy;
    const ry = fx;
    car.lateralSpeed = car.vx * rx + car.vy * ry;

    // Steering bites harder as speed builds, then eases off at the top so
    // the car stays stable on the straights.
    const speed01 = clamp(Math.abs(car.forwardSpeed) / def.top, 0, 1);
    const steerAuthority = 0.55 + 0.45 * Math.min(1, Math.abs(car.forwardSpeed) / 260);
    const turn = input.steer * RACE.steerRate * steerAuthority * clamp(1.15 - speed01 * 0.45, 0.55, 1.15);
    car.angle += turn * dt * (car.forwardSpeed >= 0 ? 1 : -1);
    car.steerVis = input.steer;

    const boosting = now < car.boostUntil;
    const top = boosting ? def.top + 170 : def.top;
    let accel = 0;
    if (input.throttle) accel = def.accel * (boosting ? 1.7 : 1);
    if (input.brake) {
      accel = car.forwardSpeed > 20 ? -RACE.brake : -def.accel * 0.6;
    }
    // Drag grows with speed; grass drags much harder and caps speed.
    const near = track.nearest(car.x, car.y, car.nearest);
    car.nearest = near.index;
    car.offTrack = near.distance > TRACK.halfWidth;
    const drag = car.offTrack ? RACE.offTrackDrag : 0.32;
    const cap = car.offTrack ? RACE.offTrackMax : top;
    const fwd = car.forwardSpeed + accel * dt - car.forwardSpeed * drag * dt * 0.22;
    const clampedFwd = clamp(fwd, -RACE.reverseMax, cap);

    // Grip kills sideways slide — unless the car is drifting.
    car.drifting =
      Math.abs(input.steer) > 0.6 && car.forwardSpeed > 340 && (input.brake || Math.abs(car.lateralSpeed) > 70);
    const grip = car.drifting ? RACE.driftGrip : RACE.grip;
    const lat = car.lateralSpeed * Math.exp(-grip * dt);
    const nfx = Math.cos(car.angle);
    const nfy = Math.sin(car.angle);
    car.vx = nfx * clampedFwd - nfy * lat;
    car.vy = nfy * clampedFwd + nfx * lat;
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Progress along the loop, unwrapped so laps just fall out of it.
    const prev = car.nearest;
    const after = track.nearest(car.x, car.y, prev);
    let di = after.index - prev;
    if (di > track.count / 2) di -= track.count;
    if (di < -track.count / 2) di += track.count;
    car.nearest = after.index;
    car.progress += di * sampleLen;
    car.offTrack = after.distance > TRACK.halfWidth;

    // Boost pads on the racing line.
    for (const pad of pads) {
      const d = Math.hypot(car.x - pad.x, car.y - pad.y);
      if (d < 46 && now - pad.taken > 4000) {
        pad.taken = now;
        car.boostUntil = now + 1200;
        if (car === cars[0]) message = { text: 'BOOST!', until: now + 900 };
        return EVENT_BOOST;
      }
    }
    return 0;
  }

  function lapCheck(car, now) {
    if (car.finished) return 0;
    const lap = Math.floor(car.progress / track.length) + 1;
    if (lap > car.lap && lap <= RACE.laps + 1) {
      const lapMs = now - car.lapStart;
      car.lastLapMs = lapMs;
      car.lapHistory.push({ lap, now, lapMs, progress: car.progress });
      if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lap = Math.min(lap, RACE.laps);
      car.lapStart = now;
      if (car.progress >= RACE.laps * track.length && !car.finished) {
        car.finished = true;
        car.finishMs = now;
        return EVENT_FINISH;
      }
      return EVENT_LAP;
    }
    return 0;
  }

  function updatePositions() {
    const order = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    order.forEach((car, i) => {
      car.position = i + 1;
    });
  }

  function spawnParticles(dt) {
    for (const car of cars) {
      if (car.drifting && Math.abs(car.forwardSpeed) > 200) {
        car.smoke += dt;
        if (car.smoke > 0.03) {
          car.smoke = 0;
          particles.push({
            x: car.x - Math.cos(car.angle) * 16,
            y: car.y - Math.sin(car.angle) * 16,
            vx: (random() - 0.5) * 30,
            vy: (random() - 0.5) * 30,
            life: 0.7,
            max: 0.7,
            size: 9 + random() * 8,
            kind: 'smoke',
          });
        }
      }
      if (car.offTrack && Math.abs(car.forwardSpeed) > 150) {
        particles.push({
          x: car.x, y: car.y + 10, vx: (random() - 0.5) * 40, vy: 20 + random() * 30,
          life: 0.4, max: 0.4, size: 4 + random() * 4, kind: 'dust',
        });
      }
      if (raceMs < car.boostUntil) {
        particles.push({
          x: car.x - Math.cos(car.angle) * 20, y: car.y - Math.sin(car.angle) * 20,
          vx: -Math.cos(car.angle) * 120, vy: -Math.sin(car.angle) * 120,
          life: 0.25, max: 0.25, size: 6 + random() * 5, kind: 'flame',
        });
      }
    }
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    if (particles.length > 400) particles.splice(0, particles.length - 400);
  }

  /** Advance the race one fixed step. `input` drives the player car; when `autopilot` is set, it drives instead. */
  function step(input, dt, autopilot) {
    let events = 0;
    if (screen === SCREEN_COUNTDOWN) {
      countdown -= dt;
      const whole = Math.ceil(countdown);
      if (whole !== lastCount) lastCount = whole;
      if (countdown <= 0) {
        screen = SCREEN_RACING;
        raceMs = 0;
        for (const car of cars) car.lapStart = 0;
      }
    }
    if (screen === SCREEN_RACING || screen === SCREEN_TITLE) {
      if (screen === SCREEN_RACING) raceMs += dt * 1000;
      const now = raceMs;
      cars.forEach((car, i) => {
        const isPlayer = i === 0;
        // On the title screen every car — the player's included — drives
        // itself, so the menu sits over a live race. During the countdown
        // the cars hold still on the grid.
        const selfDrive = autopilot || screen === SCREEN_TITLE;
        const ctrl = isPlayer ? (selfDrive ? driveLine(track, car, car.def, dt) : input) : driveLine(track, car, car.def, dt);
        const locked = screen === SCREEN_COUNTDOWN;
        const ev = stepCar(car, locked ? { steer: 0, throttle: 0, brake: 0 } : ctrl, dt, now);
        events |= ev;
        if (screen === SCREEN_RACING) {
          const lev = lapCheck(car, now);
          events |= lev;
          if (lev & EVENT_FINISH && car === cars[0]) {
            message = { text: 'FINISH!', until: now + 2000 };
          }
        }
      });
      updatePositions();
      spawnParticles(dt);
      if (screen === SCREEN_RACING && cars.every((c) => c.finished)) {
        screen = SCREEN_FINISHED;
        events |= EVENT_FINISH;
      }
    }
    return events;
  }

  return {
    track,
    pads,
    get cars() {
      return cars;
    },
    get screen() {
      return screen;
    },
    get countdown() {
      return countdown;
    },
    get raceMs() {
      return raceMs;
    },
    get particles() {
      return particles;
    },
    get message() {
      return message && raceMs < message.until ? message.text : null;
    },
    get demo() {
      return demo;
    },
    player,
    reset,
    step,
    driveLine: (car, dt) => driveLine(track, car, car.def, dt),
    startCountdown() {
      reset();
      demo = false;
      screen = SCREEN_COUNTDOWN;
    },
    toTitle() {
      reset();
      demo = true;
      screen = SCREEN_TITLE;
    },
    pause() {
      if (screen === SCREEN_RACING) screen = SCREEN_PAUSED;
    },
    resume() {
      if (screen === SCREEN_PAUSED) screen = SCREEN_RACING;
    },
    isFinished() {
      return screen === SCREEN_FINISHED;
    },
    results() {
      return [...cars]
        .sort((a, b) => (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity))
        .map((car) => ({
          name: car.def.name,
          driver: car.def.driver,
          color: car.def.color,
          position: car.position,
          totalMs: car.finishMs,
          bestLapMs: car.bestLapMs,
        }));
    },
  };
}
