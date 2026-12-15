// Twin Lanterns — all drawing. One drawGame(ctx, state, t) renders the
// whole 1280x800 stage, so the browser, the screenshot tool and any future
// port show exactly the same pictures. Every element painter honours the
// element's colour, variant and flip, because those are what the seeded
// mutations change.

import { LEVELS, PANEL_W, PANEL_H } from './scenes.js';
import { PANELS, BUTTONS, levelCard, overlayButton, menuButton, remaining, totalStars } from './state.js';

const SERIF = 'Georgia, "DejaVu Serif", serif';
const SANS = 'Verdana, "DejaVu Sans", sans-serif';
const INK = '#f6ead8';
const GOLD = '#ffd166';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function tint(hex, f) { // mix toward white by f (0..1), for clouds and gulls
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(v + (255 - v) * f);
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// ---- element painters -------------------------------------------------
// Each draws centred on (e.x, e.y) at size e.s. `t` is seconds, for the
// gentle idle motion (lantern sway, wing flap, fountain sparkle) that is
// identical in both pictures.

const PAINTERS = {
  house(ctx, e) {
    const w = e.s * 1.15, h = e.s * 0.78, x = e.x - w / 2, y = e.y - h / 2;
    ctx.fillStyle = '#f3e5cf'; ctx.fillRect(x, y + h * 0.32, w, h * 0.68);
    ctx.fillStyle = shade(e.color, 0.82);
    ctx.beginPath();
    if (e.variant === 0) { // pitched roof
      ctx.moveTo(x - 6, y + h * 0.36); ctx.lineTo(e.x, y - h * 0.22); ctx.lineTo(x + w + 6, y + h * 0.36);
    } else if (e.variant === 1) { // flat roof with parapet
      ctx.rect(x - 5, y + h * 0.1, w + 10, h * 0.26);
    } else { // curved roof
      ctx.moveTo(x - 7, y + h * 0.38);
      ctx.quadraticCurveTo(e.x, y - h * 0.42, x + w + 7, y + h * 0.38);
      ctx.quadraticCurveTo(e.x, y + h * 0.1, x - 7, y + h * 0.38);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.color; // door on the flip side
    const dx = e.x + e.flip * w * 0.22;
    rr(ctx, dx - w * 0.11, y + h * 0.58, w * 0.22, h * 0.42, 6); ctx.fill();
    circle(ctx, dx + e.flip * w * 0.05, y + h * 0.8, 2.4, GOLD);
    // two lit windows
    for (const sgn of [-1, 1]) {
      const wx = e.x + sgn * w * 0.3;
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(wx - 7, y + h * 0.48, 14, 16);
      ctx.strokeStyle = 'rgba(90,60,40,.55)'; ctx.lineWidth = 2;
      ctx.strokeRect(wx - 7, y + h * 0.48, 14, 16);
      ctx.beginPath(); ctx.moveTo(wx, y + h * 0.48); ctx.lineTo(wx, y + h * 0.48 + 16); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,60,40,.8)'; // chimney
    ctx.fillRect(e.x - e.flip * w * 0.34 - 5, y - h * 0.08, 10, h * 0.3);
  },
  tree(ctx, e, t) {
    ctx.fillStyle = '#6b4632';
    ctx.fillRect(e.x - 4, e.y + e.s * 0.08, 8, e.s * 0.42);
    const sway = Math.sin(t * 0.9 + e.x) * 2;
    const blobs = e.variant === 0
      ? [[0, -0.34, 0.42], [-0.3, -0.1, 0.3], [0.3, -0.1, 0.3]]
      : e.variant === 1
        ? [[0, -0.55, 0.3], [0, -0.28, 0.34], [0, -0.02, 0.36]]
        : [[-0.42, -0.16, 0.32], [0.42, -0.16, 0.32], [0, -0.22, 0.36]];
    for (const [ox, oy, r] of blobs) circle(ctx, e.x + ox * e.s + sway, e.y + oy * e.s, r * e.s, e.color);
    for (const [ox, oy, r] of blobs) circle(ctx, e.x + ox * e.s + sway - r * e.s * 0.3, e.y + oy * e.s - r * e.s * 0.3, r * e.s * 0.45, shade(e.color, 1.25));
    // fruit dots
    ctx.fillStyle = GOLD;
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + e.variant;
      circle(ctx, e.x + Math.cos(a) * e.s * 0.26 + sway, e.y - e.s * 0.18 + Math.sin(a) * e.s * 0.2, 3.2, GOLD);
    }
  },
  pine(ctx, e) {
    ctx.fillStyle = '#5a3d2b'; ctx.fillRect(e.x - 4, e.y + e.s * 0.3, 8, e.s * 0.24);
    const tiers = 3 + e.variant;
    for (let i = 0; i < tiers; i++) {
      const w = e.s * (0.95 - i * 0.2), y = e.y + e.s * 0.36 - i * e.s * 0.26;
      ctx.fillStyle = shade(e.color, 0.75 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(e.x - w / 2, y); ctx.lineTo(e.x, y - e.s * 0.42); ctx.lineTo(e.x + w / 2, y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; // snow cap on each tier
      ctx.beginPath();
      ctx.moveTo(e.x - w * 0.18, y - e.s * 0.3); ctx.lineTo(e.x, y - e.s * 0.42); ctx.lineTo(e.x + w * 0.18, y - e.s * 0.3);
      ctx.closePath(); ctx.fill();
    }
  },
  lantern(ctx, e, t) {
    const sway = Math.sin(t * 1.6 + e.x * 0.05) * 4 * e.flip;
    const x = e.x + sway, w = e.s * 0.72, h = e.s * (e.variant === 1 ? 1.25 : 0.95);
    ctx.strokeStyle = 'rgba(40,30,50,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e.x, e.y - h * 0.85); ctx.lineTo(x, e.y - h / 2); ctx.stroke();
    const glow = ctx.createRadialGradient(x, e.y, 2, x, e.y, e.s * 1.5);
    glow.addColorStop(0, 'rgba(255,209,102,.5)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow; circle(ctx, x, e.y, e.s * 1.5, glow);
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.ellipse(x, e.y, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(e.color, 0.6); ctx.lineWidth = 1.6;
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(x, e.y, Math.abs(w / 2 * f) + 1, h / 2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(x - w * 0.22, e.y - h / 2 - 4, w * 0.44, 5);
    ctx.fillRect(x - w * 0.22, e.y + h / 2 - 1, w * 0.44, 5);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; // tassel
    ctx.beginPath(); ctx.moveTo(x, e.y + h / 2 + 4); ctx.lineTo(x, e.y + h / 2 + 16); ctx.stroke();
    if (e.variant === 2) circle(ctx, x, e.y, 4.5, '#fff3c4');
  },
  lamp(ctx, e) {
    ctx.strokeStyle = '#2e2a3a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(e.x, e.y + e.s * 0.55); ctx.lineTo(e.x, e.y - e.s * 0.3);
    ctx.quadraticCurveTo(e.x, e.y - e.s * 0.52, e.x + e.flip * e.s * 0.34, e.y - e.s * 0.52); ctx.stroke();
    const lx = e.x + e.flip * e.s * 0.34, ly = e.y - e.s * 0.42;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, e.s * 0.95);
    glow.addColorStop(0, 'rgba(255,233,168,.65)'); glow.addColorStop(1, 'rgba(255,233,168,0)');
    circle(ctx, lx, ly, e.s * 0.95, glow);
    ctx.fillStyle = e.color;
    if (e.variant === 1) {
      circle(ctx, lx, ly, 13, e.color);
    } else if (e.variant === 2) {
      ctx.fillRect(lx - 11, ly - 13, 22, 26);
    } else {
      ctx.beginPath();
      ctx.moveTo(lx - 11, ly - 12); ctx.lineTo(lx + 11, ly - 12); ctx.lineTo(lx + 8, ly + 13); ctx.lineTo(lx - 8, ly + 13);
      ctx.closePath(); ctx.fill();
    }
    circle(ctx, lx, ly, 6.5, '#fff3c4');
    if (e.variant === 2) { ctx.fillStyle = '#2e2a3a'; ctx.fillRect(e.x - 9, e.y + e.s * 0.5, 18, 7); }
  },
  bush(ctx, e) {
    for (const [ox, oy, r] of [[-0.3, 0.08, 0.3], [0, -0.12, 0.38], [0.3, 0.08, 0.3]]) {
      circle(ctx, e.x + ox * e.s, e.y + oy * e.s, r * e.s, e.color);
    }
    const berries = 4 + e.variant * 3;
    for (let i = 0; i < berries; i++) {
      const a = i * 2.399;
      circle(ctx, e.x + Math.cos(a) * e.s * 0.3, e.y - e.s * 0.02 + Math.sin(a) * e.s * 0.16, 3.4, '#ef476f');
    }
  },
  flower(ctx, e, t) {
    const sway = Math.sin(t * 2 + e.x) * 2;
    ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(e.x, e.y + e.s * 0.6);
    ctx.quadraticCurveTo(e.x + sway, e.y + e.s * 0.2, e.x + sway, e.y - e.s * 0.16); ctx.stroke();
    ctx.fillStyle = '#40916c';
    ctx.beginPath(); ctx.ellipse(e.x + e.flip * 8, e.y + e.s * 0.34, 9, 4.5, e.flip * -0.6, 0, Math.PI * 2); ctx.fill();
    const petals = 5 + e.variant * 2;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      circle(ctx, e.x + sway + Math.cos(a) * e.s * 0.3, e.y - e.s * 0.3 + Math.sin(a) * e.s * 0.3, e.s * 0.24, e.color);
    }
    circle(ctx, e.x + sway, e.y - e.s * 0.3, e.s * 0.2, GOLD);
  },
  cat(ctx, e, t) {
    const s = e.s, f = e.flip;
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + s * 0.16, s * 0.42, s * 0.3, 0, 0, Math.PI * 2); ctx.fill(); // body
    circle(ctx, e.x + f * s * 0.34, e.y - s * 0.16, s * 0.27, e.color); // head
    for (const sgn of [-1, 1]) { // ears
      ctx.beginPath();
      const ex = e.x + f * s * 0.34 + sgn * s * 0.16;
      ctx.moveTo(ex - 6, e.y - s * 0.34); ctx.lineTo(ex, e.y - s * 0.58); ctx.lineTo(ex + 7, e.y - s * 0.32);
      ctx.closePath(); ctx.fill();
    }
    const wag = Math.sin(t * 3 + e.x) * 0.25; // tail
    ctx.strokeStyle = e.color; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e.x - f * s * 0.4, e.y + s * 0.2);
    ctx.quadraticCurveTo(e.x - f * s * 0.72, e.y - s * 0.1, e.x - f * s * (0.6 + wag * 0.2), e.y - s * (0.42 + wag * 0.3));
    ctx.stroke();
    if (e.variant === 1) { // stripes
      ctx.strokeStyle = shade(e.color, 0.6); ctx.lineWidth = 3.4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(e.x + i * s * 0.18, e.y - s * 0.08); ctx.lineTo(e.x + i * s * 0.18, e.y + s * 0.16); ctx.stroke();
      }
    }
    if (e.variant === 2) circle(ctx, e.x + f * s * 0.05, e.y + s * 0.1, s * 0.17, '#ffffff'); // chest patch
    circle(ctx, e.x + f * s * 0.42, e.y - s * 0.18, 2.6, '#1d1d2b'); // eye
  },
  fence(ctx, e) {
    ctx.fillStyle = shade(e.color, 0.9);
    const w = e.s * 1.5, n = 5 + e.variant;
    ctx.fillRect(e.x - w / 2, e.y - 4, w, 6);
    ctx.fillRect(e.x - w / 2, e.y + e.s * 0.26, w, 6);
    for (let i = 0; i < n; i++) {
      const x = e.x - w / 2 + (i / (n - 1)) * w;
      ctx.beginPath();
      ctx.moveTo(x - 5, e.y + e.s * 0.44); ctx.lineTo(x - 5, e.y - e.s * 0.24);
      if (e.variant === 1) ctx.lineTo(x + 5, e.y - e.s * 0.24);
      else { ctx.lineTo(x, e.y - e.s * 0.38); ctx.lineTo(x + 5, e.y - e.s * 0.24); }
      ctx.lineTo(x + 5, e.y + e.s * 0.44);
      ctx.closePath(); ctx.fill();
    }
  },
  cloud(ctx, e, t) {
    const drift = Math.sin(t * 0.22 + e.x * 0.02) * 7;
    const puffs = e.variant === 0 ? [[-0.42, 0.08, 0.3], [0, -0.1, 0.42], [0.42, 0.08, 0.3]]
      : e.variant === 1 ? [[-0.3, 0.05, 0.34], [0.28, -0.06, 0.38]]
        : [[-0.5, 0.1, 0.26], [-0.16, -0.12, 0.36], [0.2, -0.05, 0.32], [0.52, 0.1, 0.24]];
    ctx.globalAlpha = 0.92;
    for (const [ox, oy, r] of puffs) circle(ctx, e.x + drift + ox * e.s * 1.5, e.y + oy * e.s, r * e.s * 1.35, tint(e.color, 0.8));
    ctx.globalAlpha = 1;
  },
  bird(ctx, e, t) {
    const flap = Math.sin(t * 7 + e.x) * 0.5;
    ctx.strokeStyle = e.color; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.quadraticCurveTo(e.x + sgn * e.s * 0.5, e.y - e.s * (0.34 + flap * 0.3), e.x + sgn * e.s * 0.95, e.y - e.s * flap * 0.35);
      ctx.stroke();
    }
    circle(ctx, e.x, e.y, 4, shade(e.color, 0.8));
    if (e.variant === 2) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.flip * e.s * 0.5, e.y + e.s * 0.3); ctx.stroke(); }
  },
  gull(ctx, e, t) { PAINTERS.bird(ctx, { ...e, color: tint(e.color, 0.45) }, t); },
  signpost(ctx, e) {
    ctx.fillStyle = '#6b4632'; ctx.fillRect(e.x - 4, e.y - e.s * 0.5, 8, e.s * 1.05);
    const boards = 2 + (e.variant === 2 ? 1 : 0);
    for (let i = 0; i < boards; i++) {
      const dir = i % 2 === 0 ? e.flip : -e.flip;
      const y = e.y - e.s * 0.42 + i * e.s * 0.3;
      ctx.fillStyle = i === 0 ? e.color : shade(e.color, 0.78);
      ctx.beginPath();
      ctx.moveTo(e.x, y); ctx.lineTo(e.x + dir * e.s * 0.85, y);
      ctx.lineTo(e.x + dir * e.s * 1.05, y + e.s * 0.13); ctx.lineTo(e.x + dir * e.s * 0.85, y + e.s * 0.26);
      ctx.lineTo(e.x, y + e.s * 0.26); ctx.closePath(); ctx.fill();
    }
    circle(ctx, e.x, e.y - e.s * 0.56, 5, GOLD);
  },
  boat(ctx, e, t) {
    const bob = Math.sin(t * 1.4 + e.x) * 3, s = e.s, f = e.flip;
    ctx.fillStyle = shade(e.color, 0.85); // hull
    ctx.beginPath();
    ctx.moveTo(e.x - s * 0.72, e.y + bob); ctx.lineTo(e.x + s * 0.72, e.y + bob);
    ctx.lineTo(e.x + s * 0.46, e.y + s * 0.36 + bob); ctx.lineTo(e.x - s * 0.46, e.y + s * 0.36 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3d2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(e.x, e.y + bob); ctx.lineTo(e.x, e.y - s * 0.95 + bob); ctx.stroke();
    ctx.fillStyle = '#fff8ec'; // mainsail
    ctx.beginPath();
    ctx.moveTo(e.x + f * 4, e.y - s * 0.92 + bob);
    ctx.quadraticCurveTo(e.x + f * s * 0.62, e.y - s * 0.45 + bob, e.x + f * 4, e.y - s * 0.08 + bob);
    ctx.closePath(); ctx.fill();
    if (e.variant !== 1) { // jib sail
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(e.x - f * 4, e.y - s * 0.8 + bob);
      ctx.quadraticCurveTo(e.x - f * s * 0.44, e.y - s * 0.4 + bob, e.x - f * 4, e.y - s * 0.08 + bob);
      ctx.closePath(); ctx.fill();
    }
    if (e.variant === 2) { // pennant
      ctx.fillStyle = '#e63946';
      ctx.beginPath(); ctx.moveTo(e.x, e.y - s * 0.95 + bob);
      ctx.lineTo(e.x + f * s * 0.34, e.y - s * 0.86 + bob); ctx.lineTo(e.x, e.y - s * 0.77 + bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4; // wake
    ctx.beginPath(); ctx.ellipse(e.x, e.y + s * 0.44 + bob, s * 0.66, 5, 0, 0, Math.PI * 2); ctx.stroke();
  },
  lighthouse(ctx, e, t) {
    const s = e.s;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? e.color : '#ffffff';
      const wTop = s * (0.3 + i * 0.045), wBot = s * (0.345 + i * 0.045);
      const yTop = e.y - s * 0.62 + i * s * 0.34;
      ctx.beginPath();
      ctx.moveTo(e.x - wTop / 2, yTop); ctx.lineTo(e.x + wTop / 2, yTop);
      ctx.lineTo(e.x + wBot / 2, yTop + s * 0.34); ctx.lineTo(e.x - wBot / 2, yTop + s * 0.34);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#2e2a3a'; ctx.fillRect(e.x - s * 0.24, e.y - s * 0.92, s * 0.48, s * 0.3);
    circle(ctx, e.x, e.y - s * 0.77, s * 0.13, '#ffe9a8');
    ctx.beginPath(); ctx.moveTo(e.x - s * 0.3, e.y - s * 0.92); ctx.lineTo(e.x, e.y - s * 1.22); ctx.lineTo(e.x + s * 0.3, e.y - s * 0.92);
    ctx.closePath(); ctx.fillStyle = shade(e.color, 0.7); ctx.fill();
    const beam = 0.16 + 0.1 * Math.sin(t * 1.1 + e.x); // sweeping beam
    ctx.fillStyle = `rgba(255,233,168,${beam})`;
    ctx.beginPath(); ctx.moveTo(e.x, e.y - s * 0.77);
    ctx.lineTo(e.x + e.flip * s * 2.1, e.y - s * 1.15); ctx.lineTo(e.x + e.flip * s * 2.1, e.y - s * 0.35);
    ctx.closePath(); ctx.fill();
  },
  buoy(ctx, e, t) {
    const bob = Math.sin(t * 2 + e.x) * 3;
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.moveTo(e.x - e.s * 0.4, e.y + bob + e.s * 0.3);
    ctx.lineTo(e.x, e.y + bob - e.s * 0.55); ctx.lineTo(e.x + e.s * 0.4, e.y + bob + e.s * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(e.x - e.s * 0.26, e.y + bob - e.s * 0.05, e.s * 0.52, e.s * 0.16);
    if (e.variant >= 1) ctx.fillRect(e.x - e.s * 0.16, e.y + bob - e.s * 0.34, e.s * 0.32, e.s * 0.13);
    if (e.variant === 2) circle(ctx, e.x, e.y + bob - e.s * 0.62, 5, GOLD);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.s * 0.4 + bob, e.s * 0.55, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  },
  crate(ctx, e) {
    const s = e.s * (e.variant === 2 ? 0.78 : 1);
    ctx.fillStyle = shade(e.color, 1.05); ctx.fillRect(e.x - s / 2, e.y - s / 2, s, s);
    ctx.strokeStyle = shade(e.color, 0.55); ctx.lineWidth = 3.4;
    ctx.strokeRect(e.x - s / 2, e.y - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(e.x - s / 2, e.y - s / 2); ctx.lineTo(e.x + s / 2, e.y + s / 2);
    ctx.moveTo(e.x + s / 2, e.y - s / 2); ctx.lineTo(e.x - s / 2, e.y + s / 2);
    ctx.stroke();
    if (e.variant === 1) { // fruit on top
      for (let i = 0; i < 4; i++) circle(ctx, e.x - s * 0.3 + i * s * 0.2, e.y - s * 0.58, 6.5, i % 2 ? '#e63946' : '#f4a261');
    }
  },
  bench(ctx, e) {
    ctx.fillStyle = shade(e.color, 0.9);
    for (let i = 0; i < 2 + e.variant; i++) {
      ctx.fillRect(e.x - e.s * 0.62, e.y - e.s * 0.46 + i * e.s * 0.17, e.s * 1.24, e.s * 0.12);
    }
    if (e.variant === 2) { // armrests
      ctx.fillRect(e.x - e.s * 0.66, e.y - e.s * 0.08, e.s * 0.2, 6);
      ctx.fillRect(e.x + e.s * 0.46, e.y - e.s * 0.08, e.s * 0.2, 6);
    }
    ctx.fillRect(e.x - e.s * 0.62, e.y + e.s * 0.12, e.s * 1.24, e.s * 0.14);
    ctx.fillStyle = '#3a3230';
    ctx.fillRect(e.x - e.s * 0.52, e.y + e.s * 0.26, 7, e.s * 0.34);
    ctx.fillRect(e.x + e.s * 0.52 - 7, e.y + e.s * 0.26, 7, e.s * 0.34);
  },
  fountain(ctx, e, t) {
    ctx.fillStyle = shade(e.color, 1.15);
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.s * 0.34, e.s * 0.72, e.s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8dadc';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.s * 0.3, e.s * 0.62, e.s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(e.color, 0.85);
    ctx.fillRect(e.x - 6, e.y - e.s * 0.34, 12, e.s * 0.66);
    ctx.beginPath(); ctx.ellipse(e.x, e.y - e.s * 0.34, e.s * 0.36, e.s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(168,218,220,.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const arcs = 3 + e.variant;
    for (let i = 0; i < arcs; i++) {
      const dir = arcs === 1 ? 0 : -1 + (2 * i) / (arcs - 1);
      const wob = Math.sin(t * 5 + i * 1.7) * 3;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - e.s * 0.52);
      ctx.quadraticCurveTo(e.x + dir * e.s * 0.4, e.y - e.s * 0.72 + wob, e.x + dir * e.s * 0.58, e.y + e.s * 0.26);
      ctx.stroke();
    }
    circle(ctx, e.x, e.y - e.s * 0.56, 6, GOLD);
  },
  butterfly(ctx, e, t) {
    const flap = 0.35 + Math.abs(Math.sin(t * 9 + e.x)) * 0.65;
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.ellipse(e.x + sgn * e.s * 0.42 * flap, e.y - e.s * 0.2, e.s * 0.42 * flap, e.s * 0.3, sgn * -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.variant === 1 ? shade(e.color, 0.6) : shade(e.color, 1.3);
      ctx.beginPath(); ctx.ellipse(e.x + sgn * e.s * 0.34 * flap, e.y + e.s * 0.22, e.s * 0.3 * flap, e.s * 0.22, sgn * 0.5, 0, Math.PI * 2); ctx.fill();
      if (e.variant === 2) circle(ctx, e.x + sgn * e.s * 0.45 * flap, e.y - e.s * 0.22, 3.4, '#ffffff');
    }
    ctx.fillStyle = '#2e2a3a';
    ctx.beginPath(); ctx.ellipse(e.x, e.y, 3.4, e.s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  },
  stall(ctx, e) {
    const w = e.s * 1.25, x = e.x - w / 2;
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(x + 4, e.y - e.s * 0.05, w - 8, e.s * 0.52); // counter
    ctx.fillStyle = shade(e.color, 0.8);
    ctx.fillRect(x, e.y - e.s * 0.42, 7, e.s * 0.9); ctx.fillRect(x + w - 7, e.y - e.s * 0.42, 7, e.s * 0.9);
    // striped awning, stripe count is the variant
    const stripes = 4 + e.variant * 2;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? e.color : '#fff8ec';
      const sx = x - 8 + (i / stripes) * (w + 16);
      ctx.beginPath();
      ctx.moveTo(sx, e.y - e.s * 0.72); ctx.lineTo(sx + (w + 16) / stripes, e.y - e.s * 0.72);
      ctx.lineTo(sx + (w + 16) / stripes - 4, e.y - e.s * 0.36); ctx.lineTo(sx - 4, e.y - e.s * 0.36);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 6; i++) { // goods on the counter
      circle(ctx, x + 14 + i * (w - 28) / 5, e.y - e.s * 0.12, 7, ['#e63946', '#f4a261', '#7fb069', '#ffd166'][i % 4]);
    }
  },
  snowman(ctx, e) {
    circle(ctx, e.x, e.y + e.s * 0.3, e.s * 0.4, '#ffffff');
    circle(ctx, e.x, e.y - e.s * 0.22, e.s * 0.28, '#ffffff');
    ctx.strokeStyle = '#6b4632'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(e.x + sgn * e.s * 0.3, e.y + e.s * 0.12);
      ctx.lineTo(e.x + sgn * e.s * 0.72, e.y - e.s * (e.variant === 1 ? 0.34 : 0.02)); ctx.stroke();
    }
    ctx.fillStyle = e.color; // scarf
    ctx.fillRect(e.x - e.s * 0.26, e.y - e.s * 0.02, e.s * 0.52, e.s * 0.14);
    ctx.fillRect(e.x + e.flip * e.s * 0.14, e.y + e.s * 0.1, e.s * 0.16, e.s * 0.34);
    if (e.variant === 2) { // top hat
      ctx.fillStyle = '#2e2a3a';
      ctx.fillRect(e.x - e.s * 0.3, e.y - e.s * 0.52, e.s * 0.6, 6);
      ctx.fillRect(e.x - e.s * 0.19, e.y - e.s * 0.86, e.s * 0.38, e.s * 0.36);
    } else { // bobble hat
      ctx.fillStyle = shade(e.color, 0.85);
      ctx.beginPath(); ctx.arc(e.x, e.y - e.s * 0.4, e.s * 0.27, Math.PI, 0); ctx.fill();
      circle(ctx, e.x, e.y - e.s * 0.68, 6, '#ffffff');
    }
    ctx.fillStyle = '#f4842c'; // carrot nose
    ctx.beginPath(); ctx.moveTo(e.x, e.y - e.s * 0.2);
    ctx.lineTo(e.x + e.flip * e.s * 0.34, e.y - e.s * 0.14); ctx.lineTo(e.x, e.y - e.s * 0.1);
    ctx.closePath(); ctx.fill();
    circle(ctx, e.x - 6, e.y - e.s * 0.3, 2.8, '#1d1d2b');
    circle(ctx, e.x + 6, e.y - e.s * 0.3, 2.8, '#1d1d2b');
    for (let i = 0; i < 3; i++) circle(ctx, e.x, e.y + e.s * (0.16 + i * 0.16), 3, '#1d1d2b');
  },
  sled(ctx, e) {
    ctx.strokeStyle = shade(e.color, 0.75); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e.x - e.s * 0.66, e.y + e.s * 0.3);
    ctx.lineTo(e.x + e.s * 0.5, e.y + e.s * 0.3);
    ctx.quadraticCurveTo(e.x + e.flip * e.s * 0.78, e.y + e.s * 0.28, e.x + e.flip * e.s * 0.8, e.y - e.s * 0.02);
    ctx.stroke();
    ctx.fillStyle = e.color;
    const slats = 3 + e.variant;
    for (let i = 0; i < slats; i++) {
      ctx.fillRect(e.x - e.s * 0.58 + i * (e.s * 1.1 / slats), e.y - e.s * 0.02, e.s * 0.16, e.s * 0.14);
    }
    ctx.fillRect(e.x - e.s * 0.58, e.y + e.s * 0.14, 6, e.s * 0.16);
    ctx.fillRect(e.x + e.s * 0.42, e.y + e.s * 0.14, 6, e.s * 0.16);
    if (e.variant === 2) { // gift aboard
      ctx.fillStyle = '#e63946'; ctx.fillRect(e.x - 13, e.y - e.s * 0.34, 26, 22);
      ctx.fillStyle = GOLD; ctx.fillRect(e.x - 3, e.y - e.s * 0.34, 6, 22); ctx.fillRect(e.x - 13, e.y - e.s * 0.34 + 8, 26, 6);
    }
  },
  observatory(ctx, e) {
    const w = e.s * 1.2, x = e.x - w / 2;
    ctx.fillStyle = '#e8e3d8'; ctx.fillRect(x, e.y - e.s * 0.1, w, e.s * 0.62);
    ctx.fillStyle = shade(e.color, 0.85); // dome
    ctx.beginPath(); ctx.arc(e.x, e.y - e.s * 0.08, w * 0.42, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141a33'; // slit the telescope peeks from
    ctx.save();
    ctx.translate(e.x, e.y - e.s * 0.08); ctx.rotate(e.flip * -0.5);
    ctx.fillRect(-7, -w * 0.44, 14, w * 0.44);
    ctx.restore();
    ctx.fillStyle = e.color; // door
    rr(ctx, e.x - 11, e.y + e.s * 0.14, 22, e.s * 0.38, 8); ctx.fill();
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(e.x + sgn * w * 0.32 - 7, e.y + e.s * 0.08, 14, 16);
    }
    if (e.variant === 2) { // weather vane star
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - e.s * 0.08 - w * 0.42); ctx.lineTo(e.x, e.y - e.s * 0.08 - w * 0.42 - 16); ctx.stroke();
      star(ctx, e.x, e.y - e.s * 0.08 - w * 0.42 - 24, 9, GOLD);
    }
  },
  telescope(ctx, e) {
    ctx.strokeStyle = '#8a8fa8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const sgn of [-1, 0, 1]) {
      ctx.beginPath(); ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + sgn * e.s * 0.4, e.y + e.s * 0.58); ctx.stroke();
    }
    ctx.save();
    ctx.translate(e.x, e.y); ctx.rotate(e.flip * -0.62);
    ctx.fillStyle = e.color;
    rr(ctx, -e.s * 0.62, -11, e.s * 1.05, 22, 9); ctx.fill();
    ctx.fillStyle = shade(e.color, 0.65);
    ctx.fillRect(e.s * 0.3, -13, 12, 26);
    ctx.fillStyle = '#a8dadc'; ctx.fillRect(e.s * 0.4, -9, 5, 18);
    if (e.variant === 2) { ctx.fillStyle = GOLD; ctx.fillRect(-e.s * 0.2, -13, 7, 26); }
    ctx.restore();
  },
};

