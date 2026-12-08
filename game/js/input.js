// input.js — keyboard and mouse for Moonshot Pinball.
// Left flipper: ArrowLeft or Z. Right flipper: ArrowRight or Slash.
// Plunger: hold Space or ArrowDown, release to launch (mouse: hold on the
// right lane, release to launch). R restarts, M mutes, P pauses.

export function createInput() {
  return {
    leftFlipper: false,
    rightFlipper: false,
    plungerHeld: false,
    plungerJustReleased: false,
    restartPressed: false,
    mutePressed: false,
    pausePressed: false,
    anyPressed: false,
    mouseX: 0,
    mouseY: 0,
  };
}

export function attachInput(input, canvas, callbacks) {
  const onDown = (e) => {
    if (e.repeat) return;
    ensureAudioSafe();
    input.anyPressed = true;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        input.leftFlipper = true; callbacks.onFlipper('left', true); break;
      case 'ArrowRight':
      case 'Slash':
        input.rightFlipper = true; callbacks.onFlipper('right', true); break;
      case 'Space':
      case 'ArrowDown':
        input.plungerHeld = true; callbacks.onPlunger(true); e.preventDefault(); break;
      case 'KeyR': input.restartPressed = true; callbacks.onRestart(); break;
      case 'KeyM': input.mutePressed = true; callbacks.onMute(); break;
      case 'KeyP': input.pausePressed = true; callbacks.onPause(); break;
      case 'Enter': callbacks.onStart(); break;
      default: break;
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') e.preventDefault();
  };
  const onUp = (e) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        input.leftFlipper = false; callbacks.onFlipper('left', false); break;
      case 'ArrowRight':
      case 'Slash':
        input.rightFlipper = false; callbacks.onFlipper('right', false); break;
      case 'Space':
      case 'ArrowDown':
        if (input.plungerHeld) input.plungerJustReleased = true;
        input.plungerHeld = false; callbacks.onPlunger(false); break;
      default: break;
    }
  };
  function ensureAudioSafe() { if (callbacks.onFirstGesture) callbacks.onFirstGesture(); }

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);

  // Mouse: left half flips left, right half flips right; holding on the
  // plunger lane charges the plunger, releasing launches.
  canvas.addEventListener('mousedown', (e) => {
    ensureAudioSafe();
    input.anyPressed = true;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseX = x; input.mouseY = y;
    if (x > 460 && x < 530 && y > 500) {
      input.plungerHeld = true; callbacks.onPlunger(true);
    } else if (x < canvas.width / 2) {
      input.leftFlipper = true; callbacks.onFlipper('left', true);
    } else {
      input.rightFlipper = true; callbacks.onFlipper('right', true);
    }
  });
  window.addEventListener('mouseup', () => {
    if (input.plungerHeld) input.plungerJustReleased = true;
    input.plungerHeld = false; callbacks.onPlunger(false);
    if (input.leftFlipper) { input.leftFlipper = false; callbacks.onFlipper('left', false); }
    if (input.rightFlipper) { input.rightFlipper = false; callbacks.onFlipper('right', false); }
  });
}
