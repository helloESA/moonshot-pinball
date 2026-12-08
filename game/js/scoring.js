// scoring.js — score, multiplier, balls, targets, multiball and game over.
// One job only: the rules of the table. It never touches the canvas or the
// ball; main.js feeds it events and reads its state to draw.

export function createScoring() {
  return {
    score: 0,
    displayScore: 0,
    best: 0,
    multiplier: 1,
    ballsLeft: 3,        // balls still to serve, including the one in play
    ballsInPlay: 0,
    multiball: false,
    targets: [true, true, true], // true = still standing
    spinnerCooldown: 0,
    extraBallAt: 25000,  // next score milestone that awards a ball
    extraBallGiven: false,
    skillShotArmed: false,
    skillShotDone: false,
    launchPower: 0,
    banners: [],         // {text, sub, t}
    events: [],          // one-frame notices for sound.js / render.js
  };
}

export function banner(sc, text, sub = '') {
  sc.banners.push({ text, sub, t: 0 });
  if (sc.banners.length > 2) sc.banners.shift();
}

export function addScore(sc, base, label) {
  const pts = base * sc.multiplier;
  sc.score += pts;
  if (label) sc.events.push({ type: 'score', label, pts });
  if (!sc.extraBallGiven && sc.score >= sc.extraBallAt) {
    sc.extraBallGiven = true;
    sc.ballsLeft += 1;
    banner(sc, 'EXTRA BALL', '25,000 points — one more ball');
    sc.events.push({ type: 'extraBall' });
  }
  return pts;
}

export function scoreBumper(sc, bumper) {
  addScore(sc, 100, 'BUMPER +100');
  sc.events.push({ type: 'bumper', name: bumper.name });
}

export function scoreRamp(sc) {
  addScore(sc, 500, 'RAMP +500');
  banner(sc, 'RAMP +500', 'Orbit complete — nice shot');
  sc.events.push({ type: 'ramp' });
}

export function scoreSling(sc) {
  addScore(sc, 50, 'SLING +50');
}

export function scoreSpinner(sc) {
  if (sc.spinnerCooldown > 0) return;
  sc.spinnerCooldown = 0.25;
  addScore(sc, 50, 'SPINNER +50');
  sc.events.push({ type: 'spinner' });
}

// A target goes down; clearing all three pays 1,500 and resets the bank.
export function hitTarget(sc, index) {
  if (!sc.targets[index]) return;
  sc.targets[index] = false;
  addScore(sc, 250, 'TARGET +250');
  sc.events.push({ type: 'target', index });
  if (sc.targets.every((t) => !t)) {
    sc.targets = [true, true, true];
    addScore(sc, 1500, 'TARGETS CLEAR +1500');
    banner(sc, 'TARGETS CLEAR', '+1,500 — the bank resets');
  }
}

// A rollover letter lit. A full M-O-O set raises the multiplier; a set
// completed while the multiplier is already maxed starts multiball instead.
export function rolloverLit(sc, letter) {
  addScore(sc, 150, `ROLLOVER ${letter} +150`);
  sc.events.push({ type: 'rollover', letter });
}

export function rolloverSetComplete(sc) {
  if (sc.multiplier < 5) {
    sc.multiplier += 1;
    addScore(sc, 1000, 'M-O-O +1000');
    banner(sc, `MULTIPLIER x${sc.multiplier}`, 'M-O-O complete');
    sc.events.push({ type: 'multiplier', value: sc.multiplier });
  } else if (!sc.multiball) {
    sc.multiball = true;
    addScore(sc, 1000, 'M-O-O +1000');
    banner(sc, 'MULTIBALL!', 'M-O-O at x5 — two balls in play');
    sc.events.push({ type: 'multiball' });
    return true; // caller spawns the second ball
  }
  return false;
}

export function armSkillShot(sc, power) {
  sc.skillShotArmed = true;
  sc.skillShotDone = false;
  sc.launchPower = power;
}

export function checkSkillShot(sc, ball) {
  if (!sc.skillShotArmed || sc.skillShotDone) return;
  if (ball.y < 160 && sc.launchPower >= 0.7) {
    sc.skillShotDone = true;
    addScore(sc, 1000, 'SKILL SHOT +1000');
    banner(sc, 'SKILL SHOT', '+1,000 — perfect launch');
  } else if (ball.y > 400) {
    sc.skillShotArmed = false; // the shot is spent once the ball drops low
  }
}

// A ball drained. Returns 'continue' (another ball in play / to serve),
// 'serve' (serve the next ball) or 'over' (no balls left).
export function ballDrained(sc) {
  sc.ballsInPlay = Math.max(0, sc.ballsInPlay - 1);
  if (sc.ballsInPlay > 0) return 'continue';
  sc.multiball = false;
  sc.ballsLeft -= 1;
  if (sc.ballsLeft <= 0) {
    if (sc.score > sc.best) sc.best = sc.score;
    return 'over';
  }
  return 'serve';
}

export function updateScoring(sc, dt) {
  sc.spinnerCooldown = Math.max(0, sc.spinnerCooldown - dt);
  for (const b of sc.banners) b.t += dt;
  sc.banners = sc.banners.filter((b) => b.t < 1.8);
  // Score counts up toward the real total for a lively HUD.
  const diff = sc.score - sc.displayScore;
  if (diff !== 0) {
    const step = Math.max(1, Math.ceil(Math.abs(diff) * dt * 8)) * Math.sign(diff);
    sc.displayScore += step;
    if ((step > 0 && sc.displayScore > sc.score) || (step < 0 && sc.displayScore < sc.score)) {
      sc.displayScore = sc.score;
    }
  }
}

export function takeEvents(sc) {
  const ev = sc.events;
  sc.events = [];
  return ev;
}