function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// ---- backdrop and panels ----------------------------------------------

function drawBackdrop(ctx, scene, t) {
  const { level, backdrop: b } = scene;
  const sky = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  sky.addColorStop(0, level.sky[0]); sky.addColorStop(0.55, level.sky[1]); sky.addColorStop(1, level.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PANEL_W, PANEL_H);

  for (const s of b.stars) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + s.tw);
    circle(ctx, s.x, s.y, s.r, '#fff8e1');
  }
  ctx.globalAlpha = 1;

  // sun or moon with a soft halo
  const halo = ctx.createRadialGradient(b.celestialX, b.celestialY, 4, b.celestialX, b.celestialY, 86);
  halo.addColorStop(0, level.celestial === 'moon' ? 'rgba(246,234,216,.55)' : 'rgba(255,209,102,.65)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  circle(ctx, b.celestialX, b.celestialY, 86, halo);
  circle(ctx, b.celestialX, b.celestialY, 30, level.celestial === 'moon' ? '#f6ead8' : '#ffd166');
  if (level.celestial === 'moon') {
    circle(ctx, b.celestialX - 9, b.celestialY - 6, 6, 'rgba(190,170,150,.5)');
    circle(ctx, b.celestialX + 11, b.celestialY + 9, 4.5, 'rgba(190,170,150,.5)');
    circle(ctx, b.celestialX + 4, b.celestialY - 14, 3.6, 'rgba(190,170,150,.45)');
  }

  const ridge = (points, base, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(0, PANEL_H);
    points.forEach((y, i) => {
      const x = (i / (points.length - 1)) * PANEL_W;
      if (i === 0) ctx.lineTo(0, y);
      else {
        const px = ((i - 1) / (points.length - 1)) * PANEL_W;
        ctx.quadraticCurveTo(px + (x - px) / 2, Math.min(y, points[i - 1]) - 18, x, y);
      }
    });
    ctx.lineTo(PANEL_W, PANEL_H); ctx.closePath(); ctx.fill();
    return base;
  };
  ridge(b.hillsFar, 0, level.hillFar);
  ridge(b.hillsNear, 0, level.hill);

  // distant rooftops and trees along the near hill, same in both pictures
  ctx.fillStyle = shade(level.hill, 0.72);
  for (const s of b.silhouettes) {
    if (s.kind === 'roof') {
      ctx.fillRect(s.x - s.s * 0.6, s.y - s.s * 0.5, s.s * 1.2, s.s * 0.9);
      ctx.beginPath();
      ctx.moveTo(s.x - s.s * 0.72, s.y - s.s * 0.48);
      ctx.lineTo(s.x, s.y - s.s * 1.05);
      ctx.lineTo(s.x + s.s * 0.72, s.y - s.s * 0.48);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,233,168,.85)';
      ctx.fillRect(s.x - 3, s.y - s.s * 0.28, 6, 8);
      ctx.fillStyle = shade(level.hill, 0.72);
    } else {
      ctx.fillRect(s.x - 2.5, s.y - s.s * 0.4, 5, s.s * 0.8);
      circle(ctx, s.x, s.y - s.s * 0.72, s.s * 0.52, shade(level.hill, 0.72));
      circle(ctx, s.x - s.s * 0.4, s.y - s.s * 0.45, s.s * 0.36, shade(level.hill, 0.72));
      circle(ctx, s.x + s.s * 0.4, s.y - s.s * 0.45, s.s * 0.36, shade(level.hill, 0.72));
    }
  }

  // ground and the winding path both pictures share
  ctx.fillStyle = level.ground; ctx.fillRect(0, 408, PANEL_W, PANEL_H - 408);
  ctx.fillStyle = level.path;
  ctx.beginPath();
  ctx.moveTo(PANEL_W / 2 + b.pathBend - 26, 408);
  ctx.quadraticCurveTo(PANEL_W / 2 - b.pathBend, 480, PANEL_W / 2 + b.pathBend * 0.4 - 74, PANEL_H);
  ctx.lineTo(PANEL_W / 2 + b.pathBend * 0.4 + 74, PANEL_H);
  ctx.quadraticCurveTo(PANEL_W / 2 - b.pathBend + 40, 480, PANEL_W / 2 + b.pathBend + 26, 408);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  for (const s of b.groundSpeckles) circle(ctx, s.x, s.y, s.r, 'rgba(255,255,255,.16)');
  ctx.strokeStyle = shade(level.ground, 1.45);
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (const g of b.grass) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - 3, g.y - g.h);
    ctx.moveTo(g.x + 3, g.y); ctx.lineTo(g.x + 5, g.y - g.h * 0.8);
    ctx.stroke();
  }
}

