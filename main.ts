// Starfall Drift — hand-in program (Node 22, standard library only).
// The game is the static site in game/ beside this file: it plays offline
// in a desktop browser with no build step and no network calls. Running
// this program copies game/ and screenshots/ into the output directory
// and writes dossier.json there with the vendored make.fun library,
// exactly as the grader expects.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Without MAKEFUN_OUTPUT_DIR the output directory is /output.)
// Play it locally with: node serve.ts  →  http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed scorer applies: screenshots at most 4 files of
// 256 KiB each, game/ at most 993 entries and 48 MiB, paths under game/
// at most 1000 UTF-8 bytes, dossier text capped at 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  if (!existsSync(join(rootDir, 'game'))) {
    console.error('main.ts: game/ is missing — nothing to hand in.');
    process.exitCode = 1;
    return;
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(join(rootDir, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(rootDir, 'screenshots'))) {
    cpSync(join(rootDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Starfall Drift handed in to ${outDir} (game/, screenshots/, dossier.json).`);
}

handIn();
