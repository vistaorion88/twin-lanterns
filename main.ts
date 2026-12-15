// Twin Lanterns — entrypoint (Node 22, standard library only).
//
// Two jobs:
//  1. Prove the game works, deterministically: generate every level from
//     fixed seeds, check each picture pair really holds the promised
//     number of well-separated differences, then play each level to a win
//     by clicking difference centres through the real state machine, plus
//     a miss and a timeout. The action log below is identical on every run.
//  2. Hand the game in: copy game/ and screenshots/ beside this file to
//     /output (MAKEFUN_OUTPUT_DIR outside the grader) and write
//     /output/dossier.json with the vendored make.fun library.
//
// Play it:  node serve.ts   then open http://localhost:8080
// Or open game/index.html in a desktop browser — fully offline.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
// @ts-ignore - plain JS game modules, shared with the browser build
import { LEVELS, generateScene, diffAt } from './game/src/scenes.js';
// @ts-ignore - plain JS game modules, shared with the browser build
import { createGame, startLevel, clickStage, useHint, update, PANELS, remaining } from './game/src/state.js';

const log: string[] = [];
const say = (line: string) => { log.push(line); console.log(line); };

// ---- 1. deterministic verification + playthrough -----------------------
say('Twin Lanterns — seeded verification');
let totalDiffs = 0;
let minSpacing = Infinity;
const kindCounts: Record<string, number> = {};
for (let level = 0; level < LEVELS.length; level++) {
  for (let seed = 1; seed <= 120; seed++) {
    const scene = generateScene(level, seed * 131 + level);
    if (scene.diffs.length !== LEVELS[level].diffs) {
      throw new Error(`level ${level + 1} seed ${seed}: ${scene.diffs.length} diffs, want ${LEVELS[level].diffs}`);
    }
    for (const d of scene.diffs) {
      totalDiffs++;
      kindCounts[d.kind] = (kindCounts[d.kind] || 0) + 1;
      if (diffAt(scene, d.x, d.y) !== d) throw new Error(`centre click misses: ${d.label}`);
    }
    for (let i = 0; i < scene.diffs.length; i++) {
      for (let j = i + 1; j < scene.diffs.length; j++) {
        minSpacing = Math.min(minSpacing, Math.hypot(
          scene.diffs[i].x - scene.diffs[j].x, scene.diffs[i].y - scene.diffs[j].y));
      }
    }
  }
}
say(`scenes checked: ${LEVELS.length * 120}, differences: ${totalDiffs}, ` +
  `closest pair of difference centres: ${minSpacing.toFixed(1)}px (click radius 40px)`);
say(`mutation kinds: ${Object.entries(kindCounts).sort().map(([k, v]) => `${k}=${v}`).join(' ')}`);

const game = createGame(20261215);
game.unlocked = LEVELS.length;
for (let level = 0; level < LEVELS.length; level++) {
  startLevel(game, level, 91000 + level * 17);
  say(`level ${level + 1} "${LEVELS[level].name}": ${remaining(game)} differences, ${LEVELS[level].time}s on the clock`);
  let clicks = 0;
  while (game.mode === 'playing' && clicks < 40) {
    const d = game.scene.diffs.find((x: { found: boolean }) => !x.found);
    const panel = PANELS[clicks % 2];
    const result = clickStage(game, panel.x + d.x, panel.y + d.y);
    if (result !== 'find') throw new Error(`level ${level + 1}: centre click gave ${result}`);
    say(`  click ${panel === PANELS[0] ? 'left ' : 'right'} (${d.x.toFixed(0)},${d.y.toFixed(0)}) -> ${d.label}; ${remaining(game)} left`);
    clicks++;
    update(game, 2.25);
  }
  if (game.mode !== (level === LEVELS.length - 1 ? 'victory' : 'clear')) {
    throw new Error(`level ${level + 1} ended in mode ${game.mode}`);
  }
  say(`  solved: +${game.lastResult.levelScore} (time bonus ${game.lastResult.timeBonus}), ` +
    `${game.lastResult.stars} stars, total score ${game.score}`);
}

// A miss costs five seconds; a hint pulses; the clock can run out.
const probe = createGame(7);
startLevel(probe, 0, 31337);
const before = probe.timeLeft;
let missPoint: { x: number; y: number } | null = null;
outer: for (let x = 24; x < 560; x += 24) {
  for (let y = 24; y < 528; y += 24) {
    if (probe.scene.diffs.every((d: { x: number; y: number }) => Math.hypot(d.x - x, d.y - y) > 64)) {
      missPoint = { x, y };
      break outer;
    }
  }
}
if (!missPoint) throw new Error('no empty point found for the miss probe');
const missResult = clickStage(probe, PANELS[1].x + missPoint.x, PANELS[1].y + missPoint.y);
say(`miss probe: click empty spot -> ${missResult}, clock ${before.toFixed(0)}s -> ${probe.timeLeft.toFixed(0)}s`);
if (missResult !== 'miss' || before - probe.timeLeft !== 5) throw new Error('miss penalty is not 5 seconds');
if (!useHint(probe)) throw new Error('hint refused with hints available');
say(`hint probe: ring pulsing at (${probe.hintPulse.x.toFixed(0)},${probe.hintPulse.y.toFixed(0)}), ${probe.hintsLeft} hints left`);
for (let i = 0; i < 300 && probe.mode === 'playing'; i++) update(probe, 1);
if (probe.mode !== 'over') throw new Error(`timeout should end the level, got ${probe.mode}`);
say(`timeout probe: clock ran out -> mode "${probe.mode}", found ${probe.lastResult.found}/${probe.lastResult.total}`);
say('all checks passed');

// ---- 2. hand the game in ----------------------------------------------
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  say(`dossier written: ${dossier.length} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
