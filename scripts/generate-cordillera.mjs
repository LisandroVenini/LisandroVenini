// Draws the last year of GitHub contributions as a mountain range: one peak per week,
// taller when there was more activity. The most active week gets the sunrise behind it.
// Requires Node 18+ (global fetch). No dependencies.
// Usage: GITHUB_USER=<user> GITHUB_TOKEN=<token> [OUT_PATH=dist/cordillera.svg] node scripts/generate-cordillera.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const user = process.env.GITHUB_USER;
const token = process.env.GITHUB_TOKEN;
const outPath = process.env.OUT_PATH ?? "dist/cordillera.svg";

if (!user || !token) {
  console.error("GITHUB_USER and GITHUB_TOKEN are required");
  process.exit(1);
}

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { firstDay contributionDays { contributionCount } }
      }
    }
  }
}`;

async function fetchCalendar() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-cordillera",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: user } }),
  });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}`);
  const json = await res.json();
  const calendar = json.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) throw new Error(`No contribution calendar in response: ${JSON.stringify(json.errors ?? {})}`);
  return calendar;
}

// ---- Geometry -------------------------------------------------------------------------------
const W = 1280;
const H = 320;
const HORIZON = 235;
const MAX_H = 120;
const MARGIN = 40;

const rng = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const p = {
  sky: ["#0f1b2b", "#35546b", "#e9c9a4"],
  lake: ["#d9b494", "#162f3b"],
  glow: "#ffd9a8",
  rockTop: "#d9805a",
  rockMid: "#8c7080",
  rockLow: "#4a6074",
  haze: "#9c9a9a",
  lit: "#f0a272",
  mist: "#f3e2cc",
  title: "#f6f1e8",
  accent: "#f0c28a",
};

const calendar = await fetchCalendar();
const weeks = calendar.weeks.map((w) => ({
  firstDay: w.firstDay,
  total: w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0),
}));
const max = Math.max(1, ...weeks.map((w) => w.total));
const best = weeks.findIndex((w) => w.total === max);
const n = weeks.length;
const step = (W - 2 * MARGIN) / (n - 1);

const r = rng(11);
const peaks = weeks.map((w, i) => ({
  x: MARGIN + i * step + (r() - 0.5) * step * 0.35,
  h: 9 + (MAX_H - 9) * Math.pow(w.total / max, 0.42),
  week: w,
}));
const tipY = (pk) => HORIZON - pk.h;

// Ridge: a pointed tip per week, with valleys between neighbours.
const ridge = [[0, HORIZON - 6]];
const valleys = [];
peaks.forEach((pk, i) => {
  ridge.push([pk.x, tipY(pk)]);
  const next = peaks[i + 1];
  if (next) {
    const vx = (pk.x + next.x) / 2 + (r() - 0.5) * step * 0.3;
    const vy = HORIZON - 0.3 * Math.min(pk.h, next.h) - 2;
    ridge.push([vx, vy]);
    valleys.push([vx, vy]);
  }
});
ridge.push([W, HORIZON - 6]);
const ridgePath = `M0 ${HORIZON} ${ridge.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} L${W} ${HORIZON} Z`;

// Sunlit right-hand faces, brighter on the taller peaks.
let facets = "";
peaks.forEach((pk, i) => {
  const v = valleys[i];
  if (!v) return;
  const o = (0.35 + 0.6 * (pk.h / MAX_H)).toFixed(2);
  facets += `<path d="M${pk.x.toFixed(1)} ${tipY(pk).toFixed(1)} L${v[0].toFixed(1)} ${v[1].toFixed(1)} L${v[0].toFixed(1)} ${HORIZON} L${(pk.x + 3).toFixed(1)} ${HORIZON} Z" fill="url(#lit)" opacity="${o}"/>`;
});

// Stars in the dark upper sky.
const sr = rng(5);
let stars = "";
for (let i = 0; i < 46; i++) {
  const x = sr() * W;
  const y = sr() * 90;
  const o = (0.25 + sr() * 0.5) * (1 - y / 120);
  stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.5 + sr() * 0.9).toFixed(1)}" fill="#f6f1e8" opacity="${o.toFixed(2)}"/>`;
}

// Month labels where the month changes.
let labels = "";
let lastMonth = -1;
weeks.forEach((w, i) => {
  const m = new Date(`${w.firstDay}T00:00:00Z`).getUTCMonth();
  if (m !== lastMonth && i > 0 && i < n - 2) {
    labels += `<text x="${peaks[i].x.toFixed(0)}" y="${HORIZON + 16}" text-anchor="middle">${MONTHS[m]}</text>`;
  }
  lastMonth = m;
});

