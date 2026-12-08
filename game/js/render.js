// render.js — every pixel Moonshot Pinball draws: the observatory table, the
// planets, the orbit ramp, the balls, and the big side HUD with the score.
// Drawing only — no physics, no scoring, no input.

import { TABLE_W, TABLE_H } from './table.js';
import { flipperTip } from './flippers.js';
import { rampPointAt } from './ramps.js';

export const CANVAS_W = 1200;
export const CANVAS_H = 800;
export const OX = 36;   // table offset on the canvas
export const OY = 0;

// Deterministic starfield, same sky every run.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261208);
const STARS = Array.from({ length: 110 }, () => ({
  x: rand() * TABLE_W, y: rand() * TABLE_H,
  r: 0.6 + rand() * 1.6, a: 0.25 + rand() * 0.65,
}));
const SKY_STARS = Array.from({ length: 60 }, () => ({
  x: rand() * CANVAS_W, y: rand() * CANVAS_H,
  r: 0.5 + rand() * 1.2, a: 0.2 + rand() * 0.5,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'left', font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawGame(ctx, g) {
  const t = g.time;
  // Page sky.
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (const s of SKY_STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#cdd8ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawTable(ctx, g, t);
  drawHUD(ctx, g, t);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'gameover') drawGameOver(ctx, g);
  if (g.state === 'paused') drawPaused(ctx);
}

function drawTable(ctx, g, t) {
  ctx.save();
  ctx.translate(OX, OY);
  // Table body.
  const grad = ctx.createLinearGradient(0, 0, 0, TABLE_H);
  grad.addColorStop(0, '#1a2350');
  grad.addColorStop(0.55, '#121838');
  grad.addColorStop(1, '#0c1030');
  ctx.fillStyle = grad;
  roundRect(ctx, 0, 0, TABLE_W, TABLE_H, 26);
  ctx.fill();
  ctx.strokeStyle = '#3d4a86';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Stars inside the table.
  for (const s of STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#dfe6ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The big moon behind the top rollovers.
  const moon = ctx.createRadialGradient(240, 100, 10, 240, 100, 95);
  moon.addColorStop(0, 'rgba(240, 238, 220, 0.30)');
  moon.addColorStop(0.6, 'rgba(220, 218, 200, 0.12)');
  moon.addColorStop(1, 'rgba(220, 218, 200, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(240, 100, 95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(245, 243, 230, 0.85)';
  ctx.beginPath(); ctx.arc(240, 96, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200, 198, 180, 0.7)';
  ctx.beginPath(); ctx.arc(231, 89, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(249, 103, 4, 0, Math.PI * 2); ctx.fill();

  drawRampTrack(ctx, g, t);
  drawRollovers(ctx, g, t);
  drawTargets(ctx, g);
  drawSpinner(ctx, g, t);
  drawBumpers(ctx, g, t);
  drawWalls(ctx, g);
  drawFlippers(ctx, g);
  drawPlunger(ctx, g);
  drawBalls(ctx, g);
  drawTableLabels(ctx, g);
  drawBanners(ctx, g);
  ctx.restore();
}

function drawRampTrack(ctx, g, t) {
  const ramp = g.ramp;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Elevated orbit band.
  ctx.strokeStyle = 'rgba(96, 140, 255, 0.20)';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ramp.path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = ramp.flash > 0 ? `rgba(245, 197, 66, ${0.5 + ramp.flash * 0.5})` : 'rgba(150, 180, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath();
  ramp.path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  // Mouth arch.
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(ramp.mouth.x, ramp.mouth.y, ramp.mouth.r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawRollovers(ctx, g, t) {
  for (const ro of g.rollovers) {
    const pulse = ro.lit ? 1 : 0.55 + 0.25 * Math.sin(t * 3 + ro.x);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = ro.lit ? '#f5c542' : '#2a3468';
    ctx.strokeStyle = ro.lit ? '#ffe9a8' : '#5a68a8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, ro.letter, ro.x, ro.y + 1, 17, ro.lit ? '#1a1430' : '#aebaff', 'bold', 'center');
    ctx.restore();
  }
}

function drawTargets(ctx, g) {
  g.scoring.targets.forEach((up, i) => {
    const s = g.table.targetSpots[i];
    ctx.save();
    ctx.fillStyle = up ? '#ff5d5d' : '#3a2430';
    ctx.strokeStyle = up ? '#ffb3b3' : '#6a3a44';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (up) text(ctx, '◆', s.x, s.y + 1, 13, '#fff', 'bold', 'center');
    ctx.restore();
  });
  text(ctx, 'TARGETS', 406, 350, 12, '#8fa0e0', 'bold', 'center');
}

function drawSpinner(ctx, g, t) {
  const s = g.table.spinnerSpot;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(g.spinnerAngle);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'SPINNER', s.x, s.y + 34, 11, '#8fa0e0', 'bold', 'center');
}

const BUMPER_COLORS = ['#e2603f', '#f2c14e', '#d98a4b'];
function drawBumpers(ctx, g, t) {
  g.bumpers.forEach((b, i) => {
    const glow = Math.max(b.flash, g.shotMode ? 0.55 + 0.35 * Math.sin(t * 4 + i * 2) : 0);
    ctx.save();
    if (glow > 0) {
      const halo = ctx.createRadialGradient(b.x, b.y, b.r * 0.5, b.x, b.y, b.r * 2.1);
      halo.addColorStop(0, BUMPER_COLORS[i] + 'cc');
      halo.addColorStop(1, BUMPER_COLORS[i] + '00');
      ctx.globalAlpha = glow;
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = BUMPER_COLORS[i];
    ctx.strokeStyle = '#fff2cf';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Ring like a planet.
    ctx.strokeStyle = 'rgba(255, 242, 207, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r + 7, (b.r + 7) * 0.32, -0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(b.x - 8, b.y - 9, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, b.name, b.x, b.y + b.r + 15, 11, glow > 0.4 ? '#ffe9a8' : '#8fa0e0', 'bold', 'center');
    ctx.restore();
  });
}

function drawWalls(ctx, g) {
  ctx.save();
  ctx.strokeStyle = '#8fa0e0';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const s of g.table.segments) {
    ctx.strokeStyle = s.kind === 'sling' ? '#f5c542' : s.kind === 'lane' ? '#6a7cc0' : '#8fa0e0';
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
  for (const p of g.table.posts) {
    ctx.fillStyle = '#cdd8ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // The launch lane's curve over the top, drawn as a guide rail.
  ctx.strokeStyle = '#5a68a8';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(468, 335); ctx.quadraticCurveTo(464, 215, 392, 186); ctx.stroke();
  ctx.restore();
}

function drawFlipperShape(ctx, f) {
  const tip = flipperTip(f);
  ctx.save();
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(tip.x, tip.y); ctx.stroke();
  ctx.fillStyle = '#fff2cf';
  ctx.beginPath(); ctx.arc(f.px, f.py, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFlippers(ctx, g) {
  drawFlipperShape(ctx, g.flippers.left);
  drawFlipperShape(ctx, g.flippers.right);
}

function drawPlunger(ctx, g) {
  const s = g.table.plungerSpot;
  ctx.save();
  // Power meter beside the lane.
  const h = 120 * g.plungerPower;
  ctx.fillStyle = '#232c5c';
  ctx.fillRect(466, 640, 8, 120);
  ctx.fillStyle = g.plungerPower > 0.7 ? '#ff5d5d' : '#f5c542';
  ctx.fillRect(466, 640 + (120 - h), 8, h);
  text(ctx, 'POWER', 470, 628, 10, '#8fa0e0', 'bold', 'center');
  // Plunger spring under the waiting ball.
  ctx.strokeStyle = '#8fa0e0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 8, 752); ctx.lineTo(s.x - 8, 768); ctx.lineTo(s.x + 8, 752); ctx.lineTo(s.x + 8, 768); ctx.stroke();
  ctx.restore();
}

function drawBalls(ctx, g) {
  for (const ball of g.balls) {
    if (ball.hidden) continue;
    ctx.save();
    const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r + 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#dfe6f5');
    grad.addColorStop(1, '#8a97b8');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawTableLabels(ctx, g) {
  text(ctx, 'ORBIT RAMP', 105, 255, 12, '#9fb4ff', 'bold', 'center');
  text(ctx, '▲ RAMP', 92, 408, 11, '#f5c542', 'bold', 'center');
  text(ctx, '▼ DRAIN ▼', 240, 762, 12, '#ff7d7d', 'bold', 'center');
  text(ctx, 'MOONSHOT OBSERVATORY', 240, 786, 11, '#5a68a8', 'bold', 'center');
}

function drawBanners(ctx, g) {
  const sc = g.scoring;
  sc.banners.forEach((b, i) => {
    const a = b.t < 0.3 ? b.t / 0.3 : b.t > 1.4 ? Math.max(0, (1.8 - b.t) / 0.4) : 1;
    const y = 400 + i * 82;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowColor = '#f5c542';
    ctx.shadowBlur = 18;
    text(ctx, b.text, 240, y, 30, '#ffe9a8', 'bold', 'center');
    ctx.shadowBlur = 0;
    if (b.sub) text(ctx, b.sub, 240, y + 28, 14, '#dfe6ff', 'bold', 'center');
    ctx.restore();
  });
}

// --- Side HUD ---------------------------------------------------------------

function drawHUD(ctx, g, t) {
  const sc = g.scoring;
  const x0 = 545;
  ctx.save();
  text(ctx, 'MOONSHOT', x0, 58, 46, '#f5f3e6', 'bold', 'left');
  text(ctx, 'P I N B A L L', x0, 98, 24, '#f5c542', 'bold', 'left');
  text(ctx, 'LUNAR OBSERVATORY  •  TABLE 01', x0, 128, 14, '#8fa0e0', 'bold', 'left');

  ctx.strokeStyle = '#2a3468';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, 146); ctx.lineTo(1165, 146); ctx.stroke();

  text(ctx, 'SCORE', x0, 172, 15, '#8fa0e0', 'bold', 'left');
  text(ctx, String(sc.displayScore).padStart(6, '0'), x0, 222, 64, '#ffffff', 'bold', 'left', 'ui-monospace, monospace');
  text(ctx, `BEST  ${String(Math.max(sc.best, sc.score)).padStart(6, '0')}`, x0, 258, 16, '#8fa0e0', 'bold', 'left', 'ui-monospace, monospace');

  // Multiplier chip.
  ctx.fillStyle = sc.multiplier > 1 ? '#f5c542' : '#232c5c';
  roundRect(ctx, x0, 282, 240, 52, 10);
  ctx.fill();
  text(ctx, `MULTIPLIER  x${sc.multiplier}`, x0 + 120, 309, 19, sc.multiplier > 1 ? '#1a1430' : '#aebaff', 'bold', 'center');

  // Balls left.
  text(ctx, 'BALLS', x0, 368, 15, '#8fa0e0', 'bold', 'left');
  for (let i = 0; i < 3; i++) {
    const bx = x0 + 18 + i * 34, by = 396;
    ctx.fillStyle = i < sc.ballsLeft ? '#e8ecf4' : '#2a3468';
    ctx.strokeStyle = i < sc.ballsLeft ? '#ffffff' : '#3d4a86';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text(ctx, sc.ballsLeft <= 0 ? 'GAME OVER' : sc.multiball ? 'MULTIBALL!' : `BALL ${Math.max(1, 4 - sc.ballsLeft)} OF 3`, x0 + 130, 396, 15, sc.multiball ? '#ff9d5c' : '#dfe6ff', 'bold', 'left');

  // M-O-O letters.
  text(ctx, 'MOON LETTERS', x0, 440, 15, '#8fa0e0', 'bold', 'left');
  ['M', 'O', 'O'].forEach((letter, i) => {
    const lit = g.rollovers[i].lit;
    const cx = x0 + 24 + i * 52, cy = 468;
    ctx.fillStyle = lit ? '#f5c542' : '#232c5c';
    ctx.strokeStyle = lit ? '#ffe9a8' : '#3d4a86';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 20, cy - 20, 40, 40, 8);
    ctx.fill(); ctx.stroke();
    text(ctx, letter, cx, cy + 1, 22, lit ? '#1a1430' : '#5a68a8', 'bold', 'center');
  });
  text(ctx, 'Light M-O-O to raise the multiplier.', x0 + 180, 468, 14, '#aebaff', 'bold', 'left');

  // Targets.
  text(ctx, 'TARGETS', x0, 522, 15, '#8fa0e0', 'bold', 'left');
  sc.targets.forEach((up, i) => {
    const cx = x0 + 18 + i * 34, cy = 550;
    ctx.fillStyle = up ? '#ff5d5d' : '#3a2430';
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
  });
  text(ctx, 'Clear all three: +1,500', x0 + 130, 550, 14, '#aebaff', 'bold', 'left');

  // Mission box.
  ctx.fillStyle = '#10163a';
  roundRect(ctx, x0, 586, 620, 92, 12);
  ctx.fill();
  ctx.strokeStyle = '#2a3468';
  ctx.stroke();
  text(ctx, 'MISSION', x0 + 18, 612, 14, '#f5c542', 'bold', 'left');
  text(ctx, 'Ride the ORBIT RAMP for +500. Bumpers pay 100 x multiplier.', x0 + 18, 640, 15, '#dfe6ff', 'bold', 'left');
  text(ctx, '25,000 points earns an EXTRA BALL. Keep the ball alive!', x0 + 18, 664, 15, '#dfe6ff', 'bold', 'left');

  // Controls.
  text(ctx, 'CONTROLS', x0, 712, 14, '#8fa0e0', 'bold', 'left');
  text(ctx, '← / →  or  Z / /   flipper      Hold SPACE then release: launch', x0, 738, 15, '#aebaff', 'bold', 'left');
  text(ctx, 'R restart      M mute      P pause      Mouse: click a side to flip', x0, 762, 15, '#aebaff', 'bold', 'left');
  ctx.restore();
}

function dimTable(ctx) {
  ctx.save();
  ctx.translate(OX, OY);
  ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);
  ctx.restore();
}

function drawTitle(ctx, g) {
  dimTable(ctx);
  ctx.save();
  ctx.translate(OX, OY);
  text(ctx, 'MOONSHOT', 240, 300, 52, '#f5f3e6', 'bold', 'center');
  text(ctx, 'PINBALL', 240, 352, 52, '#f5c542', 'bold', 'center');
  text(ctx, 'A LUNAR OBSERVATORY TABLE', 240, 396, 16, '#aebaff', 'bold', 'center');
  const blink = 0.6 + 0.4 * Math.sin(g.time * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS SPACE OR CLICK TO LAUNCH', 240, 470, 19, '#ffffff', 'bold', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'Light M-O-O  •  Ride the ramp  •  Clear the targets', 240, 510, 15, '#dfe6ff', 'bold', 'center');
  ctx.restore();
}

function drawGameOver(ctx, g) {
  dimTable(ctx);
  const sc = g.scoring;
  ctx.save();
  ctx.translate(OX, OY);
  text(ctx, 'GAME OVER', 240, 280, 48, '#ff7d7d', 'bold', 'center');
  text(ctx, 'FINAL SCORE', 240, 350, 16, '#8fa0e0', 'bold', 'center');
  text(ctx, String(sc.score).padStart(6, '0'), 240, 406, 56, '#ffffff', 'bold', 'center', 'ui-monospace, monospace');
  if (sc.score > 0 && sc.score >= sc.best) {
    text(ctx, '★ NEW BEST ★', 240, 462, 20, '#f5c542', 'bold', 'center');
  }
  text(ctx, 'PRESS R TO PLAY AGAIN', 240, 520, 18, '#ffffff', 'bold', 'center');
  ctx.restore();
}

function drawPaused(ctx) {
  dimTable(ctx);
  ctx.save();
  ctx.translate(OX, OY);
  text(ctx, 'PAUSED', 240, 380, 44, '#ffffff', 'bold', 'center');
  text(ctx, 'Press P to resume', 240, 430, 16, '#aebaff', 'bold', 'center');
  ctx.restore();
}
