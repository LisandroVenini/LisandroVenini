// Draws the "Con qué trabajo" card: the technologies I know best are lit by the sunrise (gold),
// the rest are grouped by role. Static: run it when the stack changes.
// Usage: node assets/generate-stack.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = dirname(fileURLToPath(import.meta.url));
const W = 880;
const H = 250;

const FEATURED = ["PHP", "Laravel"];
const GROUPS = [
  ["FRONTEND", ["Vue", "JavaScript", "TypeScript", "React", "Tailwind"]],
  ["BACKEND Y DATOS", ["Node.js", "PostgreSQL", "Redis"]],
  ["HERRAMIENTAS", ["Docker", "Git", "Linux", "Neovim"]],
];

const CHIP_FONT = 15;
const charW = 8.3;
const chipW = (t) => Math.round(t.length * charW + 28);

let rows = "";
GROUPS.forEach(([label, items], i) => {
  const y = 58 + i * 64;
  rows += `<text x="336" y="${y}" fill="#f0c28a" font-size="11.5" letter-spacing="2.2">${label}</text>`;
  let x = 336;
  for (const t of items) {
    const w = chipW(t);
    rows += `<rect x="${x}" y="${y + 12}" width="${w}" height="30" rx="15" fill="#1f3b45"/><text x="${x + w / 2}" y="${y + 32}" text-anchor="middle" fill="#a9d3db" font-size="${CHIP_FONT}" textLength="${w - 28}" lengthAdjust="spacingAndGlyphs">${t}</text>`;
    x += w + 8;
  }
});

const featuredW = [150, 214];
const featured = FEATURED.map(
  (t, i) => `<rect x="32" y="${72 + i * 82}" width="${featuredW[i]}" height="68" rx="34" fill="url(#gold)" stroke="#f0c28a" stroke-width="1.5" filter="url(#glow)"/><text x="${32 + featuredW[i] / 2}" y="${72 + i * 82 + 44}" text-anchor="middle" fill="#fbf4e6" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="32" textLength="${featuredW[i] - 56}" lengthAdjust="spacingAndGlyphs">${t}</text>`,
).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Con qué trabajo. Lo que mejor conozco: PHP y Laravel. Frontend: Vue, JavaScript, TypeScript, React, Tailwind. Backend y datos: Node.js, PostgreSQL, Redis. Herramientas: Docker, Git, Linux, Neovim.">
  <defs>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4430"/><stop offset="1" stop-color="#2f2a2c"/></linearGradient>
    <radialGradient id="sun" cx="150" cy="130" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd9a8" stop-opacity="0.22"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient>
    <filter id="glow" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="7" result="b"/><feFlood flood-color="#f0c28a" flood-opacity="0.35"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <g clip-path="url(#card)" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">
    <rect width="${W}" height="${H}" fill="#0f1c28"/>
    <rect width="${W}" height="${H}" fill="url(#sun)"/>
    <text x="32" y="52" fill="#f0c28a" font-size="11.5" letter-spacing="2.2">LO QUE MEJOR CONOZCO</text>
    ${featured}
    <rect x="296" y="36" width="1" height="${H - 72}" fill="#ffffff" opacity="0.08"/>
    ${rows}
  </g>
</svg>
`;

writeFileSync(join(out, "stack.svg"), svg);
console.log("stack written");