const total = calendar.totalContributions.toLocaleString("es-AR");
const bestPeak = peaks[best];
const flagX = Math.min(Math.max(bestPeak.x, 150), W - 150);
const glowCx = (bestPeak.x / W).toFixed(3);
const glowCy = ((tipY(bestPeak) + 30) / H).toFixed(3);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${total} contribuciones en el último año, dibujadas como una cordillera: un pico por semana.">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/><stop offset="0.6" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.lake[0]}"/><stop offset="1" stop-color="${p.lake[1]}"/>
    </linearGradient>
    <linearGradient id="rock" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - MAX_H}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="${p.rockTop}"/><stop offset="0.3" stop-color="${p.rockMid}"/><stop offset="0.58" stop-color="${p.rockLow}"/><stop offset="1" stop-color="#2a4152"/>
    </linearGradient>
    <linearGradient id="lit" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - MAX_H}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="${p.lit}"/><stop offset="0.6" stop-color="#b8706a" stop-opacity="0.8"/><stop offset="1" stop-color="${p.rockMid}" stop-opacity="0.2"/>
    </linearGradient>
    <radialGradient id="glow" cx="${glowCx}" cy="${glowCy}" r="0.34">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="0.9"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fadeDown" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="reflMask" maskUnits="userSpaceOnUse" x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}">
      <rect x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#fadeDown)"/>
    </mask>
    <clipPath id="rangeClip"><path d="${ridgePath}"/></clipPath>
    <clipPath id="lakeClip"><rect x="0" y="${HORIZON}" width="${W}" height="${H - HORIZON}"/></clipPath>
    <filter id="blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="1.4"/></filter>
    <filter id="water" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.003 0.09" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="0.8 0.3"/>
    </filter>
    <style>
      .mist { animation: drift 24s ease-in-out infinite alternate; }
      @keyframes drift { from { transform: translateX(-45px); } to { transform: translateX(45px); } }
      @media (prefers-reduced-motion: reduce) { .mist { animation: none; } }
      .lbl text { font: 600 13px system-ui, -apple-system, 'Segoe UI', sans-serif; letter-spacing: 1.2px; fill: #1d3340; opacity: 0.9; }
    </style>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <rect width="${W}" height="${HORIZON}" fill="url(#glow)"/>

  <path d="${ridgePath}" fill="url(#rock)"/>
  <g clip-path="url(#rangeClip)">${facets}</g>
  <g class="mist" filter="url(#blur)"><ellipse cx="640" cy="${HORIZON - 4}" rx="560" ry="10" fill="${p.mist}" opacity="0.16"/></g>

  <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#lake)"/>
  <g clip-path="url(#lakeClip)" mask="url(#reflMask)" opacity="0.5">
    <g filter="url(#water)">
      <g transform="translate(0 ${HORIZON * 2}) scale(1 -1)">
        <path d="${ridgePath}" fill="url(#rock)"/>
        <g clip-path="url(#rangeClip)">${facets}</g>
      </g>
    </g>
  </g>
  <rect y="${HORIZON}" width="${W}" height="1" fill="#ffe9cc" opacity="0.5"/>
  <g class="lbl">${labels}</g>

  <line x1="${bestPeak.x.toFixed(1)}" y1="${(tipY(bestPeak) - 2).toFixed(1)}" x2="${bestPeak.x.toFixed(1)}" y2="${(tipY(bestPeak) - 20).toFixed(1)}" stroke="${p.accent}" stroke-width="1.4"/>
  <path d="M${bestPeak.x.toFixed(1)} ${(tipY(bestPeak) - 20).toFixed(1)} l11 4 l-11 4 Z" fill="${p.accent}"/>
  <text x="${flagX.toFixed(0)}" y="${(tipY(bestPeak) - 30).toFixed(1)}" text-anchor="middle" fill="${p.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" font-weight="600" letter-spacing="1.6">SEMANA MÁS ALTA · ${max}</text>

  <text x="48" y="62" fill="${p.title}" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="44" letter-spacing="1">${total}</text>
  <text x="50" y="88" fill="${p.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="14" letter-spacing="2.4">CONTRIBUCIONES EN EL ÚLTIMO AÑO</text>
</svg>
`;

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, svg);
console.log(`cordillera written: ${n} weeks, ${calendar.totalContributions} contributions, best week ${max}`);
