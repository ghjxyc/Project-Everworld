/**
 * v2.0.0 release hygiene: copy the root-level release / compliance documents into
 * `dist/` after `vite build` so they are served alongside the game on GitHub Pages
 * (LICENSE, content license, third-party notices, privacy notice, release notes).
 * Pure Node, zero dependencies, idempotent.
 */
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const files = [
  'LICENSE',
  'CONTENT-LICENSE.md',
  'THIRD_PARTY_NOTICES.md',
  'PRIVACY.md',
  'RELEASE_NOTES_v2.0.0.md',
];

await mkdir(dist, { recursive: true });
for (const name of files) {
  const src = path.join(root, name);
  const info = await stat(src);
  if (!info.isFile() || info.size === 0) throw new Error(`release doc missing or empty: ${name}`);
  await copyFile(src, path.join(dist, name));
  console.log(`[copy-release-docs] ${name} (${info.size} B)`);
}
