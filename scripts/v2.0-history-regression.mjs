/* v2.0.0: runs the historical browser suites (Phase 06 -> Phase 16) sequentially and records a machine-readable summary to docs/evidence/v2.0-history-regression.json. */
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const suites = [
  ['phase16-e2e', 'scripts/phase16-e2e.mjs'],
  ['phase15-e2e', 'scripts/phase15-e2e.mjs'],
  ['phase14-e2e', 'scripts/phase14-e2e.mjs'],
  ['phase13-full-run', 'scripts/phase13-full-run.mjs'],
  ['phase13-special-e2e', 'scripts/phase13-special-e2e.mjs'],
  ['first-hour-audit-phase12', 'scripts/first-hour-audit-phase12.mjs'],
  ['browser-compat-phase12', 'scripts/browser-compat-phase12.mjs'],
  ['first-screen-phase12', 'scripts/first-screen-phase12.mjs'],
  ['phase11-e2e', 'scripts/phase11-e2e.mjs'],
  ['ki46-phase11d', 'scripts/ki46-phase11d.mjs'],
  ['phase10-e2e', 'scripts/phase10-e2e.mjs'],
  ['browser-phase09-e2e', 'scripts/browser-phase09-e2e.mjs'],
  ['browser-phase08-e2e', 'scripts/browser-phase08-e2e.mjs'],
  ['browser-phase07a-e2e', 'scripts/browser-phase07a-e2e.mjs'],
  ['browser-phase07b-e2e', 'scripts/browser-phase07b-e2e.mjs'],
  ['browser-phase07d-e2e', 'scripts/browser-phase07d-e2e.mjs'],
  ['browser-phase06-regression', 'scripts/browser-phase06-regression.mjs'],
];

const results = [];
for (const [name, script] of suites) {
  const started = Date.now();
  const result = await new Promise((resolve) => {
    const child = spawn(process.execPath, [script], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => { output += d.toString(); });
    child.stderr.on('data', (d) => { output += d.toString(); });
    child.on('close', (code) => resolve({ code, output }));
    child.on('error', (error) => resolve({ code: -1, output: String(error) }));
  });
  const tail = result.output.trim().split(/\r?\n/).slice(-8);
  const fails = result.output.split(/\r?\n/).filter((l) => /^\s*FAIL\b/.test(l)).slice(0, 10);
  const entry = { name, script, exitCode: result.code, durationSec: Math.round((Date.now() - started) / 100) / 10, tail, fails };
  results.push(entry);
  console.log(`${result.code === 0 ? 'PASS' : 'FAIL'} ${name} (${entry.durationSec}s) ${tail.find((l) => /passed/.test(l)) ?? ''}`);
  if (result.code !== 0) console.log('   ' + tail.join('\n   '));
  await writeFile(path.join(root, 'docs', 'evidence', 'v2.0-history-regression.json'), JSON.stringify({ ranAt: new Date().toISOString(), kind: 'headless-automated-edge', results }, null, 2));
}
if (results.some((r) => r.exitCode !== 0)) process.exitCode = 1;
console.log(`DONE ${results.filter((r) => r.exitCode === 0).length}/${results.length} suites passed`);
