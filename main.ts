// main.ts — hands in Lantern Labyrinth: copies the static maze game and its
// screenshots into the output directory and writes dossier.json beside them
// with the kit's buildDossier, byte for byte as the scorer rebuilds it.

import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyEntryTree(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) {
    throw new Error(`entry is missing its ${name}/ directory`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

function handInMazeGame(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  chmodSync(join(outputDir, 'dossier.json'), 0o644);
  console.log(`Lantern Labyrinth handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

handInMazeGame();
