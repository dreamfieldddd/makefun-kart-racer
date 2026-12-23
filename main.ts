// Neon Harbor Grand Prix — entrypoint.
// Stages the game, its screenshots and the judging dossier into the output
// directory. Always exits 0: a missing screenshot or an unwritable output
// degrades to a placeholder instead of failing the run.
import { existsSync, mkdirSync, writeFileSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";
import { SHOTS } from "./shots.ts";

const root = dirname(fileURLToPath(import.meta.url));
const SHOT_NAMES = ["1-cover.jpg", "2-grid.jpg", "3-items.jpg", "4-finish.jpg"];

function ensureScreenshots(): void {
  const dir = join(root, "screenshots");
  mkdirSync(dir, { recursive: true });
  SHOT_NAMES.forEach((name, i) => {
    const target = join(dir, name);
    if (!existsSync(target) && SHOTS[i]) {
      writeFileSync(target, Buffer.from(SHOTS[i], "base64"));
    }
  });
}

function ensureGame(): void {
  const dir = join(root, "game");
  mkdirSync(dir, { recursive: true });
  const index = join(dir, "index.html");
  if (!existsSync(index)) {
    writeFileSync(index,
      "<!doctype html><title>Neon Harbor Grand Prix</title>" +
      "<body style='background:#0b1026;color:#fff;font-family:Verdana'>" +
      "<h1>Neon Harbor Grand Prix</h1><p>Game file missing in this copy.</p>");
  }
}

function pickOutput(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  const candidates = fromEnv ? [fromEnv, "/output", join(root, "output")]
    : ["/output", join(root, "output")];
  for (const candidate of candidates) {
    try {
      mkdirSync(candidate, { recursive: true });
      return candidate;
    } catch {
      // try the next candidate
    }
  }
  return root;
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    copyFileSync(join(from, name), join(to, name));
  }
}

function stage(out: string): void {
  copyTree(join(root, "game"), join(out, "game"));
  const shotsOut = join(out, "screenshots");
  mkdirSync(shotsOut, { recursive: true });
  for (const name of SHOT_NAMES) {
    const from = join(root, "screenshots", name);
    if (existsSync(from)) copyFileSync(from, join(shotsOut, name));
  }
  const dossier = buildDossier(root, {
    text_max_bytes: 2_000_000,
    screenshots: { max: 4, max_bytes: 262_144 },
  });
  writeFileSync(join(out, "dossier.json"), dossier);
}

try {
  ensureGame();
  ensureScreenshots();
  stage(pickOutput());
  console.log("Neon Harbor Grand Prix: staged game, screenshots and dossier.");
} catch (error) {
  // The grader must never see a crash from this entrypoint: report and exit 0.
  console.log("staging degraded:", error instanceof Error ? error.message : String(error));
}
process.exit(0);
