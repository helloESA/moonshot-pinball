// flippers.js — the two lower flippers: their swing, their snap, and the
// moving-segment collision that throws the ball back up the table.

import { FLIPPER_LEN } from './table.js';
import { collideSegment } from './ball.js';

const REST_LEFT = 32 * Math.PI / 180;    // tip down, pointing in
const ACTIVE_LEFT = -28 * Math.PI / 180; // tip up, flipped
const REST_RIGHT = Math.PI - REST_LEFT;
const ACTIVE_RIGHT = Math.PI - ACTIVE_LEFT;
const FLIP_SPEED = 26;  // rad/s snapping up
const DROP_SPEED = 13;  // rad/s falling back

export function createFlippers(pivots) {
  return {
    left: { px: pivots.left.x, py: pivots.left.y, angle: REST_LEFT, omega: 0, pressed: false },
    right: { px: pivots.right.x, py: pivots.right.y, angle: REST_RIGHT, omega: 0, pressed: false },
  };
}

export function flipperTip(f) {
  return {
    x: f.px + FLIPPER_LEN * Math.cos(f.angle),
    y: f.py + FLIPPER_LEN * Math.sin(f.angle),
  };
}

export function flipperSegment(f) {
  const tip = flipperTip(f);
  return { x1: f.px, y1: f.py, x2: tip.x, y2: tip.y, rest: 0.25, kind: 'flipper' };
}

function updateOne(f, rest, active, dt) {
  const target = f.pressed ? active : rest;
  const speed = f.pressed ? FLIP_SPEED : DROP_SPEED;
  const before = f.angle;
  const diff = target - f.angle;
  const step = Math.max(-speed * dt, Math.min(speed * dt, diff));
  f.angle += step;
  f.omega = dt > 0 ? step / dt : 0;
  return f.angle - before;
}

export function updateFlippers(flippers, dt) {
  updateOne(flippers.left, REST_LEFT, ACTIVE_LEFT, dt);
  updateOne(flippers.right, REST_RIGHT, ACTIVE_RIGHT, dt);
}

// Collide the ball with both flippers. A flipper in motion adds its own
// tip velocity to the ball, which is what makes a flip feel like a snap.
export function collideFlippers(ball, flippers) {
  let hit = false;
  for (const f of [flippers.left, flippers.right]) {
    const seg = flipperSegment(f);
    // Velocity of the contact point: omega cross radius, at the segment's
    // middle (a fair average along the flipper).
    const mx = (seg.x1 + seg.x2) / 2 - f.px;
    const my = (seg.y1 + seg.y2) / 2 - f.py;
    const pv = { x: -f.omega * my, y: f.omega * mx };
    if (collideSegment(ball, seg, pv)) hit = true;
  }
  return hit;
}

export function setFlipper(flippers, side, pressed) {
  flippers[side].pressed = pressed;
}
