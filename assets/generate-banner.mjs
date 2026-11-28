// Generates the profile banner (mixed palette: cold base, warm light) as a standalone SVG.
// Usage: node assets/generate-banner.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1280;
const H = 360;
const HORIZON = 250;
const out = dirname(fileURLToPath(import.meta.url));

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Soft rolling hills (mid and near ranges).
function hillY(x, seed, base, amp, rough) {
  const r = rng(seed);
  const ph = Array.from({ length: 5 }, () => r() * 6.28);
  const t = x / W;
  return (
    base -
    amp *
      (0.55 * Math.sin(t * 3.1 + ph[0]) +
        0.3 * Math.sin(t * 7.3 + ph[1]) +
        0.15 * rough * Math.sin(t * 17 + ph[2]) +
        0.08 * rough * Math.sin(t * 41 + ph[3]))
  );
}

function path(yAt) {
  let d = `M0 ${HORIZON}`;
  for (let x = 0; x <= W; x += 2) d += ` L${x} ${yAt(x).toFixed(1)}`;
  return `${d} L${W} ${HORIZON} Z`;
}

// Conifers standing on a hill profile. Heights in px; the tiers give a slightly ragged silhouette.
function trees({ seed, hill, hmin, hmax, color, step = [5, 7], x0 = 4, x1 = W, opacity = 1 }) {
  const r = rng(seed);
  let d = "";
  for (let x = x0; x < x1; x += step[0] + Math.floor(r() * step[1])) {
    const y = hillY(x, hill.seed, hill.base, hill.amp, hill.rough) + 2;
    const h = hmin + r() * (hmax - hmin);
    const w = h * 0.36;
    d += `M${(x - w).toFixed(1)} ${y.toFixed(1)} L${(x - w * 0.45).toFixed(1)} ${(y - h * 0.45).toFixed(1)} L${(x - w * 0.7).toFixed(1)} ${(y - h * 0.45).toFixed(1)} L${x} ${(y - h).toFixed(1)} L${(x + w * 0.7).toFixed(1)} ${(y - h * 0.45).toFixed(1)} L${(x + w * 0.45).toFixed(1)} ${(y - h * 0.45).toFixed(1)} L${(x + w).toFixed(1)} ${y.toFixed(1)} Z `;
  }
  return `<path d="${d}" fill="${color}" opacity="${opacity}"/>`;
}

const p = {
  sky: ["#0f1b2b", "#35546b", "#e9c9a4"],
  lake: ["#d9b494", "#162f3b"],
  glow: "#ffd9a8",
  glowOpacity: 0.85,
  far: "#4a6074",
  farGlow: "#d9805a",
  farMid: "#8c7080",
  litTop: "#f0a272",
  litMid: "#b8706a",
  rock: "#3a5063",
  snowfield: "#d3d3ea",
  farHaze: "#9c9a9a",
  mid: "#34505f",
  near: "#1d3340",
  trees: "#122630",
  mist: "#f3e2cc",
  haze: "#6a8398",
  line: "#ffe9cc",
  title: "#f6f1e8",
  accent: "#f0c28a",
};

// Fitz Roy massif, traced by hand from a reference photo (x, y in image pixels, 1084 wide).
// Left to right: needle spires, Poincenot, the central Fitz Roy spire, and the jagged eastern ridge.
const MASSIF = [
  [35, 640], [55, 560], [80, 525], [100, 540], [118, 590], [150, 610], [170, 590], [185, 568],
  [198, 600], [210, 650], [228, 660], [250, 590], [285, 470], [310, 408], [322, 420], [335, 470],
  [345, 478], [360, 468], [372, 472], [385, 500], [405, 498], [420, 470], [445, 420], [470, 375],
  [500, 350], [525, 330], [540, 325], [552, 332], [575, 370], [600, 410], [625, 455], [650, 500],
  [668, 545], [684, 620], [690, 650], [698, 600], [705, 562], [722, 590], [735, 612], [760, 560],
  [790, 540], [825, 533], [838, 545], [852, 578], [868, 640], [880, 610], [890, 590], [910, 582],
  [935, 590], [960, 600], [1000, 630], [1030, 665], [1050, 705], [1084, 720],
];
// Placed on the right so the title and subtitle on the left stay clear.
const mx = (ix) => 800 + (ix - 35) * 0.5;
const my = (iy) => 222 - (700 - iy) * 0.5;
function massifPath() {
  let d = `M0 ${HORIZON} L0 246 L780 236`;
  for (const [ix, iy] of MASSIF) d += ` L${mx(ix).toFixed(1)} ${my(iy).toFixed(1)}`;
  return `${d} L${W} 226 L${W} ${HORIZON} Z`;
}
const far = massifPath();
const P = (pts) => pts.map(([ix, iy]) => `${mx(ix).toFixed(1)} ${my(iy).toFixed(1)}`).join(" L");

