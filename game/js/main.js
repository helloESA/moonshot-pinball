// main.js — Moonshot Pinball boot, game loop and state machine.
// Wires table.js + ball.js + flippers.js + bumpers.js + ramps.js +
// scoring.js + sound.js + input.js + render.js together and nothing else.
// Shot modes (?shot=start|play|ramp|frenzy|end) stage a real render of the
// game for screenshots; they set state, never pixels.

import { buildTable, inPlungerLane, TABLE_W, TABLE_H } from './table.js';
import { createBall, resetBall, stepBall, collideCircle } from './ball.js';
import { createFlippers, updateFlippers, collideFlippers, setFlipper } from './flippers.js';
import { createBumpers, updateBumpers, collideBumpers } from './bumpers.js';
import {
  createRamp, tryEnterRamp, updateRamp, updateRampFlash,
  createRollovers, checkRollovers, allRolloversLit, resetRollovers, rampPointAt,
} from './ramps.js';
import {
  createScoring, addScore, scoreBumper, scoreRamp, scoreSling, scoreSpinner,
  hitTarget, rolloverLit, rolloverSetComplete, armSkillShot, checkSkillShot,
  ballDrained, updateScoring, takeEvents, banner,
} from './scoring.js';
import {
  createSound, ensureAudio, toggleMute,
  playBumper, playFlipper, playRollover, playRamp, playTarget, playSling,
  playSpinner, playLaunch, playDrain, playMultiball, playGameOver, tone,
} from './sound.js';
import { createInput, attachInput } from './input.js';
import { drawGame, CANVAS_W, CANVAS_H } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const table = buildTable();
const scoring = createScoring();
const sound = createSound();
const input = createInput();

const g = {
  table,
  scoring,
  flippers: createFlippers(table.flipperPivots),
  bumpers: createBumpers(table.bumperSpots),
  ramp: createRamp(table.rampMouth),
  rollovers: createRollovers(table.rolloverSpots),
  balls: [],
  state: 'title', // title | serve | playing | draining | paused | gameover
  prevState: 'playing',
  plungerPower: 0,
  plungerCharging: false,
  spinnerAngle: 0,
  spinnerVel: 0,
  drainTimer: 0,
  drainPending: null,
  laneTimer: 0,
  time: 0,
  shotMode: null,
  statusEl: document.getElementById('status'),
};

// Test + debug hook: the playtest reads window.__pinball, never the DOM.
window.__pinball = g;

function serveBall() {
  const ball = createBall(table.plungerSpot.x, table.plungerSpot.y);
  g.balls = [ball];
  scoring.ballsInPlay = 0;
  g.plungerPower = 0;
  g.state = 'serve';
}

function startGame() {
  scoring.score = 0;
  scoring.displayScore = 0;
  scoring.best = Math.max(scoring.best, 0);
  scoring.multiplier = 1;
  scoring.ballsLeft = 3;
  scoring.multiball = false;
  scoring.targets = [true, true, true];
  scoring.extraBallGiven = false;
  scoring.banners = [];
  resetRollovers(g.rollovers);
  for (const b of g.bumpers) { b.flash = 0; b.hits = 0; }
  serveBall();
  updateStatus('Ball 1. Hold Space to charge the plunger, release to launch.');
}

function updateStatus(msg) {
  if (g.statusEl) g.statusEl.textContent = msg;
}

function launchBall(power) {
  const ball = g.balls[0];
  if (!ball || !inPlungerLane(ball)) return;
  ball.vy = -(520 + 880 * power);
  ball.vx = (Math.random() - 0.5) * 24;
  scoring.ballsInPlay = g.balls.length;
  armSkillShot(scoring, power);
  playLaunch(sound);
  g.state = 'playing';
  g.plungerPower = 0;
  updateStatus('Ball in play.');
}

function spawnMultiball() {
  const ball = createBall(240, 150);
  ball.vx = 160;
  ball.vy = 60;
  g.balls.push(ball);
  scoring.ballsInPlay = g.balls.length;
  playMultiball(sound);
}

function onDrain(ball) {
  const idx = g.balls.indexOf(ball);
  if (idx !== -1) g.balls.splice(idx, 1);
  playDrain(sound);
  const result = ballDrained(scoring);
  if (result === 'continue') return;
  g.drainPending = result;
  g.drainTimer = 0.7;
  g.state = 'draining';
}

