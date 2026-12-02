// VELOCITY RUSH RACING — all drawing: the circuit, the cars, particles,
// HUD (lap, speed, position, minimap) and the title / pause / results screens.
import { CARS, RACE, TRACK, VIEW, WORLD } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PAUSED, SCREEN_RACING, SCREEN_TITLE } from './race.js';
import { createRandom } from './random.js';

const TAU = Math.PI * 2;

function fmtMs(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rem = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

function fmtKmh(pxPerSec) {
  return Math.round((Math.abs(pxPerSec) / 640) * 312);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  // Trackside dressing, placed once from a fixed seed: trees clear of the
  // asphalt, tyre stacks outside the sharp corners, a grandstand and a
  // pit building along the start straight.
  function buildDecor(track) {
    const random = createRandom(20261202);
    const trees = [];
    let guard = 0;
    while (trees.length < 90 && guard < 3000) {
      guard += 1;
      const x = 60 + random() * (WORLD.width - 120);
      const y = 60 + random() * (WORLD.height - 120);
      let clear = true;
      for (let i = 0; i < track.count; i += 6) {
        const s = track.samples[i];
        if (Math.hypot(s[0] - x, s[1] - y) < TRACK.halfWidth + 55) {
          clear = false;
          break;
        }
      }
      if (clear) trees.push({ x, y, r: 12 + random() * 10, shade: random() });
    }
    return { trees };
  }

  let decor = null;
  let buttons = [];

  function drawTrack(track, pads, cam) {
    const pts = track.samples;
    // Asphalt ribbon.
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = TRACK.halfWidth * 2;
    ctx.stroke();
    // Inner asphalt tone so the ribbon reads as a road, not a line.
    ctx.strokeStyle = '#434957';
    ctx.lineWidth = TRACK.halfWidth * 2 - 14;
    ctx.stroke();
    // Red/white curbs on both edges.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const h = track.heading[i];
        const nx = Math.cos(h + Math.PI / 2) * side * (TRACK.halfWidth - 4);
        const ny = Math.sin(h + Math.PI / 2) * side * (TRACK.halfWidth - 4);
        if (i === 0) ctx.moveTo(x + nx, y + ny);
        else ctx.lineTo(x + nx, y + ny);
      });
      ctx.closePath();
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 7;
      ctx.setLineDash([26, 26]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#d23b3b';
      ctx.lineWidth = 7;
      ctx.setLineDash([26, 26]);
      ctx.lineDashOffset = 26;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
    // Centre dashes.
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(240,240,240,0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([30, 46]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Start/finish: a checkered band across the road at sample 0.
    const h0 = track.heading[0];
    const nx = Math.cos(h0 + Math.PI / 2);
    const ny = Math.sin(h0 + Math.PI / 2);
    const [sx, sy] = pts[0];
    const rows = 2;
    const cols = 8;
    const cellW = (TRACK.halfWidth * 2) / cols;
    const cellH = 11;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = (r - 0.5) * cellH;
        const across = -TRACK.halfWidth + c * cellW;
        const cx = sx + Math.cos(h0) * along + nx * across;
        const cy = sy + Math.sin(h0) * along + ny * across;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f5' : '#161616';
        ctx.save();
        ctx.translate(cx + cellW / 2, cy + cellH / 2);
        ctx.rotate(h0);
        ctx.fillRect(-cellW / 2, -cellH / 2, cellW + 1, cellH + 1);
        ctx.restore();
      }
    }
    // Boost pads: glowing chevrons on the racing line.
    for (const pad of pads) {
      const p = track.samples[pad.index];
      const h = track.heading[pad.index];
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(h);
      ctx.fillStyle = 'rgba(64,220,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(28, -26);
      ctx.lineTo(2, 0);
      ctx.lineTo(28, 26);
      ctx.lineTo(12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(64,220,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(48, -34);
      ctx.lineTo(12, 0);
      ctx.lineTo(48, 34);
      ctx.lineTo(28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    void cam;
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 24, 13, 0, 0, TAU);
    ctx.fill();
    // Body.
    const grad = ctx.createLinearGradient(0, -12, 0, 12);
    grad.addColorStop(0, car.def.color);
    grad.addColorStop(1, car.def.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-22, -11, 44, 22, 7);
    ctx.fill();
    // Nose + rear wing.
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(18, -9, 6, 18);
    ctx.fillRect(-26, -13, 5, 26);
    // Cockpit + windshield.
    ctx.fillStyle = '#101826';
    ctx.beginPath();
    ctx.roundRect(-4, -8, 12, 16, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(6, -7, 5, 14, 2);
    ctx.fill();
    // Racing stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-20, -2, 38, 4);
    // Headlights.
    ctx.fillStyle = '#fff8c0';
    ctx.fillRect(22, -8, 2, 4);
    ctx.fillRect(22, 4, 2, 4);
    ctx.restore();
    // Player marker.
    if (car.slot === 0) {
      ctx.save();
      ctx.translate(car.x, car.y - 30);
      ctx.fillStyle = '#ffcf3d';
      ctx.strokeStyle = '#7a5200';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(220,220,220,${0.45 * a})`;
      } else if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(190,160,110,${0.5 * a})`;
      } else {
        ctx.fillStyle = `rgba(255,${140 + Math.floor(80 * a)},40,${0.9 * a})`;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, TAU);
      ctx.fill();
    }
  }

  function drawMinimap(track, cars, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,0.78)';
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    const pad = 12;
    const sx = (w - pad * 2) / WORLD.width;
    const sy = (h - pad * 2) / WORLD.height;
    const s = Math.min(sx, sy);
    const ox = x + pad + ((w - pad * 2) - WORLD.width * s) / 2;
    const oy = y + pad + ((h - pad * 2) - WORLD.height * s) / 2;
    ctx.beginPath();
    track.samples.forEach(([px, py], i) => {
      const mx = ox + px * s;
      const my = oy + py * s;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.strokeStyle = '#8b93a5';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Start line tick.
    const [sx0, sy0] = track.samples[0];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + sx0 * s - 3, oy + sy0 * s - 3, 6, 6);
    for (const car of cars) {
      ctx.fillStyle = car.def.color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car.slot === 0 ? 5 : 4, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 11px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TRACK MAP', x + 10, y + 15);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  function drawHud(race) {
    const p = race.player();
    ctx.textBaseline = 'alphabetic';
    // Lap + times, top left.
    panel(16, 14, 250, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(p.lap, RACE.laps)}/${RACE.laps}`, 30, 50);
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillStyle = '#c9d2de';
    ctx.fillText(`TIME ${fmtMs(race.raceMs)}`, 30, 74);
    ctx.fillText(`BEST LAP ${fmtMs(p.bestLapMs)}`, 30, 96);
    // Position, top right.
    panel(VIEW.width - 166, 14, 150, 96);
    ctx.textAlign = 'center';
    ctx.fillStyle = p.position === 1 ? '#ffcf3d' : '#ffffff';
    ctx.font = '800 34px Arial, sans-serif';
    ctx.fillText(`P${p.position}`, VIEW.width - 91, 52);
    ctx.fillStyle = '#c9d2de';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(`of ${RACE.cars}  •  ${p.def.driver}`, VIEW.width - 91, 76);
    ctx.fillText(p.finished ? 'FINISHED' : `LAP ${Math.min(p.lap, RACE.laps)}`, VIEW.width - 91, 96);
    // Speed, bottom right.
    panel(VIEW.width - 216, VIEW.height - 96, 200, 82);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px Arial, sans-serif';
    ctx.fillText(String(fmtKmh(p.forwardSpeed)), VIEW.width - 78, VIEW.height - 42);
    ctx.fillStyle = '#c9d2de';
    ctx.font = '700 14px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('km/h', VIEW.width - 70, VIEW.height - 42);
    // Speed bar.
    const barW = 168;
    const frac = Math.min(1, Math.abs(p.forwardSpeed) / (p.def.top + 170));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(VIEW.width - 200, VIEW.height - 30, barW, 8);
    ctx.fillStyle = p.drifting ? '#ff9d2e' : '#3ddc84';
    ctx.fillRect(VIEW.width - 200, VIEW.height - 30, barW * frac, 8);
    ctx.fillStyle = '#c9d2de';
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillText(p.drifting ? 'DRIFT!' : p.offTrack ? 'OFF TRACK' : p.boostUntil > race.raceMs ? 'BOOST' : '', VIEW.width - 200, VIEW.height - 36);
    // Minimap, bottom left.
    drawMinimap(race.track, race.cars, 16, VIEW.height - 168, 220, 154);
    // Centre flash messages.
    if (race.message) {
      ctx.textAlign = 'center';
      ctx.font = '800 44px Arial, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(race.message, VIEW.width / 2, 190);
      ctx.fillStyle = '#ffcf3d';
      ctx.fillText(race.message, VIEW.width / 2, 190);
    }
  }

  function drawCountdown(race) {
    if (race.screen !== SCREEN_COUNTDOWN) return;
    const n = Math.ceil(race.countdown);
    const label = n > 0 ? String(n) : 'GO!';
    ctx.textAlign = 'center';
    ctx.font = '800 120px Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(label, VIEW.width / 2, VIEW.height / 2 + 40);
    ctx.fillStyle = n > 0 ? '#ffffff' : '#3ddc84';
    ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 + 40);
    ctx.font = '700 22px Arial, sans-serif';
    ctx.fillStyle = '#e8ecf2';
    ctx.fillText('Hold W / ↑ to launch — brake early for the hairpin', VIEW.width / 2, VIEW.height / 2 + 90);
  }

  function button(id, x, y, w, h, label) {
    ctx.fillStyle = '#ffcf3d';
    ctx.strokeStyle = '#7a5200';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1200';
    ctx.font = '800 24px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 8);
    buttons.push({ id, x, y, w, h });
  }

  function drawTitle(race, bestMs) {
    ctx.fillStyle = 'rgba(8,12,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3d';
    ctx.font = '800 74px Arial, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('VELOCITY RUSH', VIEW.width / 2, 210);
    ctx.fillText('VELOCITY RUSH', VIEW.width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText('RACING', VIEW.width / 2, 248);
    ctx.fillStyle = '#dfe6ef';
    ctx.font = '400 19px Arial, sans-serif';
    ctx.fillText('Four cars. One twisty circuit. Three laps — brake late, drift the hairpin,', VIEW.width / 2, 300);
    ctx.fillText('and hit the blue boost pads on the straights.', VIEW.width / 2, 326);
    button('start', VIEW.width / 2 - 130, 360, 260, 62, 'START RACE');
    ctx.fillStyle = '#c9d2de';
    ctx.font = '400 17px Arial, sans-serif';
    ctx.fillText('Drive:  W A S D or Arrow keys  •  Brake:  S / ↓ / Space  •  Pause: P  •  Restart: R  •  Mute: M', VIEW.width / 2, 470);
    ctx.fillText('Mouse: click START RACE, or press Enter.', VIEW.width / 2, 496);
    if (bestMs) {
      ctx.fillStyle = '#ffcf3d';
      ctx.font = '700 18px Arial, sans-serif';
      ctx.fillText(`Your best race: ${fmtMs(bestMs)}`, VIEW.width / 2, 536);
    }
    ctx.fillStyle = '#9aa5b5';
    ctx.font = '400 14px Arial, sans-serif';
    ctx.fillText('An original game built for make.fun — best racing game.', VIEW.width / 2, 580);
    void race;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,20,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px Arial, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 330);
    button('resume', VIEW.width / 2 - 110, 370, 220, 56, 'RESUME');
    ctx.fillStyle = '#c9d2de';
    ctx.font = '400 17px Arial, sans-serif';
    ctx.fillText('Press P or click RESUME to keep racing. R restarts the race.', VIEW.width / 2, 470);
  }

  function drawFinished(race) {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const p = race.player();
    const results = race.results();
    ctx.textAlign = 'center';
    ctx.fillStyle = p.position === 1 ? '#ffcf3d' : '#ffffff';
    ctx.font = '800 56px Arial, sans-serif';
    ctx.fillText(p.position === 1 ? 'YOU WIN!' : `P${p.position} — RACE OVER`, VIEW.width / 2, 150);
    ctx.fillStyle = '#dfe6ef';
    ctx.font = '400 19px Arial, sans-serif';
    ctx.fillText(`Your time ${fmtMs(p.finishMs)}  •  Best lap ${fmtMs(p.bestLapMs)}`, VIEW.width / 2, 188);
    // Results table.
    const x0 = VIEW.width / 2 - 300;
    let y = 232;
    ctx.font = '700 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    for (const r of results) {
      const isYou = r.name === 'YOU';
      ctx.fillStyle = isYou ? 'rgba(255,207,61,0.16)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(x0, y, 600, 44, 8);
      ctx.fill();
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(x0 + 26, y + 22, 10, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${r.position}.  ${r.name}  —  ${r.driver}`, x0 + 48, y + 29);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c9d2de';
      ctx.fillText(r.totalMs ? fmtMs(r.totalMs) : 'DNF', x0 + 580, y + 29);
      ctx.textAlign = 'left';
      y += 52;
    }
    button('again', VIEW.width / 2 - 130, y + 16, 260, 58, 'RACE AGAIN');
  }

  function draw(state) {
    const { race, bestMs } = state;
    buttons = [];
    if (!decor) decor = buildDecor(race.track);
    const p = race.player();
    // Camera follows the player, clamped inside the world.
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));

    // Grass.
    ctx.fillStyle = '#4d8a3f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.translate(-camX, -camY);
    // Mown stripes.
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = 0; i < WORLD.width; i += 160) ctx.fillRect(i, 0, 80, WORLD.height);
    // Trees.
    for (const t of decor.trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(t.x + 4, t.y + 6, t.r, t.r * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = t.shade > 0.5 ? '#2f6b2a' : '#3a7d33';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#57a047';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, TAU);
      ctx.fill();
    }
    // Grandstand + pit building beside the start straight.
    ctx.fillStyle = '#5b6472';
    ctx.fillRect(1050, 1620, 420, 90);
    ctx.fillStyle = '#39404d';
    for (let i = 0; i < 10; i += 1) ctx.fillRect(1065 + i * 40, 1635, 28, 60);
    ctx.fillStyle = '#c8ccd4';
    ctx.fillRect(1050, 1610, 420, 12);
    ctx.fillStyle = '#7a2020';
    ctx.fillRect(700, 1640, 180, 60);
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '700 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PIT', 760, 1678);

    drawTrack(race.track, race.pads);
    drawParticles(race.particles);
    // Cars, furthest first so overlap looks right.
    const sorted = [...race.cars].sort((a, b) => b.y - a.y);
    for (const car of sorted) drawCar(car);
    ctx.restore();

    // Screen-space overlays.
    if (race.screen === SCREEN_RACING || race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_PAUSED) {
      drawHud(race);
    }
    if (race.screen === SCREEN_TITLE) drawTitle(race, bestMs);
    if (race.screen === SCREEN_COUNTDOWN) drawCountdown(race);
    if (race.screen === SCREEN_PAUSED) drawPaused();
    if (race.screen === SCREEN_FINISHED) {
      drawHud(race);
      drawFinished(race);
    }
  }

  return {
    draw,
    buttons() {
      return buttons;
    },
    fmtMs,
  };
}
