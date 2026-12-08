// table.js — the Moonshot table: every wall, lane, post and target position.
// One job only: geometry. Physics lives in ball.js / flippers.js, scoring in
// scoring.js, drawing in render.js. All coordinates are table space: 480 x 800.

export const TABLE_W = 480;
export const TABLE_H = 800;
export const BALL_R = 11;
export const GRAVITY = 1500;
export const FLIPPER_LEN = 62;

// A wall segment: {x1,y1,x2,y2,rest,kind}. kind is 'wall', 'sling' or 'lane'.
// A post: {x,y,r,kind} — a small solid circle the ball bounces off.
export function buildTable() {
  const segments = [];
  const posts = [];
  const seg = (x1, y1, x2, y2, rest = 0.35, kind = 'wall') =>
    segments.push({ x1, y1, x2, y2, rest, kind });

  // Top arc: centre (240,250), radius 232, upper semicircle, cut into chords.
  const cx = 240, cy = 250, r = 232;
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const a1 = Math.PI + (i / steps) * Math.PI;
    const a2 = Math.PI + ((i + 1) / steps) * Math.PI;
    seg(cx + r * Math.cos(a1), cy + r * Math.sin(a1),
        cx + r * Math.cos(a2), cy + r * Math.sin(a2), 0.4, 'wall');
  }

  // Side walls, down to the outlane funnels.
  seg(8, 250, 8, 600, 0.35, 'wall');
  seg(472, 250, 472, 600, 0.35, 'wall');

  // Plunger lane: inner wall runs from y=320 to the floor, so a ball in the
  // lane can only leave over the top, never sideways into the drain. The top
  // of the lane curves left into the playfield (see the curve force in
  // main.js): a rising ball is steered across the top instead of bouncing
  // straight back down off the arc.
  seg(438, 320, 438, 760, 0.35, 'lane');
  seg(438, 772, 472, 772, 0.3, 'lane');

  // Outlane dividers: left channel drains past the flipper, right channel too.
  seg(78, 585, 118, 668, 0.4, 'wall');
  seg(402, 585, 362, 668, 0.4, 'wall');
  // Inlane guides, feeding the ball onto each flipper.
  seg(118, 668, 158, 692, 0.4, 'wall');
  seg(362, 668, 322, 692, 0.4, 'wall');

  // Slingshots: the angled faces just above each flipper. They kick (see
  // flippers.js) and pay 50 points (see scoring.js).
  seg(96, 596, 168, 668, 0.55, 'sling');
  seg(384, 596, 312, 668, 0.55, 'sling');

  posts.push({ x: 78, y: 585, r: 7, kind: 'post' });
  posts.push({ x: 402, y: 585, r: 7, kind: 'post' });
  posts.push({ x: 240, y: 560, r: 6, kind: 'post' });

  return {
    segments,
    posts,
    // Pop bumpers: three planets in a triangle near the top.
    bumperSpots: [
      { x: 170, y: 300, r: 26, name: 'MARS' },
      { x: 310, y: 300, r: 26, name: 'VENUS' },
      { x: 240, y: 212, r: 26, name: 'JUPITER' },
    ],
    // Rollover lanes spelling M-O-O across the top.
    rolloverSpots: [
      { x: 150, y: 140, r: 14, letter: 'M' },
      { x: 240, y: 142, r: 14, letter: 'O' },
      { x: 330, y: 140, r: 14, letter: 'O' },
    ],
    // Drop targets on the right, just left of the plunger lane.
    targetSpots: [
      { x: 406, y: 392, r: 13 },
      { x: 406, y: 432, r: 13 },
      { x: 406, y: 472, r: 13 },
    ],
    // Spinner in the middle of the table.
    spinnerSpot: { x: 240, y: 470, r: 20 },
    // The ramp mouth: the ball enters here, rides the orbit track, and drops
    // out near the targets. See ramps.js for the path itself.
    rampMouth: { x: 92, y: 368, r: 24 },
    // Flipper pivots.
    flipperPivots: { left: { x: 168, y: 700 }, right: { x: 312, y: 700 } },
    // Where a fresh ball waits for the plunger.
    plungerSpot: { x: 455, y: 735 },
    // Below this line a ball is gone for good.
    drainY: 775,
  };
}

// Is the ball inside the plunger lane (right of the lane wall)?
export function inPlungerLane(ball) {
  return ball.x > 442 && ball.y > 170;
}