// Sunlit faces (alpenglow). Clipped to the massif silhouette, so they can overshoot freely.
const FACETS = [
  [[540, 325], [525, 330], [500, 350], [470, 375], [445, 420], [420, 470], [405, 498], [415, 600], [470, 660], [565, 660], [560, 520], [548, 420]],
  [[310, 408], [322, 420], [335, 470], [360, 480], [372, 520], [330, 660], [285, 660], [300, 500]],
  [[80, 525], [100, 540], [118, 590], [110, 640], [70, 640], [72, 580]],
  [[825, 533], [790, 540], [760, 560], [735, 612], [740, 660], [790, 660], [815, 580]],
];
const facets = FACETS.map((f) => `M${P(f)} Z`).join(" ");

// Foreground flank: dark rock streaked with snow, falling away to the right (as in the reference photo).
const FLANK = [[690, 240], [735, 216], [775, 200], [800, 195], [830, 193], [868, 199], [900, 203], [935, 204], [962, 211], [1000, 214], [1022, 219], [1100, 224], [1280, 228]];
const flankTop = (x) => {
  for (let i = 0; i < FLANK.length - 1; i++) {
    const [x0, y0] = FLANK[i];
    const [x1, y1] = FLANK[i + 1];
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return 246;
};
const flank = `M${FLANK.map(([x, y]) => `${x} ${y}`).join(" L")} L${W} ${HORIZON + 2} L690 ${HORIZON + 2} Z`;
const sr = rng(77);
let streaks = "";
for (let i = 0; i < 85; i++) {
  const x = 700 + sr() * 475;
  const y = flankTop(x) + 1 + sr() * 9;
  const len = 7 + sr() * 15;
  streaks += `M${x.toFixed(1)} ${y.toFixed(1)} l${(-len * 0.55).toFixed(1)} ${len.toFixed(1)} `;
}

// Pale snowfield on the right.
const snowfield = `M980 222 Q1070 182 1160 190 T${W} 206 L${W} ${HORIZON} L980 ${HORIZON} Z`;


// Hazy ranges on the left, so the side with the text is not empty.
const hazeFar = path((x) => hillY(x, 5, 205, 13, 1.3));
const hazeNear = path((x) => hillY(x, 8, 221, 12, 1));

// Stars: only in the dark upper sky, fading toward the glow.
const st = rng(5);
let stars = "";
for (let i = 0; i < 38; i++) {
  const x = st() * W;
  const y = st() * 72;
  const r = 0.5 + st() * 0.9;
  const o = (0.25 + st() * 0.5) * (1 - y / 95);
  stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#f6f1e8" opacity="${o.toFixed(2)}"/>`;
}

// Water ripples: longer and more spread toward the viewer, warmer under the glow.
const rp = rng(19);
let ripples = "";
for (let y = 256; y < 354; y += 3.5 + (y - 256) * 0.07) {
  const n = 5 + Math.floor((y - 250) / 9);
  for (let i = 0; i < n; i++) {
    const x = rp() * W;
    const len = (14 + rp() * 36) * (1 + (y - 250) / 45);
    const glowNear = Math.exp(-(((x - 920) / 260) ** 2));
    const o = 0.05 + 0.2 * glowNear * rp() + 0.05 * rp();
    const c = glowNear > 0.35 ? "#ffe3bd" : "#bcd3dc";
    ripples += `<line x1="${x.toFixed(0)}" y1="${y.toFixed(1)}" x2="${(x + len).toFixed(0)}" y2="${y.toFixed(1)}" stroke="${c}" stroke-width="${(0.7 + (y - 250) / 80).toFixed(1)}" stroke-linecap="round" opacity="${o.toFixed(2)}"/>`;
  }
}

// Dark grass blades framing the bottom corners.
function blades(seed, x0, x1, count, maxH) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < count; i++) {
    const x = x0 + r() * (x1 - x0);
    const edge = Math.min(Math.abs(x - x0), Math.abs(x - x1)) / (x1 - x0);
    const h = (14 + r() * maxH) * (1 - edge * 0.7);
    const lean = (r() - 0.5) * 22;
    d += `M${x.toFixed(1)} ${H + 2} Q${(x + lean * 0.4).toFixed(1)} ${(H - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(H - h).toFixed(1)} Q${(x + lean * 0.6 + 2.5).toFixed(1)} ${(H - h * 0.5).toFixed(1)} ${(x + 3.2).toFixed(1)} ${H + 2} Z `;
  }
  return `<path d="${d}" fill="#08151c"/>`;
}
const grass = blades(61, 0, 230, 60, 58) + blades(67, 1090, W, 55, 44);

