#!/usr/bin/env node
/**
 * Ports the canvas particle animations (generator/original/particles.js)
 * to self-contained animated SVGs that GitHub READMEs can display.
 *
 * GitHub strips <script> from markdown images, so the runtime canvas
 * simulation is re-expressed declaratively:
 *   - orbital motion  -> SMIL <animateTransform type="rotate">
 *   - pulsation       -> shared CSS @keyframes on a small number of
 *                        phase-group <g> containers (NOT per particle:
 *                        thousands of concurrent per-element animations
 *                        lag the page, so particles are randomly assigned
 *                        to ~a dozen twinkle cohorts per image)
 *   - connections     -> precomputed in group-local coordinates so the
 *                        lines rotate rigidly with their particle group
 *
 * Usage: node generator/generate.js   (writes into assets/)
 */

'use strict';

const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'assets');

// ---------------------------------------------------------------------------
// Deterministic RNG so regenerating the art is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BG = '#0d1117';         // GitHub-dark canvas so the art reads in both themes
const LINE_RGB = '148,163,184'; // slate, echoes the original rgba(50,50,50) links

const f = (n) => Number(n.toFixed(1));

function dot(x, y, r) {
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
}

// A connection line; opacity falls off with distance like the canvas version.
function link(a, b, maxDist, baseOpacity, width) {
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  const o = (1 - d / maxDist) * baseOpacity;
  if (o <= 0.02) return '';
  return `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="rgba(${LINE_RGB},${o.toFixed(2)})" stroke-width="${width}"/>`;
}

// Connect every pair closer than maxDist (the canvas SpatialGrid pass),
// capped so file size stays sane.
function nearbyLinks(pts, maxDist, baseOpacity, width, cap = 1500) {
  const lines = [];
  for (let i = 0; i < pts.length && lines.length < cap; i++) {
    for (let j = i + 1; j < pts.length && lines.length < cap; j++) {
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < maxDist) {
        const l = link(pts[i], pts[j], maxDist, baseOpacity, width);
        if (l) lines.push(l);
      }
    }
  }
  return lines;
}

// Distribute elements across K twinkle cohorts, each cohort a single
// animated <g>. This is the desynced fade-in/fade-out of the canvas
// version at ~1/100th of the animation cost.
function phaseGroups(els, K, rand, durMin, durMax) {
  const buckets = Array.from({ length: K }, () => []);
  els.forEach((el) => buckets[Math.floor(rand() * K)].push(el));
  return buckets.filter((b) => b.length).map((b) => {
    const dur = f(durMin + rand() * (durMax - durMin));
    const delay = f(-rand() * dur);
    return `<g class="tw" style="--d:${dur}s;--e:${delay}s">\n${b.join('\n')}\n</g>`;
  }).join('\n');
}

function spin(fromDeg, dur, dir = 1) {
  return `<animateTransform attributeName="transform" type="rotate" from="${fromDeg} 0 0" to="${fromDeg + 360 * dir} 0 0" dur="${dur}s" repeatCount="indefinite"/>`;
}

