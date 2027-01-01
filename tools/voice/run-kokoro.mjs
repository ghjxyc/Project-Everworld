#!/usr/bin/env node
// Wrapper for `npm run voice:build`: runs tools/voice/build-voice-kokoro.py with the
// external Kokoro virtualenv (never installed into the game repo).
//
//   KOKORO_PYTHON   python executable of the Kokoro venv
//                   (default: %LOCALAPPDATA%\.everworld-tools\kokoro\venv\Scripts\python.exe)
//   KOKORO_MODEL_DIR  directory holding kokoro-v1.1-zh.fp16.onnx + voices-v1.1-zh.bin
//                   (default: %LOCALAPPDATA%\.everworld-tools\kokoro\models)
//
// Extra args are forwarded verbatim: `npm run voice:build -- --force --only=keeper`.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const toolsDir = process.env.EVERWORLD_TOOLS || path.join(os.homedir(), '.everworld-tools');
const isWin = process.platform === 'win32';
const python =
  process.env.KOKORO_PYTHON ||
  (isWin
    ? path.join(toolsDir, 'kokoro', 'venv', 'Scripts', 'python.exe')
    : path.join(toolsDir, 'kokoro', 'venv', 'bin', 'python'));
const script = path.join(root, 'tools', 'voice', 'build-voice-kokoro.py');

if (!existsSync(python)) {
  console.error(`[voice:build] Kokoro python not found: ${python}`);
  console.error('  Set KOKORO_PYTHON or follow tools/voice/README.md to create the venv.');
  process.exit(2);
}

const env = { ...process.env, PYTHONIOENCODING: 'utf-8' };
if (!env.KOKORO_MODEL_DIR) env.KOKORO_MODEL_DIR = path.join(toolsDir, 'kokoro', 'models');

const result = spawnSync(python, [script, ...process.argv.slice(2)], { stdio: 'inherit', env, cwd: root });
process.exit(result.status ?? 1);