function finishDrain() {
  if (g.drainPending === 'serve') {
    serveBall();
    updateStatus(`Ball ${4 - scoring.ballsLeft} of 3. Hold Space to launch.`);
  } else if (g.drainPending === 'over') {
    g.state = 'gameover';
    playGameOver(sound);
    updateStatus(`Game over. Final score ${scoring.score}. Press R to play again.`);
  }
  g.drainPending = null;
}

// --- one fixed physics step ----------------------------------------------

const STEP = 1 / 120;

function physicsStep(dt) {
  updateFlippers(g.flippers, dt);
  updateBumpers(g.bumpers, dt);
  updateRampFlash(g.ramp, dt);
  updateScoring(scoring, dt);
  g.spinnerAngle += g.spinnerVel * dt;
  g.spinnerVel *= Math.pow(0.2, dt);

  if (g.state === 'serve' && input.plungerHeld) {
    g.plungerPower = Math.min(1, g.plungerPower + dt / 1.1);
  }

  if (g.state === 'draining') {
    g.drainTimer -= dt;
    if (g.drainTimer <= 0) finishDrain();
  }

  if (g.state !== 'playing' && g.state !== 'serve' && g.state !== 'draining') return;

  for (const ball of [...g.balls]) {
    if (ball.onRamp) {
      updateRamp(ball, g.ramp, dt);
      continue;
    }
    // The top of the launch lane curves left over the table: a rising ball
    // in the lane is steered across the top instead of bouncing back down.
    if (inPlungerLane(ball) && ball.y < 340 && ball.vy < -80) {
      ball.vx = Math.max(-430, ball.vx - 2200 * dt);
    }
    const events = [];
    stepBall(ball, table, dt, events);
    for (const ev of events) {
      if (ev.type === 'sling') {
        scoreSling(scoring);
        ball.vx += ball.x < 240 ? -150 : 150;
        ball.vy -= 190;
        playSling(sound);
      }
    }
    collideFlippers(ball, g.flippers);

    for (const b of collideBumpers(ball, g.bumpers)) {
      scoreBumper(scoring, b);
      playBumper(sound);
    }

    if (tryEnterRamp(ball, g.ramp)) {
      scoreRamp(scoring);
      playRamp(sound);
    }

    for (const letter of checkRollovers(ball, g.rollovers)) {
      rolloverLit(scoring, letter);
      playRollover(sound);
      if (allRolloversLit(g.rollovers)) {
        resetRollovers(g.rollovers);
        if (rolloverSetComplete(scoring)) spawnMultiball();
      }
    }

    table.targetSpots.forEach((spot, i) => {
      if (scoring.targets[i] && collideCircle(ball, spot, 0.55)) {
        hitTarget(scoring, i);
        playTarget(sound);
      }
    });

    const spin = table.spinnerSpot;
    if (Math.hypot(ball.x - spin.x, ball.y - spin.y) < spin.r + ball.r) {
      if (scoring.spinnerCooldown <= 0) {
        scoreSpinner(scoring);
        g.spinnerVel = 14;
        playSpinner(sound);
      }
    }

    checkSkillShot(scoring, ball);

    if (ball.y > table.drainY) onDrain(ball);
  }

  // A weak launch that never leaves the lane rolls back to the plunger
  // instead of stranding the ball at the bottom of the lane.
  if (g.state === 'playing' && g.balls.length > 0 &&
      g.balls.every((b) => inPlungerLane(b) && Math.hypot(b.vx, b.vy) < 40)) {
    g.laneTimer += dt;
    if (g.laneTimer > 0.6) {
      g.laneTimer = 0;
      resetBall(g.balls[0], table.plungerSpot.x, table.plungerSpot.y);
      scoring.skillShotArmed = false;
      g.state = 'serve';
    }
  } else {
    g.laneTimer = 0;
  }

  // Sound + banner events from scoring.
  for (const ev of takeEvents(scoring)) {
    if (ev.type === 'multiball') { /* spawned in rolloverSetComplete */ }
    if (ev.type === 'extraBall') tone(sound, 1046, 0.2, 'triangle', 0.7);
  }
}

// --- input wiring -----------------------------------------------------------

function maybeStart() {
  if (g.state === 'title') startGame();
  else if (g.state === 'gameover') startGame();
}

