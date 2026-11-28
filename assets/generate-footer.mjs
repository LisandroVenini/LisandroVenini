// Draws the profile footer: a quiet strip of distant peaks under a short sign-off.
// Static: run it when the text changes.
// Usage: node assets/generate-footer.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = dirname(fileURLToPath(import.meta.url));
const W = 880;
const H = 150;
const HORIZON = 118;

const rng = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// Two layers of pointed peaks, the far one paler, so the strip keeps its calm.
function ridge(seed, count, maxH, baseline) {
  const r = rng(seed);
  const peaks = Array.from({ length: count }, (_, i) => [
    ((i + 0.5) / count) * W + (r() - 0.5) * 36,
    maxH * (0.35 + 0.65 * r()),
    0.8 + r() * 0.8,
  ]);
  let d = `M0 ${baseline}`;
  for (let x = 0; x <= W; x += 3) {
    let h = 3;
    for (const [px, ph, slope] of peaks) h = Math.max(h, ph - slope * Math.abs(x - px));
    d += ` L${x} ${(baseline - h).toFixed(1)}`;
  }
  return `${d} L${W} ${baseline} Z`;
}

const sr = rng(9);
let stars = "";
for (let i = 0; i < 26; i++) {
  stars += `<circle cx="${(sr() * W).toFixed(0)}" cy="${(sr() * 52).toFixed(0)}" r="${(0.5 + sr() * 0.8).toFixed(1)}" fill="#f6f1e8" opacity="${(0.2 + sr() * 0.4).toFixed(2)}"/>`;
}

const far = ridge(4, 16, 46, HORIZON);
const near = ridge(21, 11, 26, HORIZON);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Gracias por pasar. Armado a mano en Posadas, Misiones, con un mate de por medio.">
  <defs>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="12"/></clipPath>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1b2b"/><stop offset="0.6" stop-color="#35546b"/><stop offset="1" stop-color="#e9c9a4"/></linearGradient>
    <radialGradient id="glow" cx="440" cy="${HORIZON}" r="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd9a8" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="rock" gradientUnits="userSpaceOnUse" x1="0" y1="${HORIZON - 46}" x2="0" y2="${HORIZON}"><stop offset="0" stop-color="#c98a78"/><stop offset="0.5" stop-color="#7d6f80"/><stop offset="1" stop-color="#3f566a"/></linearGradient>
  </defs>
  <g clip-path="url(#card)" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" text-anchor="middle">
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    ${stars}
    <rect width="${W}" height="${HORIZON}" fill="url(#glow)"/>
    <path d="${far}" fill="url(#rock)" opacity="0.85"/>
    <path d="${near}" fill="#1d3340"/>
    <rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="#0b1620"/>
    <rect y="${HORIZON}" width="${W}" height="1" fill="#ffe9cc" opacity="0.45"/>
    <text x="${W / 2}" y="52" fill="#f6f1e8" font-family="ui-serif, Georgia, 'Times New Roman', serif" font-size="26">Gracias por pasar.</text>
    <text x="${W / 2}" y="76" fill="#f1ebdf" font-size="13.5">Armado a mano, con un mate de por medio.</text>
    <text x="${W / 2}" y="${HORIZON + 22}" fill="#f0c28a" font-size="10.5" letter-spacing="2.4">POSADAS · MISIONES · ARGENTINA</text>
  </g>
</svg>
`;

writeFileSync(join(out, "footer.svg"), svg);
console.log("footer written");
