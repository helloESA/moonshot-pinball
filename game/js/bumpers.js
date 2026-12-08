// bumpers.js — the three pop bumpers (planets). A hit kicks the ball away
// hard, lights the bumper, and pays 100 x multiplier (scoring.js prices it).

export function createBumpers(spots) {
  return spots.map((s) => ({
    x: s.x, y: s.y, r: s.r, name: s.name,
    flash: 0, hits: 0,
  }));
}

const KICK = 560;

export function updateBumpers(bumpers, dt) {
  for (const b of bumpers) b.flash = Math.max(0, b.flash - dt * 4);
}

// Returns the bumpers the ball hit this step (usually zero or one).
export function collideBumpers(ball, bumpers) {
  const hit = [];
  for (const b of bumpers) {
    const dx = ball.x - b.x, dy = ball.y - b.y;
    const dist = Math.hypot(dx, dy);
    const min = ball.r + b.r;
    if (dist >= min || dist < 0.001) continue;
    const nx = dx / dist, ny = dy / dist;
    ball.x = b.x + nx * min;
    ball.y = b.y + ny * min;
    // Kill the incoming velocity along the normal, then kick away from the
    // bumper so the ball always leaves with real speed.
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) { ball.vx -= vn * nx; ball.vy -= vn * ny; }
    ball.vx += nx * KICK;
    ball.vy += ny * KICK;
    b.flash = 1;
    b.hits += 1;
    hit.push(b);
  }
  return hit;
}
