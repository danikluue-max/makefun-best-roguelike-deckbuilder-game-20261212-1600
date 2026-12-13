// BRASS & BRINE — entry hand-in program (Node 22, standard library only).
// The playable game lives in game/ as plain static files. This program copies
// game/ and screenshots/ next to itself into the output folder (the grader's
// /output, or MAKEFUN_OUTPUT_DIR when set locally) and writes dossier.json
// there using the vendored make.fun library, so the judge reads exactly the
// sources and screenshots that were handed in.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:   node serve.ts   then open the printed address.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Copy one folder of the entry into the output, creating the output first. */
function copyEntryFolder(name: string): void {
  const from = join(entryDir, name);
  if (!existsSync(from)) throw new Error(`entry is missing its ${name}/ folder`);
  mkdirSync(outputDir, { recursive: true });
  cpSync(from, join(outputDir, name), { recursive: true });
}

copyEntryFolder('game');
copyEntryFolder('screenshots');

// The scorer's caps for this bounty: dossier text budget, at most four
// screenshots of 256 KiB each, and the game-tree size limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`entry refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