function drawPanel(ctx, state, panelIndex, t) {
  const panel = PANELS[panelIndex];
  const scene = state.scene;
  // wooden frame
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#5a3d2b';
  rr(ctx, panel.x - 10, panel.y - 10, PANEL_W + 20, PANEL_H + 20, 14); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
  rr(ctx, panel.x - 10, panel.y - 10, PANEL_W + 20, PANEL_H + 20, 14); ctx.stroke();

  ctx.save();
  rr(ctx, panel.x, panel.y, PANEL_W, PANEL_H, 8); ctx.clip();
  ctx.translate(panel.x, panel.y);
  drawBackdrop(ctx, scene, t);
  const elements = panelIndex === 0 ? scene.left : scene.right;
  for (const e of elements) {
    if (e.hidden) continue;
    ctx.fillStyle = 'rgba(0,0,0,.16)'; // soft ground shadow
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.s * 0.52, e.s * 0.44, 6, 0, 0, Math.PI * 2); ctx.fill();
    PAINTERS[e.type](ctx, e, t);
  }
  // found differences: gold ring on BOTH pictures
  for (const d of scene.diffs) {
    if (!d.found) continue;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(d.x, d.y, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(d.x, d.y, 39, 0, Math.PI * 2); ctx.stroke();
    star(ctx, d.x + 26, d.y - 26, 9, GOLD);
  }
  // fresh-find pulse
  for (const r of state.rings) {
    ctx.globalAlpha = 1 - r.t / 0.8;
    ctx.strokeStyle = '#7bf1a8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(r.x, r.y, 20 + r.t * 70, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // hint pulse: a wide, gentle ring on both pictures
  if (state.hintPulse) {
    const p = state.hintPulse;
    const rad = 58 + Math.sin(p.t * 6) * 10;
    ctx.globalAlpha = Math.min(1, (2.4 - p.t) / 0.6);
    ctx.strokeStyle = '#7bdff2'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  // misclick X on the panel that was clicked
  for (const m of state.marks) {
    if (m.panel !== panelIndex) continue;
    ctx.globalAlpha = 1 - m.t / 0.9;
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - 13, m.y - 13); ctx.lineTo(m.x + 13, m.y + 13);
    ctx.moveTo(m.x + 13, m.y - 13); ctx.lineTo(m.x - 13, m.y + 13);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // keyboard magnifier cursor (left picture)
  if (panelIndex === 0 && state.cursor.visible && state.mode === 'playing') {
    const c = state.cursor;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x + 18, c.y + 18); ctx.lineTo(c.x + 34, c.y + 34);
    ctx.moveTo(c.x - 10, c.y); ctx.lineTo(c.x + 10, c.y);
    ctx.moveTo(c.x, c.y - 10); ctx.lineTo(c.x, c.y + 10);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.font = `bold 17px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(panelIndex === 0 ? '· the original ·' : '· its twin ·', panel.x + PANEL_W / 2, panel.y + PANEL_H + 42);
}

// ---- HUD, menu, overlays ----------------------------------------------

function drawButton(ctx, b, label, active = true) {
  ctx.fillStyle = active ? '#3d3566' : '#2a2745';
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  ctx.strokeStyle = active ? GOLD : 'rgba(246,234,216,.3)'; ctx.lineWidth = 2;
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
  ctx.fillStyle = active ? INK : 'rgba(246,234,216,.45)';
  ctx.font = `bold 16px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawHud(ctx, state) {
  const level = LEVELS[state.levelIndex];
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = `bold 30px ${SERIF}`;
  ctx.fillText('Twin Lanterns', 36, 52);
  ctx.fillStyle = INK;
  ctx.font = `16px ${SANS}`;
  ctx.fillText(`Level ${state.levelIndex + 1} · ${level.name} — ${level.place}`, 36, 80);

  // remaining counter: the heart of the HUD
  const left = remaining(state);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#241f45';
  rr(ctx, 520, 18, 240, 72, 14); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rr(ctx, 520, 18, 240, 72, 14); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = `bold 40px ${SERIF}`;
  ctx.fillText(`${left}`, 600, 66);
  ctx.fillStyle = INK;
  ctx.font = `15px ${SANS}`;
  ctx.fillText(left === 1 ? 'difference left' : 'differences left', 682, 66);
  // found pips
  const total = state.scene ? state.scene.diffs.length : level.diffs;
  for (let i = 0; i < total; i++) {
    const x = 640 - (total - 1) * 11 + i * 22;
    if (i < state.foundCount) star(ctx, x, 108, 9, GOLD);
    else { ctx.strokeStyle = 'rgba(246,234,216,.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, 108, 7, 0, Math.PI * 2); ctx.stroke(); }
  }

  // timer bar
  const frac = Math.max(0, state.timeLeft / level.time);
  ctx.fillStyle = '#241f45'; rr(ctx, 36, 104, 400, 20, 10); ctx.fill();
  ctx.fillStyle = state.timeLeft <= 15 ? '#ef476f' : frac < 0.35 ? '#f4a261' : '#7bf1a8';
  if (frac > 0) { rr(ctx, 36, 104, Math.max(20, 400 * frac), 20, 10); ctx.fill(); }
  ctx.fillStyle = INK; ctx.font = `bold 17px ${SANS}`; ctx.textAlign = 'left';
  const mm = Math.floor(state.timeLeft / 60), ss = String(Math.ceil(state.timeLeft % 60) % 60).padStart(2, '0');
  ctx.fillText(`⏳ ${mm}:${ss}`, 448, 121);
  ctx.font = `15px ${SANS}`;
  ctx.fillText(`Score ${state.score + (state.mode === 'playing' || state.mode === 'paused' ? state.levelScore : 0)}${state.streak >= 2 ? `   🔥 streak ×${state.streak}` : ''}   ✗ ${state.mistakes}`, 36, 148);

  drawButton(ctx, BUTTONS.hint, `💡 Hint ×${state.hintsLeft}`, state.hintsLeft > 0);
  drawButton(ctx, BUTTONS.pause, '❚❚');
  drawButton(ctx, BUTTONS.restart, 'Retry');

  if (state.messageT > 0 && state.message) {
    ctx.globalAlpha = Math.min(1, state.messageT / 0.5);
    ctx.font = `bold 19px ${SANS}`;
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(36,31,69,.92)';
    rr(ctx, 640 - w / 2, 126, w, 38, 19); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; rr(ctx, 640 - w / 2, 126, w, 38, 19); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.fillText(state.message, 640, 151);
    ctx.globalAlpha = 1;
  }
}

function drawMenu(ctx, state, t) {
  ctx.textAlign = 'center';
  // two little lanterns flanking the title
  PAINTERS.lantern(ctx, { x: 300, y: 92, s: 44, color: '#e4572e', variant: 0, flip: 1 }, t);
  PAINTERS.lantern(ctx, { x: 980, y: 92, s: 44, color: '#f2a541', variant: 2, flip: -1 }, t);
  ctx.fillStyle = GOLD;
  ctx.font = `bold 76px ${SERIF}`;
  ctx.fillText('Twin Lanterns', 640, 118);
  ctx.fillStyle = INK;
  ctx.font = `italic 21px ${SERIF}`;
  ctx.fillText('Two pictures, almost the same. Find every difference before the light runs out.', 640, 156);
  ctx.font = `16px ${SANS}`;
  ctx.fillText('Click either picture to mark a difference · a miss costs 5 seconds · H = hint · arrows + Enter = magnifier', 640, 190);
  if (state.score > 0 || totalStars(state) > 0) {
    ctx.fillStyle = GOLD; ctx.font = `bold 18px ${SANS}`;
    ctx.fillText(`Total score ${state.score}   ·   ★ ${totalStars(state)} / ${LEVELS.length * 3}`, 640, 224);
  }
  if (state.messageT > 0 && state.message) {
    ctx.fillStyle = '#ef8fa3'; ctx.font = `bold 17px ${SANS}`;
    ctx.fillText(state.message, 640, 254);
  }

  // a miniature preview pair from level 1, one difference already ringed
  if (state.preview) {
    for (let p = 0; p < 2; p++) {
      const x = p === 0 ? 348 : 654, y = 248, scale = 0.34;
      ctx.save();
      ctx.fillStyle = '#5a3d2b'; rr(ctx, x - 6, y - 6, PANEL_W * scale + 12, PANEL_H * scale + 12, 10); ctx.fill();
      rr(ctx, x, y, PANEL_W * scale, PANEL_H * scale, 6); ctx.clip();
      ctx.translate(x, y); ctx.scale(scale, scale);
      drawBackdrop(ctx, state.preview, t);
      for (const e of (p === 0 ? state.preview.left : state.preview.right)) {
        if (!e.hidden) PAINTERS[e.type](ctx, e, t);
      }
      const d = state.preview.diffs[0];
      ctx.strokeStyle = GOLD; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(d.x, d.y, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = INK; ctx.font = `italic 16px ${SERIF}`;
    ctx.fillText('spot what changed…', 640, 248 + PANEL_H * 0.34 + 28);
  }

  for (let i = 0; i < LEVELS.length; i++) {
    const card = levelCard(i);
    const locked = i >= state.unlocked;
    const grad = ctx.createLinearGradient(card.x, card.y, card.x, card.y + card.h);
    grad.addColorStop(0, LEVELS[i].sky[0]); grad.addColorStop(1, LEVELS[i].sky[2]);
    ctx.globalAlpha = locked ? 0.45 : 1;
    ctx.fillStyle = grad; rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,48,.38)'; rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(246,234,216,.3)' : GOLD; ctx.lineWidth = 2.4;
    rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(`LEVEL ${i + 1}`, card.x + card.w / 2, card.y + 30);
    ctx.font = `bold 17px ${SERIF}`;
    const words = LEVELS[i].name.split(' ');
    if (LEVELS[i].name.length > 13) {
      ctx.fillText(words.slice(0, -1).join(' '), card.x + card.w / 2, card.y + 58);
      ctx.fillText(words[words.length - 1], card.x + card.w / 2, card.y + 82);
    } else {
      ctx.fillText(LEVELS[i].name, card.x + card.w / 2, card.y + 70);
    }
    ctx.font = `14px ${SANS}`;
    ctx.fillText(locked ? '🔒 locked' : `${LEVELS[i].diffs} differences · ${LEVELS[i].time}s`, card.x + card.w / 2, card.y + 108);
    const earned = state.stars[i] || 0;
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sx = card.x + card.w / 2 + (sIdx - 1) * 30;
      if (sIdx < earned) star(ctx, sx, card.y + 132, 11, GOLD);
      else { ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(sx, card.y + 132, 8, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(246,234,216,.75)';
  ctx.font = `14px ${SANS}`;
  ctx.fillText('Every picture is drawn by code and seeded — retry a level and the differences move.', 640, 672);
}

function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(16,13,36,.72)';
  ctx.fillRect(0, 0, 1280, 800);
  const r = state.lastResult || {};
  ctx.fillStyle = '#2b2757';
  rr(ctx, 340, 104, 600, 592, 22); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; rr(ctx, 340, 104, 600, 592, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = `bold 44px ${SERIF}`;
  const title = state.mode === 'victory' ? '🏮 Festival Complete!' : state.mode === 'clear' ? 'Picture Solved!' : 'The Light Ran Out';
  ctx.fillText(title, 640, 176);
  ctx.fillStyle = INK; ctx.font = `italic 19px ${SERIF}`;
  ctx.fillText(r.level || '', 640, 210);

  if (state.mode === 'over') {
    ctx.font = `20px ${SANS}`;
    ctx.fillText(`You found ${r.found} of ${r.total} differences.`, 640, 292);
    ctx.fillText('The unfound ones are ringed in pink behind this card —', 640, 330);
    ctx.fillText('study them, then try a fresh pair.', 640, 360);
  } else {
    for (let i = 0; i < 3; i++) {
      const x = 640 + (i - 1) * 92;
      if (i < (r.stars || 0)) star(ctx, x, 272, 38, GOLD);
      else { ctx.strokeStyle = 'rgba(246,234,216,.4)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, 272, 30, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.fillStyle = INK; ctx.font = `19px ${SANS}`;
    const lines = [
      `Level score  ${r.levelScore}`,
      `Time bonus  +${r.timeBonus}  (${r.secondsLeft}s to spare)`,
      r.cleanBonus ? `Flawless bonus  +${r.cleanBonus}` : `Mistakes  ${r.mistakes}   ·   Hints used  ${r.hintsUsed}`,
      `Total score  ${state.score}    ·    ★ ${totalStars(state)} / ${LEVELS.length * 3}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 344 + i * 32));
    // what the differences were
    ctx.fillStyle = 'rgba(246,234,216,.85)'; ctx.font = `italic 14.5px ${SERIF}`;
    const wrapped = [];
    let line = '';
    for (const label of state.scene.diffs.map((d) => d.label)) {
      const next = line ? `${line} · ${label}` : label;
      if (ctx.measureText(next).width > 540 && line) { wrapped.push(line); line = label; }
      else line = next;
    }
    if (line) wrapped.push(line);
    wrapped.slice(0, 3).forEach((l, i) => ctx.fillText(l, 640, 488 + i * 22));
  }
  drawButton(ctx, overlayButton(state.mode), overlayButton(state.mode).label);
  drawButton(ctx, menuButton(), 'Menu');
}

export function drawGame(ctx, state, t = 0) {
  const bg = ctx.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#171433'); bg.addColorStop(0.6, '#241f4d'); bg.addColorStop(1, '#33255c');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 800);
  // faint background stars
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % 1280, y = (i * 97) % 800;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 1.4 + i));
    circle(ctx, x, y, 1.4, '#fff8e1');
  }
  ctx.globalAlpha = 1;

  if (state.mode === 'menu') { drawMenu(ctx, state, t); return; }
  drawHud(ctx, state);
  drawPanel(ctx, state, 0, t);
  drawPanel(ctx, state, 1, t);
  if (state.mode === 'over') {
    // reveal the ones that got away, in pink, on both pictures
    for (const panel of PANELS) {
      for (const d of state.scene.diffs) {
        if (d.found) continue;
        ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(panel.x + d.x, panel.y + d.y, 34, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(16,13,36,.78)'; ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = GOLD; ctx.font = `bold 52px ${SERIF}`; ctx.textAlign = 'center';
    ctx.fillText('Paused', 640, 380);
    ctx.fillStyle = INK; ctx.font = `19px ${SANS}`;
    ctx.fillText('The pictures are covered so the clock stays fair. Click anywhere to continue.', 640, 428);
  }
  if (state.mode === 'clear' || state.mode === 'victory' || state.mode === 'over') drawOverlay(ctx, state);
}
