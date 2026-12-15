// Twin Lanterns — browser shell. Owns the canvas, scaling, mouse / touch /
// keyboard input and the animation loop; all rules live in state.js and
// all drawing in draw.js, so the game can be simulated and screenshotted
// headlessly with the very same code.

import { createGame, startLevel, clickStage, useHint, update, PANELS, STAGE_W, STAGE_H } from './state.js';
import { generateScene, PANEL_W, PANEL_H } from './scenes.js';
import { drawGame } from './draw.js';
import { playCue, setMuted, isMuted } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const state = createGame(20261215);
state.preview = generateScene(0, 424242);
state.preview.diffs[0].found = true;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// Letterbox the fixed 1280x800 stage into whatever window we get.
function stageTransform() {
  const scale = Math.min(canvas.width / STAGE_W, canvas.height / STAGE_H);
  return {
    scale,
    ox: (canvas.width - STAGE_W * scale) / 2,
    oy: (canvas.height - STAGE_H * scale) / 2,
  };
}
function toStage(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const { scale, ox, oy } = stageTransform();
  const px = ((clientX - rect.left) / rect.width) * canvas.width;
  const py = ((clientY - rect.top) / rect.height) * canvas.height;
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

function announce() {
  if (state.mode === 'playing') {
    const left = state.scene.diffs.length - state.foundCount;
    status.textContent = `${left} differences left, ${Math.ceil(state.timeLeft)} seconds. ${state.message}`;
  } else if (state.mode === 'menu') {
    status.textContent = 'Twin Lanterns menu. Choose a level.';
  } else {
    status.textContent = state.message || state.mode;
  }
}

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const { x, y } = toStage(event.clientX, event.clientY);
  state.cursor.visible = false;
  clickStage(state, x, y);
  announce();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); state.message = isMuted() ? 'Sound off' : 'Sound on'; state.messageT = 1.4; return; }
  if (state.mode === 'menu') {
    const n = Number.parseInt(key, 10);
    if (n >= 1 && n <= 6 && n <= state.unlocked) startLevel(state, n - 1);
    else if (key === 'enter' || key === ' ') startLevel(state, Math.min(state.unlocked - 1, 5));
    announce();
    return;
  }
  if (key === 'h') { useHint(state); announce(); return; }
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    return;
  }
  if (key === 'r' && (state.mode === 'playing' || state.mode === 'over')) {
    startLevel(state, state.levelIndex, state.seed + state.levelIndex * 7919 + state.mistakes + 1);
    announce();
    return;
  }
  if ((key === 'enter' || key === ' ') && state.mode !== 'playing') {
    // Activate the overlay's main button from the keyboard.
    clickStage(state, 640, 575);
    announce();
    return;
  }
  // Arrow keys move the magnifier over the left picture; Enter marks it.
  const step = event.shiftKey ? 8 : 26;
  const c = state.cursor;
  if (key === 'arrowleft') { c.x = Math.max(0, c.x - step); c.visible = true; }
  else if (key === 'arrowright') { c.x = Math.min(PANEL_W, c.x + step); c.visible = true; }
  else if (key === 'arrowup') { c.y = Math.max(0, c.y - step); c.visible = true; }
  else if (key === 'arrowdown') { c.y = Math.min(PANEL_H, c.y + step); c.visible = true; }
  else if ((key === 'enter' || key === ' ') && state.mode === 'playing') {
    clickStage(state, PANELS[0].x + c.x, PANELS[0].y + c.y);
    announce();
  } else return;
  event.preventDefault();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(state, dt);
  while (state.events.length) playCue(state.events.shift());
  const { scale, ox, oy } = stageTransform();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#100d24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  drawGame(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
