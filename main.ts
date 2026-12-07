// Entry hand-in script for The Bell of Saltmarsh (Node 22, standard library only).
// Copies game/ and screenshots/ deterministically into MAKEFUN_OUTPUT_DIR (or /output),
// validates gate limits (file count, byte budgets, screenshot count/sizes, dossier cap),
// and writes /output/dossier.json via the unchanged vendored makefun-game.ts library.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, readGameTree, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const DOSSIER_GATE_MAX_BYTES = 1572864; // 1.5 MiB competition gate cap

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectory(source: string, target: string): void {
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) {
    cpSync(source, target, { recursive: true });
  }
}

/** Lists non-hidden screenshot files in deterministic code-unit order and checks basic caps. */
function verifyScreenshots(outDir: string): string[] {
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir)) return ['screenshots/ directory is missing'];
  const names = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const problems: string[] = [];
  if (names.length < 3 || names.length > 4) {
    problems.push(`screenshots/ must hold 3 to 4 images (found ${names.length})`);
  }
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: invalid filename characters`);
    }
    const st = lstatSync(join(shotsDir, name));
    if (!st.isFile()) {
      problems.push(`screenshots/${name}: not a regular file`);
    } else if (st.size > 262144) {
      problems.push(`screenshots/${name}: ${st.size} bytes exceeds 262144-byte cap`);
    }
  }
  return problems;
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyDirectory(join(ROOT_DIR, 'game'), join(OUTPUT_DIR, 'game'));
  copyDirectory(join(ROOT_DIR, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  const shotIssues = verifyScreenshots(OUTPUT_DIR);
  if (shotIssues.length > 0) {
    console.error(`main.ts: screenshot pre-check failed:\n  ${shotIssues.join('\n  ')}`);
    process.exitCode = 1;
    return;
  }

  try {
    // Verify game/ tree against all scorer caps before building the canonical dossier.
    readGameTree(join(OUTPUT_DIR, 'game'), GATE_CAPS);
    const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
    if (dossierBytes.byteLength > DOSSIER_GATE_MAX_BYTES) {
      console.error(`main.ts: dossier.json is ${dossierBytes.byteLength} bytes (max ${DOSSIER_GATE_MAX_BYTES})`);
      process.exitCode = 1;
      return;
    }
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`main.ts: buildDossier refused entry (${error.limit ?? 'rule'}): ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

main();
