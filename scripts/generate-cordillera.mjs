// Draws the last year of GitHub contributions as a mountain range: one peak per week,
// taller when there was more activity, lit gold on the busiest weeks, with four key figures on top.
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
const W = 880;
const H = 300;
const HORIZON = 238;
const MAX_H = 135;
const MARGIN = 24;

const rng = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const SERIF = "ui-serif, Georgia, 'Times New Roman', serif";

const p = {
  sky: ["#0f1b2b", "#35546b", "#e9c9a4"],
  glow: "#ffd9a8",
  rockTop: "#d9805a",
  rockMid: "#8c7080",
  rockLow: "#4a6074",
  lit: "#f0a272",
  mist: "#f3e2cc",
  title: "#f6f1e8",
  accent: "#f0c28a",
  muted: "#8fa4b5",
  chip: "#a9d3db",
  ground: "#0b1620",
};

const calendar = await fetchCalendar();
const weeks = calendar.weeks.map((w) => ({
  firstDay: w.firstDay,
  total: w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0),
}));
const n = weeks.length;
const max = Math.max(1, ...weeks.map((w) => w.total));
const best = weeks.findIndex((w) => w.total === max);
const activeWeeks = weeks.filter((w) => w.total > 0).length;

// Longest run of consecutive days with at least one contribution.
let streak = 0;
let run = 0;
for (const w of calendar.weeks) {
  for (const d of w.contributionDays) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
}

const step = (W - 2 * MARGIN) / (n - 1);
const r = rng(11);
const peaks = weeks.map((w) => ({
  h: w.total === 0 ? 5 : 9 + (MAX_H - 9) * Math.pow(w.total / max, 0.42),
  t: w.total / max,
  week: w,
}));
peaks.forEach((pk, i) => (pk.x = MARGIN + i * step + (r() - 0.5) * step * 0.3));
const tipY = (pk) => HORIZON - pk.h;

// Ridge: a pointed tip per week, with valleys between neighbours.
const edge = HORIZON - 4;
const ridge = [[0, edge]];
const valleys = [];
peaks.forEach((pk, i) => {
  ridge.push([pk.x, tipY(pk)]);
  const next = peaks[i + 1];
  if (next) {
    const vx = (pk.x + next.x) / 2 + (r() - 0.5) * step * 0.2;
    const vy = HORIZON - 0.5 * Math.min(pk.h, next.h) - 1;
    ridge.push([vx, vy]);
    valleys.push([vx, vy]);
  }
});
ridge.push([W, edge]);
const f = (v) => v.toFixed(1);
const ridgePath = `M0 ${HORIZON} ${ridge.map(([x, y]) => `L${f(x)} ${f(y)}`).join(" ")} L${W} ${HORIZON} Z`;

// Sunlit right-hand faces, and a gold wash over the busiest weeks.
let facets = "";
let gold = "";
peaks.forEach((pk, i) => {
  const v = valleys[i];
  const left = valleys[i - 1] ?? [0, edge];
  if (v) {
    const o = (0.3 + 0.6 * (pk.h / MAX_H)).toFixed(2);
    facets += `<path d="M${f(pk.x)} ${f(tipY(pk))} L${f(v[0])} ${f(v[1])} L${f(v[0])} ${HORIZON} L${f(pk.x + 2)} ${HORIZON} Z" fill="url(#lit)" opacity="${o}"/>`;
  }
  if (pk.t > 0.12) {
    const right = v ?? [W, edge];
    const o = Math.min(0.9, 0.25 + 0.7 * pk.t).toFixed(2);
    gold += `<path d="M${f(left[0])} ${f(left[1])} L${f(pk.x)} ${f(tipY(pk))} L${f(right[0])} ${f(right[1])} L${f(right[0])} ${HORIZON} L${f(left[0])} ${HORIZON} Z" fill="url(#gold)" opacity="${o}"/>`;
  }
});

// A few faint stars, kept clear of the figures.
const sr = rng(5);
let stars = "";
for (let i = 0; i < 22; i++) {
  const x = sr() * W;
  const y = 82 + sr() * 44;
  stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.5 + sr() * 0.8).toFixed(1)}" fill="${p.title}" opacity="${(0.2 + sr() * 0.4).toFixed(2)}"/>`;
}

// Month ticks and labels on the ground strip, where the month changes (the first, partial month is skipped).
let months = "";
let lastMonth = new Date(`${weeks[0].firstDay}T00:00:00Z`).getUTCMonth();
weeks.forEach((w, i) => {
  const m = new Date(`${w.firstDay}T00:00:00Z`).getUTCMonth();
  if (m !== lastMonth && peaks[i].x < W - 46) {
    const x = peaks[i].x.toFixed(0);
    months += `<rect x="${x}" y="${HORIZON + 1}" width="1" height="8" fill="${p.accent}" opacity="0.55"/><text x="${Number(x) + 5}" y="${HORIZON + 24}">${MONTHS[m]}</text>`;
  }
  lastMonth = m;
});

