// VELOCITY RUSH RACING — tuning and world constants.
// A top-down 2D circuit racer: one original track, four cars, three laps.
export const WORLD = { width: 2600, height: 1800 };
export const VIEW = { width: 1280, height: 800 };
export const TRACK = {
  halfWidth: 92,
  // Control points of the circuit centreline, clockwise. The start/finish
  // straight runs along the bottom edge, then the track climbs the right
  // side, cuts through a fast S in the middle, and dives back down the left.
  points: [
    [420, 1420], [1050, 1520], [1750, 1500], [2240, 1260],
    [2330, 820], [2120, 480], [1680, 380], [1420, 620],
    [1150, 330], [700, 360], [470, 680], [700, 950],
    [430, 1120],
  ],
  // Two glowing boost pads sit on the racing line, on straights.
  boostPads: [0.16, 0.58],
};
export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3,
  // Player car physics (pixels, seconds).
  maxSpeed: 640,
  accel: 460,
  brake: 900,
  reverseMax: 180,
  // Steering: radians per second at full lock, scaled by speed below.
  steerRate: 2.9,
  // Grip: how fast sideways velocity bleeds off. Lower while drifting.
  grip: 7.5,
  driftGrip: 2.6,
  // Off the asphalt the car drags hard and tops out much lower.
  offTrackDrag: 1.9,
  offTrackMax: 260,
};
export const CARS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#c78d00', driver: 'A. Raka', top: 640, accel: 460, skill: 1.0 },
  { name: 'NOVA', color: '#ff4d5e', dark: '#a81e2c', driver: 'M. Sari', top: 612, accel: 430, skill: 0.97 },
  { name: 'COMET', color: '#3da5ff', dark: '#1c5ea8', driver: 'D. Bima', top: 585, accel: 450, skill: 0.93 },
  { name: 'ORBIT', color: '#3ddc84', dark: '#1e7d46', driver: 'L. Putri', top: 560, accel: 410, skill: 0.9 },
];
export const STEP = 1 / 60;
export const BEST_KEY = 'velocity-rush-best-ms';
