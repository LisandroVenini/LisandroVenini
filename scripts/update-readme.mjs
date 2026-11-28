// Updates the dynamic sections of README.md. Requires Node 18+ (global fetch). No dependencies.
// Usage: GITHUB_USER=<user> [GITHUB_TOKEN=<token>] [README_PATH=<path>] node scripts/update-readme.mjs
import { readFile, writeFile } from "node:fs/promises";

const user = process.env.GITHUB_USER;
const token = process.env.GITHUB_TOKEN;
const readmePath = process.env.README_PATH ?? "README.md";
const MAX_REPOS = 5;

if (!user) {
  console.error("GITHUB_USER is required");
  process.exit(1);
}

async function fetchRepos() {
  const url = `https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=pushed&per_page=30&type=owner`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "profile-readme-updater",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}`);
  return res.json();
}

const escapeCell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

function renderRepos(repos) {
  const rows = repos
    .filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== user.toLowerCase())
    .slice(0, MAX_REPOS)
    .map((r) => {
      const pushed = r.pushed_at.slice(0, 10);
      const description = escapeCell(r.description) || "Sin descripción";
      return `| [**${r.name}**](${r.html_url}) | ${description} | ${r.language ?? "—"} | ⭐ ${r.stargazers_count} | ${pushed} |`;
    });
  if (rows.length === 0) return "_Todavía no hay repositorios públicos._";
  return ["| Repositorio | Descripción | Lenguaje | Estrellas | Último push |", "| --- | --- | --- | --- | --- |", ...rows].join("\n");
}

function replaceBetween(content, name, body) {
  const pattern = new RegExp(`(<!--${name}:START-->)[\\s\\S]*?(<!--${name}:END-->)`);
  if (!pattern.test(content)) throw new Error(`Markers for ${name} not found in README`);
  return content.replace(pattern, (_, start, end) => `${start}\n${body}\n${end}`);
}

const readme = await readFile(readmePath, "utf8");
const repos = await fetchRepos();
let updated = replaceBetween(readme, "RECENT_REPOS", renderRepos(repos));
// Inline marker (no surrounding newlines)
updated = updated.replace(
  /(<!--UPDATED:START-->)[\s\S]*?(<!--UPDATED:END-->)/,
  `$1${new Date().toISOString().slice(0, 10)}$2`,
);

if (updated !== readme) {
  await writeFile(readmePath, updated);
  console.log("README updated");
} else {
  console.log("No changes");
}
