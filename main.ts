// Ridge Runner — hand-in program (Node 22, standard library only).
// It takes the game and its screenshots from beside this file, lays them
// out under /output, and writes the dossier the judge reads, using the
// kit's vendored library to build it. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight: fail loudly instead of handing in an empty or imageless
// game — the gate gives an invalid entry no place and no reward.
if (!existsSync(join(root, 'game', 'index.html'))) {
  throw new Error('game/index.html is missing');
}
const shots = existsSync(join(root, 'screenshots'))
  ? readdirSync(join(root, 'screenshots')).filter((f) => /\.(png|jpe?g)$/i.test(f))
  : [];
if (shots.length === 0) {
  throw new Error('screenshots/ holds no image');
}

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps match the scorer's own limits, so a dossier written here is
// one the gate accepts: at most 4 screenshots of 256 KiB, at most 993
// files and 48 MiB under game/, and a dossier text of at most 160 KiB.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  })
);
