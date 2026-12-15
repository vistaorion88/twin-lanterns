// Twin Lanterns — game state and rules. Pure logic, no DOM: the browser
// shell (main.js), the screenshot tool and the Node grader simulation in
// main.ts all drive this same state machine.

import { LEVELS, PANEL_W, PANEL_H, generateScene, diffAt } from './scenes.js';

// Panel placement on the 1280x800 stage. The two framed pictures sit side
// by side under the HUD; clicks map back into panel space here.
export const STAGE_W = 1280;
export const STAGE_H = 800;
export const PANELS = [
  { x: 36, y: 168 },
  { x: 1280 - 36 - PANEL_W, y: 168 },
];
export const BUTTONS = {
  hint: { x: 952, y: 104, w: 128, h: 44, label: 'Hint (H)' },
  pause: { x: 1092, y: 104, w: 70, h: 44, label: 'Pause' },
  restart: { x: 1172, y: 104, w: 72, h: 44, label: 'Retry' },
};

export function createGame(seed = 20261215) {
  return {
    seed,
    mode: 'menu', // menu | playing | paused | clear | over | victory
    levelIndex: 0,
    scene: null,
    score: 0,
    levelScore: 0,
    streak: 0,
    bestStreak: 0,
    mistakes: 0,
    hintsLeft: 0,
    hintsUsed: 0,
    timeLeft: 0,
    elapsed: 0,
    foundCount: 0,
    stars: {}, // levelIndex -> 1..3, best kept
    unlocked: 1,
    message: '',
    messageT: 0,
    marks: [], // misclick X markers {panel,x,y,t}
    rings: [], // fresh-find pulse rings {x,y,t}
    hintPulse: null, // {x,y,t}
    cursor: { x: PANEL_W / 2, y: PANEL_H / 2, visible: false },
    events: [], // sound cues for the shell: 'find' | 'miss' | 'hint' | 'clear' | 'over' | 'tick'
    lastWholeSecond: -1,
  };
}

export function startLevel(state, levelIndex, seed = state.seed + levelIndex * 7919) {
  state.levelIndex = levelIndex;
  state.scene = generateScene(levelIndex, seed);
  state.mode = 'playing';
  state.timeLeft = LEVELS[levelIndex].time;
  state.elapsed = 0;
  state.hintsLeft = LEVELS[levelIndex].hints;
  state.hintsUsed = 0;
  state.mistakes = 0;
  state.streak = 0;
  state.levelScore = 0;
  state.foundCount = 0;
  state.marks = [];
  state.rings = [];
  state.hintPulse = null;
  state.message = `Find ${LEVELS[levelIndex].diffs} differences`;
  state.messageT = 2.4;
  state.lastWholeSecond = Math.ceil(state.timeLeft);
  return state;
}

export function remaining(state) {
  return state.scene ? state.scene.diffs.length - state.foundCount : 0;
}

function starsFor(state) {
  const level = LEVELS[state.levelIndex];
  const timeFrac = state.timeLeft / level.time;
  if (state.mistakes === 0 && state.hintsUsed === 0 && timeFrac > 0.25) return 3;
  if (state.mistakes <= 3 && timeFrac > 0.1) return 2;
  return 1;
}

function finishLevel(state) {
  const level = LEVELS[state.levelIndex];
  const timeBonus = Math.round(state.timeLeft) * 10;
  const cleanBonus = state.mistakes === 0 ? 250 : 0;
  state.levelScore += timeBonus + cleanBonus;
  state.score += state.levelScore;
  const stars = starsFor(state);
  state.stars[state.levelIndex] = Math.max(state.stars[state.levelIndex] || 0, stars);
  state.unlocked = Math.max(state.unlocked, Math.min(LEVELS.length, state.levelIndex + 2));
  state.lastResult = {
    level: level.name, stars, timeBonus, cleanBonus,
    mistakes: state.mistakes, hintsUsed: state.hintsUsed,
    secondsLeft: Math.ceil(state.timeLeft), levelScore: state.levelScore,
  };
  state.mode = state.levelIndex === LEVELS.length - 1 ? 'victory' : 'clear';
  state.events.push('clear');
}

