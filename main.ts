// TWINLIGHT ATELIER — entry program for the make.fun bounty
// "Make the best spot the difference game"
// (best-spot-the-difference-game-20261215-0400).
//
// The game itself is the static site under game/: two richly illustrated
// panels — the original painting and the master forger's copy — rendered
// from seeded procedural scenes across five families (amber atelier, teal
// harbor, crimson theatre, emerald greenhouse, violet observatory). The
// player inspects both panels with mouse, keyboard and a twin-lens loupe,
// marks the 5–9 real mutations the forger hid in each of 15 levels, and
// races the clock while mistakes, hints, combo streaks and the inspector's
// commentary ticker keep the pressure on. It plays offline in desktop
// Chrome with no network request and no library; every sound is
// synthesised with WebAudio and progress lives in localStorage.
//
// This program hands the entry in. It copies game/ and screenshots/ from
// beside this file into the output directory (MAKEFUN_OUTPUT_DIR, or
// /output in the grader) and writes dossier.json there with the vendored
// make.fun library, under the scorer's caps. Before copying, it inspects
// the entry the way the judge will: the game entry page must exist, the
// screenshots must be 3–4 PNG/JPEG renders inside the byte caps, and no
// file under game/ may reach outside the folder. Any problem is reported
// with the offending path and the program exits non-zero without writing
// a dossier, so a broken entry fails loudly here instead of silently at
// grading time.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Hand it in locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text outline, screenshot count/size, and the
// game tree's file count, total bytes and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every plain file under `dir`, as paths relative to `dir`, sorted. */
function listFiles(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(dir, full));
    }
  };
  walk(dir);
  return found.sort();
}

/**
 * Inspect the entry before handing it in and return one line per problem:
 * a missing game page, the wrong number of screenshots, a screenshot over
 * its byte cap or not really a PNG/JPEG, or a game file that references
 * the network (the game must play fully offline).
 */
function inspectEntry(): string[] {
  const problems: string[] = [];
  const gameDir = join(entryRoot, 'game');
  const shotsDir = join(entryRoot, 'screenshots');

  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  }

  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (the bounty asks for 3 or 4)`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > caps.screenshots!.max_bytes!) {
      problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
    }
    if (!/\.(png|jpe?g)$/i.test(name)) {
      problems.push(`screenshots/${name} is not a PNG or JPEG`);
    } else {
      // Trust the magic bytes, not the extension: a renamed text file
      // would pass the name check and then fail in front of the judge.
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`screenshots/${name} has neither PNG nor JPEG magic bytes`);
      }
    }
  }

  if (existsSync(gameDir)) {
    // The game must play offline: no http(s) references, no protocol-
    // relative loads, and no fetch/XHR/WebSocket calls in its sources.
    const networkPatterns: Array<[RegExp, string]> = [
      [/https?:\/\//, 'an http(s) URL'],
      [/(?:src|href)\s*=\s*["']\/\//, 'a protocol-relative load'],
      [/\bfetch\s*\(/, 'a fetch() call'],
      [/XMLHttpRequest|WebSocket|EventSource/, 'a network API'],
      [/@import\s+url\(/, 'a CSS @import'],
    ];
    for (const rel of listFiles(gameDir)) {
      if (!/\.(html|js|mjs|css)$/.test(rel)) continue;
      const text = readFileSync(join(gameDir, rel), 'utf8');
      for (const [pattern, what] of networkPatterns) {
        if (pattern.test(text)) {
          problems.push(`game/${rel} contains ${what} (the game must play offline)`);
        }
      }
    }
  }
  return problems;
}

const problems = inspectEntry();
if (problems.length > 0) {
  console.error('main.ts: entry inspection failed, no dossier written:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(join(entryRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const gameFiles = listFiles(join(entryRoot, 'game'));
  const gameBytes = gameFiles.reduce(
    (sum, rel) => sum + statSync(join(entryRoot, 'game', rel)).size,
    0,
  );
  console.log(
    `TWINLIGHT ATELIER handed in: ${gameFiles.length} game files ` +
      `(${gameBytes.toLocaleString('en-US')} bytes), dossier.json ` +
      `${dossier.length.toLocaleString('en-US')} bytes written to ${outputDir}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exit(1);
}
