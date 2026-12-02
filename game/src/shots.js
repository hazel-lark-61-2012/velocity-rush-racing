// Staged screenshot scenes. Each one plays the real race forward from a
// fresh start with the autopilot driving the player's car, so every frame
// is what a short race really looks like — and the same seed always gives
// the same frame. ?shot=cover|start|corner|finish (&seed=N).
import { STEP } from './config.js';
import { SCREEN_FINISHED, SCREEN_RACING } from './race.js';

const SAMPLE = STEP;

/** Run `seconds` of race with the autopilot at the wheel. */
function play(race, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    race.step({ steer: 0, throttle: 0, brake: 0 }, SAMPLE, true);
    if (race.screen === SCREEN_FINISHED) break;
  }
}

export function stageShot(name, race) {
  race.toTitle();
  if (name === 'start') {
    // The grid, mid-countdown: all four cars lined up, "2" on screen.
    race.startCountdown();
    for (let i = 0; i < Math.round(1.05 / SAMPLE); i += 1) {
      race.step({ steer: 0, throttle: 0, brake: 0 }, SAMPLE, true);
    }
    return;
  }
  if (name === 'corner') {
    // Late in lap 1, braking into the hairpin with the pack close.
    race.startCountdown();
    play(race, 3.2);
    play(race, 14);
    return;
  }
  if (name === 'finish') {
    // The player crosses the line on lap 3: the results screen.
    race.startCountdown();
    play(race, 3.2);
    let guard = 0;
    while (race.screen !== SCREEN_FINISHED && guard < 60 * 240) {
      race.step({ steer: 0, throttle: 0, brake: 0 }, SAMPLE, true);
      guard += 1;
    }
    return;
  }
  // cover: mid-race, lap 2, the pack bunched through the fast S-curves.
  race.startCountdown();
  play(race, 3.2);
  play(race, 30);
}
