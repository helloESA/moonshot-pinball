// ball.js — the ball itself: gravity, motion, and collisions against walls
// and posts. It returns events; scoring and sound decide what they are worth.

import { BALL_R, GRAVITY } from './table.js';

export function createBall(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: BALL_R,
    onRamp: false, rampT: 0,
    stuckTime: 0, spin: 0,
  };
}

export function resetBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0;
  ball.onRamp = false; ball.rampT = 0; ball.stuckTime = 0;
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py).
export function closestOnSegment(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - s.x1) * dx + (py - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: s.x1 + dx * t, y: s.y1 + dy * t, t };
}

// Push the ball out of a solid segment and bounce it. Returns true on a hit.
export function collideSegment(ball, s, pointVel) {
  const c = closestOnSegment(ball.x, ball.y, s);
  let nx = ball.x - c.x, ny = ball.y - c.y;
  let dist = Math.hypot(nx, ny);
  if (dist >= ball.r) return false;
  if (dist < 0.001) { nx = -(s.y2 - s.y1); ny = s.x2 - s.x1; dist = Math.hypot(nx, ny); }
  nx /= dist; ny /= dist;
  ball.x = c.x + nx * ball.r;
  ball.y = c.y + ny * ball.r;
  const pvx = pointVel ? pointVel.x : 0;
  const pvy = pointVel ? pointVel.y : 0;
  const rvx = ball.vx - pvx, rvy = ball.vy - pvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = s.rest ?? 0.35;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

// Push the ball out of a solid circle and bounce it. Returns true on a hit.
export function collideCircle(ball, c, rest = 0.4) {
  let nx = ball.x - c.x, ny = ball.y - c.y;
  let dist = Math.hypot(nx, ny);
  const min = ball.r + c.r;
  if (dist >= min) return false;
  if (dist < 0.001) { nx = 0; ny = -1; dist = 1; }
  nx /= dist; ny /= dist;
  ball.x = c.x + nx * min;
  ball.y = c.y + ny * min;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

const MAX_SPEED = 1500;

// One fixed physics step. `events` collects {type, ...} for main.js to score.
export function stepBall(ball, table, dt, events) {
  if (ball.onRamp) return; // ramps.js drives the ball while it rides the ramp.
  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_SPEED) {
    ball.vx = (ball.vx / speed) * MAX_SPEED;
    ball.vy = (ball.vy / speed) * MAX_SPEED;
  }
  for (const s of table.segments) {
    if (collideSegment(ball, s)) {
      if (s.kind === 'sling') events.push({ type: 'sling', x: ball.x, y: ball.y });
    }
  }
  for (const p of table.posts) collideCircle(ball, p, 0.5);
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (speed < 8 && ball.y < 700) {
    ball.stuckTime += dt;
    if (ball.stuckTime > 3) {
      ball.vx += (Math.random() - 0.5) * 120;
      ball.vy -= 140;
      ball.stuckTime = 0;
    }
  } else {
    ball.stuckTime = 0;
  }
}