// A click in stage coordinates. Returns what happened so callers (and the
// grader simulation) can log it: 'find' | 'miss' | 'button' | 'ignored'.
export function clickStage(state, sx, sy) {
  if (state.mode === 'menu') {
    // Level cards on the menu: six cards in a row.
    for (let i = 0; i < LEVELS.length; i++) {
      const card = levelCard(i);
      if (sx >= card.x && sx <= card.x + card.w && sy >= card.y && sy <= card.y + card.h) {
        if (i < state.unlocked) { startLevel(state, i); return 'button'; }
        state.message = 'Finish the level before this one to unlock it';
        state.messageT = 2;
        return 'ignored';
      }
    }
    return 'ignored';
  }
  if (state.mode === 'clear' || state.mode === 'victory' || state.mode === 'over') {
    const b = overlayButton(state.mode);
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
      if (state.mode === 'clear') startLevel(state, state.levelIndex + 1);
      else if (state.mode === 'over') startLevel(state, state.levelIndex, state.seed + state.levelIndex * 7919 + Math.floor(state.score));
      else { state.mode = 'menu'; }
      return 'button';
    }
    const m = menuButton();
    if (sx >= m.x && sx <= m.x + m.w && sy >= m.y && sy <= m.y + m.h) { state.mode = 'menu'; return 'button'; }
    return 'ignored';
  }
  if (state.mode === 'paused') {
    state.mode = 'playing';
    return 'button';
  }
  if (state.mode !== 'playing') return 'ignored';

  for (const [name, b] of Object.entries(BUTTONS)) {
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
      if (name === 'hint') useHint(state);
      else if (name === 'pause') state.mode = 'paused';
      else startLevel(state, state.levelIndex, state.seed + state.levelIndex * 7919 + state.mistakes + 1);
      return 'button';
    }
  }

  for (let p = 0; p < 2; p++) {
    const panel = PANELS[p];
    const x = sx - panel.x;
    const y = sy - panel.y;
    if (x < 0 || y < 0 || x > PANEL_W || y > PANEL_H) continue;
    const diff = diffAt(state.scene, x, y);
    if (diff) {
      diff.found = true;
      state.foundCount++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      const gained = 100 + Math.min(100, (state.streak - 1) * 25);
      state.levelScore += gained;
      state.rings.push({ x: diff.x, y: diff.y, t: 0 });
      state.message = `${diff.label}  +${gained}`;
      state.messageT = 2.2;
      state.events.push('find');
      if (remaining(state) === 0) finishLevel(state);
      return 'find';
    }
    // A miss costs five seconds and breaks the streak — looking carefully
    // beats clicking everywhere.
    state.mistakes++;
    state.streak = 0;
    state.timeLeft = Math.max(0, state.timeLeft - 5);
    state.marks.push({ panel: p, x, y, t: 0 });
    state.message = 'Not there — minus 5 seconds';
    state.messageT = 1.6;
    state.events.push('miss');
    if (state.timeLeft <= 0) gameOver(state);
    return 'miss';
  }
  return 'ignored';
}

export function useHint(state) {
  if (state.mode !== 'playing' || state.hintsLeft <= 0) return false;
  const open = state.scene.diffs.filter((d) => !d.found);
  if (!open.length) return false;
  // Hint the difference nearest the middle of the picture first: helpful,
  // but it only pulses a wide ring — you still have to spot the change.
  const diff = open.sort((a, b) =>
    Math.hypot(a.x - PANEL_W / 2, a.y - PANEL_H / 2)
    - Math.hypot(b.x - PANEL_W / 2, b.y - PANEL_H / 2))[0];
  state.hintsLeft--;
  state.hintsUsed++;
  state.levelScore = Math.max(0, state.levelScore - 50);
  state.hintPulse = { x: diff.x, y: diff.y, t: 0 };
  state.message = 'A ring pulses around one difference (−50)';
  state.messageT = 2;
  state.events.push('hint');
  return true;
}

function gameOver(state) {
  state.mode = 'over';
  state.lastResult = {
    level: LEVELS[state.levelIndex].name, stars: 0,
    found: state.foundCount, total: state.scene.diffs.length,
    mistakes: state.mistakes,
  };
  state.events.push('over');
}

export function update(state, dt) {
  state.messageT = Math.max(0, state.messageT - dt);
  for (const m of state.marks) m.t += dt;
  state.marks = state.marks.filter((m) => m.t < 0.9);
  for (const r of state.rings) r.t += dt;
  state.rings = state.rings.filter((r) => r.t < 0.8);
  if (state.hintPulse) {
    state.hintPulse.t += dt;
    if (state.hintPulse.t > 2.4) state.hintPulse = null;
  }
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  const whole = Math.ceil(state.timeLeft);
  if (whole !== state.lastWholeSecond) {
    state.lastWholeSecond = whole;
    if (whole <= 10 && whole > 0) state.events.push('tick');
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    gameOver(state);
  }
}

// Shared layout helpers so drawing and clicking agree exactly.
export function levelCard(i) {
  return { x: 92 + i * 188, y: 470, w: 168, h: 150 };
}
export function overlayButton(mode) {
  return { x: 490, y: 548, w: 300, h: 54, label: mode === 'clear' ? 'Next picture →' : mode === 'over' ? 'Try again' : 'Back to menu' };
}
export function menuButton() {
  return { x: 550, y: 614, w: 180, h: 42, label: 'Menu' };
}
export function totalStars(state) {
  return Object.values(state.stars).reduce((a, b) => a + b, 0);
}
