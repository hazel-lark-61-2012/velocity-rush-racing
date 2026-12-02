// The circuit: a closed Catmull-Rom spline through the control points,
// sampled densely so cars can measure progress, curvature and distance
// from the centreline with a cheap nearest-sample lookup.
import { RACE, TRACK } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, and a heading per sample.
  const dist = [0];
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = dist[samples.length];
  const count = samples.length;
  const heading = samples.map((_, i) => {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature ahead: how sharply the heading turns over the next stretch.
  // The autopilot and the AI brake on this, so late braking is rewarded.
  function curvatureAt(index, aheadPx) {
    const i0 = ((index % count) + count) % count;
    const ahead = Math.min(count - 1, Math.round(aheadPx / (length / count)));
    let turn = 0;
    for (let k = 0; k < ahead; k += 4) {
      let d = heading[(i0 + k + 4) % count] - heading[(i0 + k) % count];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += Math.abs(d);
    }
    return turn;
  }

  // Nearest sample to a point, searched around a hint index so it stays
  // cheap and never jumps to the far side of the loop.
  function nearest(x, y, hint) {
    const span = 90;
    let best = hint;
    let bestD = Infinity;
    for (let k = -span; k <= span; k += 1) {
      const i = (((hint + k) % count) + count) % count;
      const dx = samples[i][0] - x;
      const dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return { index: best, distance: Math.sqrt(bestD) };
  }

  return {
    samples,
    dist,
    length,
    count,
    heading,
    curvatureAt,
    nearest,
    startIndex: 0,
    // Where the cars line up: just behind the start line, the player at
    // the back of the grid (slot 0 is the player, so it starts last).
    gridSpot(slot) {
      const i = (this.count - 26 - (RACE.cars - 1 - slot) * 13 + this.count) % this.count;
      const h = heading[i];
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      const side = slot % 2 === 0 ? -34 : 34;
      return { x: samples[i][0] + nx * side, y: samples[i][1] + ny * side, angle: h };
    },
  };
}