function svgShell(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<style>
circle{fill:#fff}
.tw{animation:tw var(--d,4s) ease-in-out var(--e,0s) infinite}
@keyframes tw{0%,100%{opacity:.05}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.tw,.wb{animation:none;opacity:.8}}
</style>
<rect width="100%" height="100%" rx="14" fill="${BG}"/>
${body}
</svg>`;
}

// ---------------------------------------------------------------------------
// fibonacci — golden-angle spiral (the original default pattern)
function fibonacci() {
  const rand = mulberry32(1);
  const W = 420, H = 420;
  const maxRadius = Math.min(W, H) * 0.42;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const N = 600;

  const pts = [];
  for (let i = 0; i < N; i++) {
    const distance = Math.sqrt(i / N) * maxRadius;
    const angle = i * golden + rand();
    pts.push({ x: distance * Math.cos(angle), y: distance * Math.sin(angle) });
  }

  const dots = pts.map((p) => dot(p.x, p.y, 0.7 + rand() * 0.8));
  const lines = nearbyLinks(pts, 18, 0.5, 0.5, 800);

  const body = `<g transform="translate(${W / 2},${H / 2})"><g>
${spin(0, 180)}
${phaseGroups(lines, 8, rand, 3, 7)}
${phaseGroups(dots, 12, rand, 2.5, 6)}
</g></g>`;
  return svgShell(W, H, body);
}

// ---------------------------------------------------------------------------
// donut — three layered rings, alternating rotation
function donut() {
  const rand = mulberry32(2);
  const W = 420, H = 420;
  const patternRadius = Math.min(W, H) * 0.2;
  const numRings = 3, ringSpacing = 45, ringThickness = 30, layers = 3;
  const baseParticles = 36;

  const groups = [];
  for (let ring = 0; ring < numRings; ring++) {
    const ringRadius = patternRadius + ring * ringSpacing;
    const ringOffset = ((Math.PI * 2) / numRings) * ring;
    const perRing = Math.floor(baseParticles * (1 + ring));

    const pts = [];
    for (let layer = 0; layer < layers; layer++) {
      const layerRadius = ringRadius - ringThickness / 2 + layer * (ringThickness / layers);
      for (let i = 0; i < perRing; i++) {
        const angle = (i / perRing) * Math.PI * 2 + ringOffset;
        const rr = layerRadius + Math.sin(angle * 2) * 3;
        pts.push({ x: rr * Math.cos(angle), y: rr * Math.sin(angle) });
      }
    }

    const dots = pts.map((p) => dot(p.x, p.y, 0.7 + rand() * 0.7));
    const lines = nearbyLinks(pts, 16, 0.45 - ring * 0.07, 0.4, 320);
    // Inner ring fastest; directions alternate, like the canvas orbitSpeed sign flip.
    const dur = 70 + ring * 40;
    const dir = ring % 2 === 0 ? 1 : -1;
    groups.push(`<g>${spin(0, dur, dir)}
${phaseGroups(lines, 3, rand, 3, 6.5)}
${phaseGroups(dots, 5, rand, 2.5, 5.5)}
</g>`);
  }

  return svgShell(W, H, `<g transform="translate(${W / 2},${H / 2})">\n${groups.join('\n')}\n</g>`);
}

// ---------------------------------------------------------------------------
// asteroids — particle clusters orbiting at independent radii and speeds
function asteroids() {
  const rand = mulberry32(3);
  const W = 420, H = 420;
  const minDim = Math.min(W, H);
  const clusterSize = minDim * 0.13;
  const maxOrbit = minDim / 2 - clusterSize - 12;

  // Orbit/spin speeds from the canvas clusterSpeeds table (rad/s -> seconds/rev).
  const speeds = [
    { orbit: 0.4, spin: 0.3 }, { orbit: -0.2, spin: -0.2 }, { orbit: 0.15, spin: 0.4 },
    { orbit: -0.3, spin: 0.1 }, { orbit: 0.25, spin: -0.3 }, { orbit: 0.25, spin: -0.3 },
    { orbit: 0.25, spin: -0.3 },
  ];
  const countFactors = [0.5, 0.6, 0.8, 0.4, 0.7, 0.8, 0.9];
  const orbitFactors = [0, 0.6, 0.6, 0.7, 0.8, 0.9, 1];
  const base = 60;

  const groups = [];
  for (let c = 0; c < 7; c++) {
    const n = Math.floor(base * countFactors[c]);
    const baseAngleDeg = (c / 7) * 360;
    const orbitR = maxOrbit * orbitFactors[c];

    const pts = [];
    for (let i = 0; i < n; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = Math.sqrt(rand()) * clusterSize;
      pts.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
    }
    const dots = pts.map((p) => dot(p.x, p.y, 0.6 + rand() * 0.8));
    const lines = nearbyLinks(pts, 22, 0.4, 0.4, 250);

    const orbitDur = f((Math.PI * 2) / Math.abs(speeds[c].orbit) * 4); // 4x slower than canvas: calmer at README scale
    const spinDur = f((Math.PI * 2) / Math.abs(speeds[c].spin) * 4);
    groups.push(`<g>${spin(baseAngleDeg, orbitDur, Math.sign(speeds[c].orbit))}<g transform="translate(${f(orbitR)},0)"><g>${spin(0, spinDur, Math.sign(speeds[c].spin))}
${phaseGroups(lines, 2, rand, 3, 6)}
${phaseGroups(dots, 3, rand, 2, 5)}
</g></g></g>`);
  }

  return svgShell(W, H, `<g transform="translate(${W / 2},${H / 2})">\n${groups.join('\n')}\n</g>`);
}

// ---------------------------------------------------------------------------
// wave — a grid of dots rippling with phase offsets
function wave() {
  const rand = mulberry32(4);
  const W = 900, H = 240;
  const cols = 36, rows = 9;
  const cw = W / cols, ch = H / rows;
  const dur = 5;
  const BUCKETS = 10; // bob phases are quantized into this many cohorts

  const pts = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      pts.push({ x: col * cw + cw / 2, y: row * ch + ch / 2, col, row });
    }
  }

  // Immediate-neighbor connections only, like the wave pattern's grid
  // connect(). Static: at this opacity the ripple reads from dot motion.
  const lines = [];
  for (const p of pts) {
    for (const q of pts) {
      if ((q.col === p.col + 1 && q.row === p.row) || (q.col === p.col && q.row === p.row + 1)) {
        const l = link(p, q, Math.max(cw, ch) * 1.6, 0.22, 0.4);
        if (l) lines.push(l);
      }
    }
  }

  // Traveling ripple: shared bob keyframes, phase = f(grid position)
  // quantized into BUCKETS cohorts, standing in for the summed sine
  // waves of the canvas version.
  const buckets = Array.from({ length: BUCKETS }, () => []);
  for (const p of pts) {
    const phase = ((p.col * 0.22 + p.row * 0.35) % dur) / dur;
    buckets[Math.floor(phase * BUCKETS) % BUCKETS].push(dot(p.x, p.y, 0.8 + rand() * 0.7));
  }
  const dots = buckets.filter((b) => b.length).map((b, i) => {
    const bob = f(-(i / BUCKETS) * dur);
    const twDur = f(2.5 + rand() * 3);
    const twDelay = f(-rand() * twDur);
    return `<g class="wb" style="--d:${twDur}s;--e:${twDelay}s;--b:${bob}s">\n${b.join('\n')}\n</g>`;
  }).join('\n');

  const style = `<style>
.wb{animation:tw var(--d) ease-in-out var(--e) infinite,bob ${dur}s ease-in-out var(--b) infinite}
@keyframes bob{0%,100%{transform:translate(0,0)}25%{transform:translate(3px,-4px)}50%{transform:translate(0,-6px)}75%{transform:translate(-3px,-3px)}}
</style>`;

  return svgShell(W, H, `${style}\n${lines.join('\n')}\n${dots}`);
}

// ---------------------------------------------------------------------------
const patterns = { fibonacci, donut, asteroids, wave };

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, fn] of Object.entries(patterns)) {
  const file = path.join(OUT_DIR, `${name}.svg`);
  const svg = fn();
  fs.writeFileSync(file, svg);
  console.log(`${name}.svg  ${(svg.length / 1024).toFixed(1)} KB`);
}