const farTrees = trees({ seed: 53, hill: { seed: 23, base: 236, amp: 9, rough: 0.6 }, hmin: 6, hmax: 12, color: "#2b4657", step: [4, 5], opacity: 0.9 });
const nearTrees = trees({ seed: 41, hill: { seed: 37, base: 241, amp: 11, rough: 0.4 }, hmin: 13, hmax: 26, color: "#122630" });
const frameLeft = trees({ seed: 71, hill: { seed: 37, base: 249, amp: 0, rough: 0 }, hmin: 30, hmax: 66, color: "#0a1b23", step: [9, 11], x0: 6, x1: 190 });
const frameRight = trees({ seed: 73, hill: { seed: 37, base: 249, amp: 0, rough: 0 }, hmin: 24, hmax: 48, color: "#0a1b23", step: [10, 12], x0: 1210, x1: W });

const mid = path((x) => hillY(x, 23, 236, 9, 0.6));
const near = path((x) => hillY(x, 37, 241, 11, 0.4));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Lisandro Venini. Full-stack developer. Machine learning for decision support.">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/>
      <stop offset="0.6" stop-color="${p.sky[1]}"/>
      <stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.lake[0]}"/>
      <stop offset="1" stop-color="${p.lake[1]}"/>
    </linearGradient>
    <linearGradient id="farFade" gradientUnits="userSpaceOnUse" x1="0" y1="55" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="${p.farGlow}"/>
      <stop offset="0.3" stop-color="${p.farMid}"/>
      <stop offset="0.7" stop-color="${p.far}"/>
      <stop offset="1" stop-color="${p.farHaze}"/>
    </linearGradient>
    <linearGradient id="lit" gradientUnits="userSpaceOnUse" x1="0" y1="35" x2="0" y2="215">
      <stop offset="0" stop-color="${p.litTop}"/>
      <stop offset="0.55" stop-color="${p.litMid}"/>
      <stop offset="1" stop-color="${p.farMid}" stop-opacity="0.4"/>
    </linearGradient>
    <linearGradient id="cloud" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8fa4bb"/>
      <stop offset="1" stop-color="#f2b98c"/>
    </linearGradient>
    <linearGradient id="fadeDown" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="vignette" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#050d13" stop-opacity="0"/>
      <stop offset="1" stop-color="#050d13" stop-opacity="0.7"/>
    </linearGradient>
    <mask id="reflMask" maskUnits="userSpaceOnUse" x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}">
      <rect x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#fadeDown)"/>
    </mask>
    <filter id="water" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.003 0.09" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="0.8 0.3"/>
    </filter>
    <clipPath id="massifClip"><path d="${far}"/></clipPath>
    <clipPath id="flankClip"><path d="${flank}"/></clipPath>
    <radialGradient id="glow" cx="0.72" cy="${HORIZON / H}" r="0.42">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="${p.glowOpacity}"/>
      <stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="1.6"/></filter>
    <clipPath id="lakeClip"><rect x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}"/></clipPath>
    <style>
      .mist { animation: drift 22s ease-in-out infinite alternate; }
      .mist.b { animation-duration: 30s; animation-direction: alternate-reverse; }
      @keyframes drift { from { transform: translateX(-50px); } to { transform: translateX(50px); } }
      .bird { animation: glide 46s ease-in-out infinite alternate; }
      @keyframes glide { from { transform: translateX(-34px); } to { transform: translateX(34px); } }
      @media (prefers-reduced-motion: reduce) { .mist, .bird { animation: none; } }
    </style>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <rect width="${W}" height="${HORIZON}" fill="url(#glow)"/>

  <g filter="url(#soft)">
    <ellipse cx="300" cy="36" rx="280" ry="3" fill="#9fb6c9" opacity="0.1" transform="rotate(-3 300 36)"/>
    <ellipse cx="640" cy="22" rx="240" ry="2.5" fill="#9fb6c9" opacity="0.1" transform="rotate(-2 640 22)"/>
    <ellipse cx="900" cy="46" rx="200" ry="3" fill="#f3e2cc" opacity="0.14" transform="rotate(-4 900 46)"/>
    <ellipse cx="1170" cy="74" rx="92" ry="8" fill="url(#cloud)" opacity="0.9"/>
    <ellipse cx="1192" cy="85" rx="60" ry="5" fill="url(#cloud)" opacity="0.7"/>
    <ellipse cx="840" cy="64" rx="54" ry="4" fill="url(#cloud)" opacity="0.4"/>
    <ellipse cx="858" cy="71" rx="34" ry="3" fill="url(#cloud)" opacity="0.3"/>
  </g>

  <g class="bird" fill="#0b1722" opacity="0.9">
    <path transform="translate(1172 116) scale(1.35)" d="M0 0 C6 -4 12 -6 20 -1 C28 -6 34 -4 40 0 C34 -2 28 -2 20 2 C12 -2 6 -2 0 0 Z"/>
    <path transform="translate(1214 134) scale(0.8)" d="M0 0 C6 -4 12 -6 20 -1 C28 -6 34 -4 40 0 C34 -2 28 -2 20 2 C12 -2 6 -2 0 0 Z"/>
  </g>

  <path d="${hazeFar}" fill="${p.haze}" opacity="0.35"/>
  <path d="${hazeNear}" fill="${p.haze}" opacity="0.5"/>

  <path d="${far}" fill="url(#farFade)"/>
  <path d="${facets}" fill="url(#lit)" clip-path="url(#massifClip)" opacity="0.92"/>
  <path d="${snowfield}" fill="${p.snowfield}" opacity="0.7"/>
  <path d="${flank}" fill="${p.rock}"/>
  <path d="${streaks}" stroke="#e4e6f5" stroke-width="1.7" stroke-linecap="round" fill="none" opacity="0.55" clip-path="url(#flankClip)"/>
  <g class="mist" filter="url(#blur)"><ellipse cx="900" cy="236" rx="360" ry="16" fill="${p.mist}" opacity="0.5"/></g>
  <path d="${mid}" fill="${p.mid}"/>
  ${farTrees}
  <g class="mist b" filter="url(#blur)"><ellipse cx="420" cy="240" rx="340" ry="12" fill="${p.mist}" opacity="0.34"/></g>
  <path d="${near}" fill="${p.near}"/>
  ${nearTrees}
  ${frameLeft}
  ${frameRight}

  <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#lake)"/>
  <g clip-path="url(#lakeClip)" mask="url(#reflMask)" opacity="0.62">
    <g filter="url(#water)">
      <g transform="translate(0 ${HORIZON * 2}) scale(1 -1)">
        <path d="${far}" fill="url(#farFade)"/>
        <path d="${facets}" fill="url(#lit)" clip-path="url(#massifClip)" opacity="0.92"/>
        <path d="${mid}" fill="${p.mid}"/>
        <path d="${near}" fill="${p.near}"/>
        ${nearTrees}
      </g>
    </g>
  </g>
  ${ripples}
  <ellipse cx="${W * 0.72}" cy="${HORIZON + 22}" rx="150" ry="5" fill="${p.glow}" opacity="0.35" filter="url(#soft)"/>
  <g class="mist" filter="url(#blur)"><ellipse cx="760" cy="253" rx="520" ry="6" fill="${p.mist}" opacity="0.3"/></g>
  <rect y="${HORIZON}" width="${W}" height="1" fill="${p.line}" opacity="0.5"/>
  <rect y="${H - 70}" width="${W}" height="70" fill="url(#vignette)"/>
  ${grass}

  <text x="72" y="108" fill="${p.title}" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="54" letter-spacing="1">Lisandro Venini</text>
  <text x="74" y="146" fill="${p.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" letter-spacing="2.4">FULL-STACK DEVELOPER · MACHINE LEARNING FOR DECISION SUPPORT</text>
  <text x="74" y="172" fill="${p.title}" opacity="0.6" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="14" letter-spacing="1.6">Posadas, Misiones · Argentina</text>
</svg>
`;

writeFileSync(join(out, "banner.svg"), svg);
console.log("banner written");
