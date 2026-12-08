// ramps.js — the orbit ramp and the M-O-O rollover lanes.
// The ramp is a real ride: a fast ball entering the mouth is carried along a
// curved track and dropped back into play at the top right. Rollovers light
// their letter when the ball passes through; all three lit completes a set.

export function createRamp(mouth) {
  // Control points of the orbit track, mouth -> crest -> exit.
  const points = [
    { x: 92, y: 368 }, { x: 62, y: 280 }, { x: 84, y: 182 },
    { x: 158, y: 112 }, { x: 240, y: 88 }, { x: 328, y: 104 },
    { x: 392, y: 158 }, { x: 406, y: 206 },
  ];
  // Catmull-Rom sample into a dense path for smooth riding and drawing.
  const path = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const t2 = t * t, t3 = t2 * t;
      path.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  path.push({ ...points[points.length - 1] });
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  }
  return { mouth, points, path, length, flash: 0 };
}

export function rampPointAt(ramp, t) {
  const idx = Math.max(0, Math.min(ramp.path.length - 1, t * (ramp.path.length - 1)));
  const i = Math.floor(idx);
  const f = idx - i;
  const a = ramp.path[i];
  const b = ramp.path[Math.min(ramp.path.length - 1, i + 1)];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

export function rampTangentAt(ramp, t) {
  const a = rampPointAt(ramp, Math.max(0, t - 0.02));
  const b = rampPointAt(ramp, Math.min(1, t + 0.02));
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}

// A fast, rising ball at the mouth boards the ramp. Returns true on entry.
export function tryEnterRamp(ball, ramp) {
  if (ball.onRamp) return false;
  const d = Math.hypot(ball.x - ramp.mouth.x, ball.y - ramp.mouth.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (d < ramp.mouth.r + 4 && speed > 340 && ball.vy < -40) {
    ball.onRamp = true;
    ball.rampT = 0;
    ramp.flash = 1;
    return true;
  }
  return false;
}

// Drive the ball along the track. Returns 'done' when it drops off the end.
export function updateRamp(ball, ramp, dt) {
  if (!ball.onRamp) return null;
  const speed = 520; // px/s along the track
  ball.rampT += (speed * dt) / ramp.length;
  if (ball.rampT >= 1) {
    ball.onRamp = false;
    ball.rampT = 0;
    const tan = rampTangentAt(ramp, 0.98);
    ball.vx = tan.x * 300;
    ball.vy = Math.max(120, tan.y * 300);
    return 'done';
  }
  const p = rampPointAt(ramp, ball.rampT);
  ball.x = p.x; ball.y = p.y;
  ball.vx = 0; ball.vy = 0;
  return 'riding';
}

export function updateRampFlash(ramp, dt) {
  ramp.flash = Math.max(0, ramp.flash - dt * 2.5);
}

// --- Rollovers ------------------------------------------------------------

export function createRollovers(spots) {
  return spots.map((s) => ({ x: s.x, y: s.y, r: s.r, letter: s.letter, lit: false }));
}

// Returns the letters newly lit this step.
export function checkRollovers(ball, rollovers) {
  const newly = [];
  for (const ro of rollovers) {
    if (!ro.lit && Math.hypot(ball.x - ro.x, ball.y - ro.y) < ro.r + ball.r + 4) {
      ro.lit = true;
      newly.push(ro.letter);
    }
  }
  return newly;
}

export function allRolloversLit(rollovers) {
  return rollovers.every((ro) => ro.lit);
}

export function resetRollovers(rollovers) {
  for (const ro of rollovers) ro.lit = false;
}
