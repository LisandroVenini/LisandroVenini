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
    glowX: 0.7,
    title: "Nicia Studio",
    kicker: "ESTUDIO DE COMUNICACIÓN, DISEÑO Y DESARROLLO",
    description: "Marca, comunicación y sistemas a medida para que tu negocio se vea tan bien como trabaja.",
    chips: ["Marca", "Comunicación", "Web y sistemas"],
    note: "nicia.com.ar",
  },
  {
    file: "sigpap.svg",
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
const H = 170;
const PAD = 32;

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

// A card is flat on purpose: only a warm glow rising from the bottom, at a different spot per project.
function card(p, index) {
  const lines = wrap(p.description, 110);
  let chipX = PAD;
  const chips = p.chips
    .map((c) => {
      const w = c.length * 7 + 20;
      const out = `<rect x="${chipX}" y="${H - 42}" width="${w}" height="22" rx="11" fill="#1f3b45"/><text x="${chipX + w / 2}" y="${H - 27}" text-anchor="middle" fill="#a9d3db" font-size="11.5">${esc(c)}</text>`;
      chipX += w + 8;
      return out;
    })
    .join("");
  const id = `c${index}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.title)}. ${esc(p.description)}">
  <defs>
    <clipPath id="${id}-card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <radialGradient id="${id}-glow" cx="${(p.glowX * W).toFixed(0)}" cy="${H + 30}" r="340" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd9a8" stop-opacity="0.2"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g clip-path="url(#${id}-card)" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">
    <rect width="${W}" height="${H}" fill="#0f1c28"/>
    <rect width="${W}" height="${H}" fill="url(#${id}-glow)"/>
    <rect x="${PAD}" width="28" height="2" fill="#f0c28a"/>

    <text x="${PAD}" y="38" fill="#f0c28a" font-size="10.5" letter-spacing="2">${esc(p.kicker)}</text>
    <text x="${W - PAD}" y="38" text-anchor="end" fill="#8fa4b5" font-size="11.5">${esc(p.note)}</text>
    <text x="${PAD}" y="70" fill="#f6f1e8" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="27">${esc(p.title)}</text>
    ${lines.map((l, i) => `<text x="${PAD}" y="${94 + i * 19}" fill="#c9d1d9" font-size="13.5">${esc(l)}</text>`).join("\n    ")}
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