attachInput(input, canvas, {
  onFirstGesture: () => ensureAudio(sound),
  onFlipper: (side, pressed) => {
    if (g.state === 'title' || g.state === 'gameover') { if (pressed) maybeStart(); return; }
    const before = g.flippers[side].pressed;
    setFlipper(g.flippers, side, pressed);
    if (pressed && !before) playFlipper(sound);
  },
  onPlunger: (held) => {
    if (g.state === 'title' || g.state === 'gameover') { if (held) maybeStart(); return; }
    if (g.state !== 'serve') return;
    g.plungerCharging = held;
    if (!held && input.plungerJustReleased) {
      input.plungerJustReleased = false;
      launchBall(g.plungerPower);
    }
  },
  onRestart: () => startGame(),
  onMute: () => {
    const muted = toggleMute(sound);
    updateStatus(muted ? 'Sound off.' : 'Sound on.');
  },
  onPause: () => {
    if (g.state === 'playing' || g.state === 'serve') {
      g.prevState = g.state;
      g.state = 'paused';
    } else if (g.state === 'paused') {
      g.state = g.prevState;
    }
  },
  onStart: () => maybeStart(),
});

// Plunger release also comes through keyup; poll the flag each frame so a
// mouse release and a key release both launch.
function pollPlungerRelease() {
  if (input.plungerJustReleased && g.state === 'serve' && !input.plungerHeld) {
    input.plungerJustReleased = false;
    launchBall(g.plungerPower);
  }
}

// --- shot modes (screenshots stage a real render) ---------------------------

function applyShotMode() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  g.shotMode = shot;
  const sc = scoring;
  if (shot === 'start') {
    g.state = 'title';
    g.balls = [createBall(table.plungerSpot.x, table.plungerSpot.y)];
    for (const b of g.bumpers) b.flash = 0.8;
  } else if (shot === 'play') {
    g.state = 'playing';
    sc.score = 12450; sc.displayScore = 12450; sc.multiplier = 3;
    sc.ballsLeft = 3;
    g.rollovers[0].lit = true;
    sc.targets = [true, false, true];
    const ball = createBall(300, 250);
    ball.vx = -280; ball.vy = -420;
    g.balls = [ball];
    sc.ballsInPlay = 1;
    for (const b of g.bumpers) b.flash = 1;
  } else if (shot === 'ramp') {
    g.state = 'playing';
    sc.score = 8200; sc.displayScore = 8200; sc.multiplier = 2;
    sc.ballsLeft = 3;
    const ball = createBall(92, 368);
    ball.onRamp = true;
    ball.rampT = 0.25;
    const p = rampPointAt(g.ramp, 0.25);
    ball.x = p.x; ball.y = p.y;
    g.balls = [ball];
    sc.ballsInPlay = 1;
    g.ramp.flash = 1;
    banner(sc, 'RAMP +500', 'Orbit complete — nice shot');
    sc.banners[0].t = 0.2;
  } else if (shot === 'frenzy') {
    g.state = 'playing';
    sc.score = 45300; sc.displayScore = 45300; sc.multiplier = 5;
    sc.ballsLeft = 2; sc.multiball = true; sc.extraBallGiven = true;
    for (const ro of g.rollovers) ro.lit = true;
    sc.targets = [false, false, false];
    const b1 = createBall(240, 260); b1.vx = 300; b1.vy = -200;
    const b2 = createBall(340, 430); b2.vx = -220; b2.vy = 300;
    g.balls = [b1, b2];
    sc.ballsInPlay = 2;
    for (const b of g.bumpers) b.flash = 1;
    banner(sc, 'MULTIBALL!', 'M-O-O at x5 — two balls in play');
    sc.banners[0].t = 0.3;
  } else if (shot === 'end') {
    g.state = 'gameover';
    sc.score = 45300; sc.displayScore = 45300; sc.best = 45300;
    sc.ballsLeft = 0;
    g.balls = [];
  }
}

// --- main loop ---------------------------------------------------------------

applyShotMode();
if (!g.shotMode) {
  g.balls = [createBall(table.plungerSpot.x, table.plungerSpot.y)];
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.time += dt;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 10) {
    physicsStep(STEP);
    acc -= STEP;
    n++;
  }
  if (n === 10) acc = 0;
  pollPlungerRelease();
  drawGame(ctx, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
