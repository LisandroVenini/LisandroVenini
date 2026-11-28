// Daily profile maintenance:
//   1. Draws one SVG card per project into assets/cards/ (SIGPAP shows its live "last push" date).
//   2. Updates the "last updated" date in README.md.
// Requires Node 18+ (global fetch). No dependencies.
// Usage: GITHUB_USER=<user> [GITHUB_TOKEN=<token>] [README_PATH=README.md] [CARDS_DIR=assets/cards] node scripts/update-profile.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const user = process.env.GITHUB_USER;
const token = process.env.GITHUB_TOKEN;
const readmePath = process.env.README_PATH ?? "README.md";
const cardsDir = process.env.CARDS_DIR ?? "assets/cards";

if (!user) {
  console.error("GITHUB_USER is required");
  process.exit(1);
}

// ---- Data ------------------------------------------------------------------------------------
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

async function lastPush(repo) {
  try {
    const res = await fetch(`https://api.github.com/repos/${user}/${repo}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "profile-cards",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const d = new Date((await res.json()).pushed_at);
    return `Último push · ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  } catch (error) {
    console.warn(`Could not read ${repo}: ${error.message}`);
    return `github.com/${user}/${repo}`;
  }
}

const projects = [
  {
    file: "nicia.svg",
    seed: 3,
    glowX: 0.7,
    title: "Nicia Studio",
    kicker: "ESTUDIO DE COMUNICACIÓN, DISEÑO Y DESARROLLO",
    description: "Marca, comunicación y sistemas a medida para que tu negocio se vea tan bien como trabaja.",
    chips: ["Marca", "Comunicación", "Web y sistemas"],
    note: "nicia.com.ar",
  },
  {
    file: "sigpap.svg",
    seed: 8,
    glowX: 0.3,
    title: "SIGPAP",
    kicker: "PROYECTO FINAL · SISTEMA DE APOYO A LA DECISIÓN",
    description:
      "DSS para una fábrica de muebles: producción, inventario, compras, auditoría y reportes, con machine learning en Python para anticipar desvíos en el cronograma y simular pedidos urgentes.",
    chips: ["Laravel", "Vue 3", "Inertia", "PostgreSQL", "Python"],
    note: await lastPush("SIGPAP"),
  },
  {
    file: "retail.svg",
    seed: 14,
    glowX: 0.55,
    title: "Sistema para retail",
    kicker: "GESTIÓN DE VENTAS Y TIENDA · A MEDIDA",
    description: "Para un local de indumentaria: ventas y gestión de la tienda, con facturación electrónica (ARCA) preparada.",
    chips: ["Laravel", "Vue", "PostgreSQL", "Redis", "Docker"],
    note: "Repositorio privado",
  },
];

// ---- Drawing ---------------------------------------------------------------------------------
const W = 880;
const H = 188;
const PANEL = 250;
const HORIZON = 126;

const rng = (seed) => {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function wrap(text, max) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if ((line + " " + word).trim().length > max) {
      lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

// A pointed little range: each peak is [x, height, slope].
function ridge(seed, peakCount, maxH, baseline) {
  const r = rng(seed);
  const peaks = Array.from({ length: peakCount }, (_, i) => [
    20 + ((i + 0.5) / peakCount) * (PANEL - 40) + (r() - 0.5) * 22,
    maxH * (0.45 + 0.55 * r()),
    0.9 + r() * 0.7,
  ]);
  let d = `M0 ${baseline}`;
  for (let x = 0; x <= PANEL; x += 2) {
    let h = 6;
    for (const [px, ph, slope] of peaks) h = Math.max(h, ph - slope * Math.abs(x - px));
    d += ` L${x} ${(baseline - h).toFixed(1)}`;
  }
  return `${d} L${PANEL} ${baseline} Z`;
}

function trees(seed, baseline) {
  const r = rng(seed + 100);
  let d = "";
  for (let x = 4; x < PANEL; x += 5 + Math.floor(r() * 6)) {
    const h = 9 + r() * 14;
    const w = h * 0.36;
    d += `M${(x - w).toFixed(1)} ${baseline} L${x} ${(baseline - h).toFixed(1)} L${(x + w).toFixed(1)} ${baseline} Z `;
  }
  return d;
}

function card(p, index) {
  const far = ridge(p.seed, 5, 62, HORIZON);
  const lines = wrap(p.description, 70);
  let chipX = PANEL + 28;
  const chips = p.chips
    .map((c) => {
      const w = c.length * 7 + 20;
      const out = `<rect x="${chipX}" y="${H - 40}" width="${w}" height="22" rx="11" fill="#1f3b45"/><text x="${chipX + w / 2}" y="${H - 25}" text-anchor="middle" fill="#a9d3db" font-size="11.5">${esc(c)}</text>`;
      chipX += w + 8;
      return out;
    })
    .join("");
  const glowCx = (p.glowX * PANEL).toFixed(0);
  const id = `c${index}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.title)}. ${esc(p.description)}">
  <defs>
    <clipPath id="${id}-card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <clipPath id="${id}-panel"><rect width="${PANEL}" height="${H}"/></clipPath>
    <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0f1b2b"/><stop offset="0.65" stop-color="#35546b"/><stop offset="1" stop-color="#e9c9a4"/>
    </linearGradient>
    <linearGradient id="${id}-rock" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - 62}" x2="0" y2="${HORIZON}">
      <stop offset="0" stop-color="#d9805a"/><stop offset="0.4" stop-color="#8c7080"/><stop offset="1" stop-color="#3f566a"/>
    </linearGradient>
    <linearGradient id="${id}-lake" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9b494"/><stop offset="1" stop-color="#162f3b"/>
    </linearGradient>
    <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="${HORIZON}" width="${PANEL}" height="${H - HORIZON}"><rect x="0" y="${HORIZON}" width="${PANEL}" height="${H - HORIZON}" fill="url(#${id}-fade)"/></mask>
    <radialGradient id="${id}-glow" cx="${glowCx}" cy="${HORIZON - 10}" r="130" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd9a8" stop-opacity="0.85"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g clip-path="url(#${id}-card)" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">
    <rect width="${W}" height="${H}" fill="#0f1c28"/>
    <g clip-path="url(#${id}-panel)">
      <rect width="${PANEL}" height="${HORIZON}" fill="url(#${id}-sky)"/>
      <rect width="${PANEL}" height="${HORIZON}" fill="url(#${id}-glow)"/>
      <path d="${far}" fill="url(#${id}-rock)"/>
      <path d="${trees(p.seed, HORIZON)}" fill="#12262e"/>
      <rect y="${HORIZON}" width="${PANEL}" height="${H - HORIZON}" fill="url(#${id}-lake)"/>
      <g mask="url(#${id}-mask)" opacity="0.5"><g transform="translate(0 ${HORIZON * 2}) scale(1 -1)"><path d="${far}" fill="url(#${id}-rock)"/></g></g>
      <rect y="${HORIZON}" width="${PANEL}" height="1" fill="#ffe9cc" opacity="0.5"/>
    </g>
    <rect x="${PANEL}" width="1" height="${H}" fill="#ffffff" opacity="0.06"/>

    <text x="${PANEL + 28}" y="38" fill="#f0c28a" font-size="10.5" letter-spacing="2">${esc(p.kicker)}</text>
    <text x="${W - 24}" y="38" text-anchor="end" fill="#8fa4b5" font-size="11.5">${esc(p.note)}</text>
    <text x="${PANEL + 28}" y="70" fill="#f6f1e8" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="27">${esc(p.title)}</text>
    ${lines.map((l, i) => `<text x="${PANEL + 28}" y="${96 + i * 19}" fill="#c9d1d9" font-size="13.5">${esc(l)}</text>`).join("\n    ")}
    ${chips}
  </g>
</svg>
`;
}

await mkdir(cardsDir, { recursive: true });
for (const [i, p] of projects.entries()) await writeFile(join(cardsDir, p.file), card(p, i));
console.log(`cards written to ${cardsDir}`);

// ---- README date -----------------------------------------------------------------------------
const readme = await readFile(readmePath, "utf8");
const updated = readme.replace(
  /(<!--UPDATED:START-->)[\s\S]*?(<!--UPDATED:END-->)/,
  `$1${new Date().toISOString().slice(0, 10)}$2`,
);
if (updated !== readme) {
  await writeFile(readmePath, updated);
  console.log("README date updated");
} else {
  console.log("README unchanged");
}
