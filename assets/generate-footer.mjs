// Draws the profile footer: a quiet sign-off over a glowing horizon line, with no peaks on purpose
// (the banner and the contribution range already carry the mountains).
// Static: run it when the text changes.
// Usage: node assets/generate-footer.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = dirname(fileURLToPath(import.meta.url));
const W = 880;
const H = 124;
const HORIZON = 90;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Gracias por pasar. Armado a mano en Posadas, Misiones, con un mate de por medio.">
  <defs>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1b2b"/><stop offset="0.7" stop-color="#2a465d"/><stop offset="1" stop-color="#9b8470"/></linearGradient>
    <radialGradient id="glow" cx="440" cy="${HORIZON}" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd9a8" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient>
  </defs>
  <g clip-path="url(#card)" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" text-anchor="middle">
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <rect width="${W}" height="${HORIZON}" fill="url(#glow)"/>
    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="#0b1620"/>
    <rect y="${HORIZON}" width="${W}" height="1" fill="#ffe9cc" opacity="0.45"/>
    <text x="${W / 2}" y="44" fill="#f6f1e8" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="26">Gracias por pasar.</text>
    <text x="${W / 2}" y="68" fill="#f1ebdf" font-size="13.5">Armado a mano, con un mate de por medio.</text>
    <text x="${W / 2}" y="${HORIZON + 22}" fill="#f0c28a" font-size="10.5" letter-spacing="2.4">POSADAS · MISIONES · ARGENTINA</text>
  </g>
</svg>
`;

writeFileSync(join(out, "footer.svg"), svg);
console.log("footer written");
