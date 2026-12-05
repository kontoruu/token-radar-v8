// Token Radar v8 — entrypoint (Node 22, standard library only).
//
// Reads the sealed snapshot, builds the fitted board with lib/model.ts, and writes
// /output/board.json, /output/data.js, /output/dashboard/, /output/screenshots/ and
// /output/dossier.json. It writes only to the output directory (MAKEFUN_OUTPUT_DIR,
// or /output in the grader) and never beside the script: the grader runs the repo
// read-only.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|dir>

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65536;
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory>\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
// Screenshots ship in the repo as base64 text (*.png.b64) so the entry can be
// pushed through transports that only carry UTF-8; they are decoded back to
// PNG here, at build time, before the count and name checks below.
function copyScreenshots(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const written: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    if (name.endsWith('.png')) {
      copyFileSync(path, join(to, name));
      written.push(name);
    } else if (name.endsWith('.png.b64')) {
      const outName = name.slice(0, -4);
      writeFileSync(join(to, outName), Buffer.from(readFileSync(path, 'utf8').replace(/\s/g, ''), 'base64'));
      written.push(outName);
    }
  }
  return written;
}
const shots = copyScreenshots(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: { max: 4, max_bytes: 524288 }, dashboard: { max_files: 400, max_bytes: 4194304 } }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: value fit N4 n=${radar.value.n} a=${radar.value.a.toFixed(3)} b=${radar.value.b.toFixed(3)} chains=${radar.value.chains_coef.toFixed(3)} LOO x${radar.value.loo_miss.toFixed(2)} WF x${radar.value.wf_miss.toFixed(2)} flat-WF x${radar.value.flat_wf_miss.toFixed(2)} | odds has_token Brier ${radar.odds.brier.toFixed(3)} vs base ${radar.odds.brier_base.toFixed(3)} CV ${radar.odds.brier_cv.toFixed(3)} | odds has_mcap Brier ${radar.odds.mcap.brier.toFixed(3)} vs base ${radar.odds.mcap.brier_base.toFixed(3)} CV ${radar.odds.mcap.brier_cv.toFixed(3)} | P(mcap|token) ${radar.odds.mcap_given_token.toFixed(3)}\n` +
    `token radar: rank 1 ${radar.rows[0]!.name} implied $${radar.rows[0]!.implied_value_usd.toLocaleString('en-US')} expected $${radar.rows[0]!.expected_value_usd.toLocaleString('en-US')} total implied $${radar.total_implied_usd.toLocaleString('en-US')} total expected $${radar.total_expected_usd.toLocaleString('en-US')} ledger ${radar.accounting.reduce((a, g) => a + g.count, 0)}/758 fnv ${radar.checks.board_fnv}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')}, ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