const bestMonth = MONTHS[new Date(`${weeks[best].firstDay}T00:00:00Z`).getUTCMonth()].toUpperCase();
const total = calendar.totalContributions.toLocaleString("es-AR");
const bestPeak = peaks[best];
const glowCx = bestPeak.x.toFixed(0);
const glowCy = (tipY(bestPeak) + 40).toFixed(0);

const stats = [
  [`CONTRIBUCIONES EN EL AÑO`, total, ""],
  [`SEMANA MÁS ALTA · ${bestMonth}`, String(max), ""],
  [`SEMANAS ACTIVAS`, String(activeWeeks), ` de ${n}`],
  [`RACHA MÁS LARGA`, String(streak), streak === 1 ? " día" : " días"],
];
const COL = (W - 64) / 4;
const statsSvg = stats
  .map(([label, value, unit], i) => {
    const x = 32 + i * COL;
    return `${i > 0 ? `<rect x="${f(x - 14)}" y="24" width="1" height="50" fill="#fff" opacity="0.08"/>` : ""}<text x="${f(x)}" y="38" fill="${p.accent}" font-size="10.5" letter-spacing="1.8">${label}</text><text x="${f(x)}" y="68" fill="${p.title}" font-family="${SERIF}" font-size="30">${value}<tspan fill="${p.muted}" font-family="${SANS}" font-size="14">${unit}</tspan></text>`;
  })
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${total} contribuciones en el último año, dibujadas como una cordillera de un pico por semana. Semana más alta: ${max} en ${bestMonth.toLowerCase()}. Semanas activas: ${activeWeeks} de ${n}. Racha más larga: ${streak} ${streak === 1 ? "día" : "días"}.">
  <defs>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/><stop offset="0.62" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient>
    <linearGradient id="rock" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - MAX_H}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="${p.rockTop}"/><stop offset="0.3" stop-color="${p.rockMid}"/><stop offset="0.58" stop-color="${p.rockLow}"/><stop offset="1" stop-color="#2a4152"/>
    </linearGradient>
    <linearGradient id="lit" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - MAX_H}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="${p.lit}"/><stop offset="0.6" stop-color="#b8706a" stop-opacity="0.8"/><stop offset="1" stop-color="${p.rockMid}" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - MAX_H}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="#ffd9a8"/><stop offset="0.45" stop-color="${p.accent}" stop-opacity="0.75"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="glow" cx="${glowCx}" cy="${glowCy}" r="190" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="0.75"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="rangeClip"><path d="${ridgePath}"/></clipPath>
    <filter id="blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <style>
      .mist { animation: drift 24s ease-in-out infinite alternate; }
      @keyframes drift { from { transform: translateX(-30px); } to { transform: translateX(30px); } }
      @media (prefers-reduced-motion: reduce) { .mist { animation: none; } }
      .months text { font: 600 12.5px ${SANS}; letter-spacing: 1px; fill: ${p.chip}; }
    </style>
  </defs>

  <g clip-path="url(#card)" font-family="${SANS}">
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    ${stars}
    <rect width="${W}" height="${HORIZON}" fill="url(#glow)"/>

    <path d="${ridgePath}" fill="url(#rock)"/>
    <g clip-path="url(#rangeClip)">${facets}${gold}</g>
    <g class="mist" filter="url(#blur)"><ellipse cx="${W / 2}" cy="${HORIZON - 3}" rx="360" ry="8" fill="${p.mist}" opacity="0.14"/></g>

    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="${p.ground}"/>
    <rect y="${HORIZON}" width="${W}" height="1" fill="#ffe9cc" opacity="0.45"/>
    <g class="months">${months}</g>

    <line x1="${f(bestPeak.x)}" y1="${f(tipY(bestPeak) - 2)}" x2="${f(bestPeak.x)}" y2="${f(tipY(bestPeak) - 20)}" stroke="${p.accent}" stroke-width="1.4"/>
    <path d="M${f(bestPeak.x)} ${f(tipY(bestPeak) - 20)} l11 4 l-11 4 Z" fill="${p.accent}"/>

    ${statsSvg}
  </g>
</svg>
`;

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, svg);
console.log(`cordillera written: ${n} weeks, ${calendar.totalContributions} contributions, best week ${max}, active weeks ${activeWeeks}, streak ${streak}`);
