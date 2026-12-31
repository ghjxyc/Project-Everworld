#!/usr/bin/env node
/**
 * Phase 16 voice build pipeline (batch, offline artifact generation).
 *
 *   node tools/voice/build-voice.mjs [--force] [--only=keeper,artisan] [--limit=N] [--dry]
 *
 * - Reads tools/voice/voice-script.json (single source of truth for voiced text).
 * - Synthesises each line with Microsoft Edge online neural TTS (`edge-tts`),
 *   a free, no-key generator; nothing at game runtime calls any TTS service.
 * - Verifies every clip is a real, non-silent MP3 (size + ffprobe duration +
 *   ffmpeg volumedetect max_volume) before it can enter the manifest.
 * - Writes public/audio/voice/<speaker>/<key>.mp3 and public/audio/voice/manifest.json
 *   plus tools/voice/voice-build-report.json.
 *
 * Environment:
 *   EDGE_TTS_BIN  path to edge-tts (default: "edge-tts" on PATH)
 *   VOICE_PROXY   proxy URL for edge-tts (e.g. http://127.0.0.1:10808)
 *   FFMPEG_BIN / FFPROBE_BIN  optional overrides
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SCRIPT_FILE = path.join(__dirname, 'voice-script.json');
const REPORT_FILE = path.join(__dirname, 'voice-build-report.json');
const OUT_DIR = path.join(ROOT, 'public/audio/voice');
const MANIFEST_FILE = path.join(OUT_DIR, 'manifest.json');

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(`--${name}`);
const getArg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};
const FORCE = hasFlag('force');
const DRY = hasFlag('dry');
const ONLY = (getArg('only') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const LIMIT = Number(getArg('limit') ?? '0') || 0;

const EDGE_TTS_BIN = process.env.EDGE_TTS_BIN || 'edge-tts';
const FFMPEG_BIN = process.env.FFMPEG_BIN || 'ffmpeg';
const FFPROBE_BIN = process.env.FFPROBE_BIN || 'ffprobe';
const PROXY = process.env.VOICE_PROXY || process.env.HTTPS_PROXY || '';
const CONCURRENCY = 3;
const MAX_ATTEMPTS = 3;

export function normalizeVoiceText(text) {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Mirrors src/game/voice.ts fnv1a32 (UTF-16 code units, two bytes per unit). */
export function fnv1a32(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i) & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
    hash ^= (text.charCodeAt(i) >>> 8) & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function voiceKey(speaker, text) {
  return `${speaker}-${fnv1a32(`${speaker}:${normalizeVoiceText(text)}`).toString(16).padStart(8, '0')}`;
}

function run(cmd, cmdArgs, { timeoutMs = 60000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill(); } catch { /* ignore */ }
      resolve({ code: -1, stdout, stderr: `${stderr}\n(timeout)` });
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += String(d); });
    child.stderr.on('data', (d) => { stderr += String(d); });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: `${stderr}\n${err.message}` });
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

async function probeDuration(file) {
  const r = await run(FFPROBE_BIN, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  const value = Number(String(r.stdout).trim());
  return Number.isFinite(value) && value > 0 ? value : 0;
}

async function probeMaxVolume(file) {
  const r = await run(FFMPEG_BIN, ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const m = /max_volume:\s*(-?[\d.]+)\s*dB/.exec(r.stderr);
  const mean = /mean_volume:\s*(-?[\d.]+)\s*dB/.exec(r.stderr);
  return {
    max: m ? Number(m[1]) : null,
    mean: mean ? Number(mean[1]) : null,
  };
}

async function verifyClip(file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return { ok: false, reason: 'missing file' };
  }
  if (stat.size < 1200) return { ok: false, reason: `too small (${stat.size} B)` };
  const dur = await probeDuration(file);
  if (!(dur >= 0.35)) return { ok: false, reason: `bad duration (${dur})` };
  const vol = await probeMaxVolume(file);
  if (vol.max === null || vol.max < -40) return { ok: false, reason: `silent audio (max ${vol.max} dB)` };
  return { ok: true, duration: Math.round(dur * 100) / 100, bytes: stat.size, peakDb: vol.max };
}

async function synthLine(entry, cfg) {
  const tmpFile = path.join(OUT_DIR, entry.speaker, `.tmp-${entry.key}.mp3`);
  fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
  const ttsArgs = [`--voice=${cfg.voice}`, `--rate=${cfg.rate ?? '+0%'}`, `--pitch=${cfg.pitch ?? '+0Hz'}`, '--text', entry.text, '--write-media', tmpFile];
  if (PROXY) ttsArgs.push('--proxy', PROXY);
  let lastReason = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const r = await run(EDGE_TTS_BIN, ttsArgs, { timeoutMs: 45000 });
    if (r.code === 0) {
      const check = await verifyClip(tmpFile);
      if (check.ok) {
        fs.renameSync(tmpFile, path.join(OUT_DIR, entry.file));
        return { ok: true, ...check, attempts: attempt };
      }
      lastReason = check.reason;
    } else {
      lastReason = `${r.stderr.trim().split('\n').slice(-1)[0] || `exit ${r.code}`}`;
    }
    await new Promise((res) => setTimeout(res, 600 * attempt));
  }
  try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
  return { ok: false, reason: lastReason };
}

async function main() {
  const script = JSON.parse(fs.readFileSync(SCRIPT_FILE, 'utf8'));
  const lines = [];
  const seen = new Set();
  for (const raw of script.lines) {
    const text = normalizeVoiceText(String(raw.text));
    const speaker = String(raw.speaker);
    const key = voiceKey(speaker, text);
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push({
      key,
      speaker,
      kind: String(raw.kind ?? 'dialogue'),
      text,
      file: path.posix.join(speaker, `${key}.mp3`),
    });
  }

  const selected = lines.filter((l) => ONLY.length === 0 || ONLY.includes(l.speaker));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  if (DRY) {
    console.log(`[dry] ${lines.length} lines (${selected.length} selected), speakers: ${Object.keys(script.voices).join(', ')}`);
    return;
  }

  // Manifest keeps already verified entries for non-selected speakers so partial rebuilds work.
  let previous = { lines: {} };
  try {
    previous = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  } catch { /* first build */ }

  const manifestLines = { ...(previous.lines ?? {}) };
  const failures = [];
  let built = 0;
  let skipped = 0;
  let cursor = 0;
  const queue = [];
  for (const entry of selected) {
    const existingPath = path.join(OUT_DIR, entry.file);
    let reuse = false;
    const prev = manifestLines[entry.key];
    if (!FORCE && prev && prev.file === entry.file && prev.bytes && fs.existsSync(existingPath) && fs.statSync(existingPath).size === prev.bytes) {
      reuse = true;
    }
    if (reuse) {
      skipped += 1;
      continue;
    }
    queue.push(entry);
  }
  const limited = LIMIT > 0 ? queue.slice(0, LIMIT) : queue;
  const total = limited.length;
  async function worker() {
    while (cursor < limited.length) {
      const entry = limited[cursor];
      cursor += 1;
      const result = await synthLine(entry, script.voices[entry.speaker] ?? { voice: 'zh-CN-XiaoxiaoNeural' });
      if (result.ok) {
        built += 1;
        manifestLines[entry.key] = {
          file: entry.file,
          speaker: entry.speaker,
          kind: entry.kind,
          dur: result.duration,
          bytes: result.bytes,
        };
        console.log(`[ok] ${entry.key} ${result.duration}s ${result.bytes}B (${built}/${total})`);
      } else {
        failures.push({ key: entry.key, speaker: entry.speaker, reason: result.reason, text: entry.text });
        console.error(`[fail] ${entry.key} ${result.reason}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, total)) }, () => worker()));

  // Prune manifest entries whose files no longer exist.
  for (const key of Object.keys(manifestLines)) {
    const f = path.join(OUT_DIR, manifestLines[key].file);
    if (!fs.existsSync(f)) delete manifestLines[key];
  }

  const manifest = {
    schema: 1,
    generatedAt: new Date().toISOString(),
    baseUrl: './audio/voice/',
    voices: script.voices,
    lines: Object.fromEntries(Object.entries(manifestLines).sort(([a], [b]) => a.localeCompare(b))),
  };
  if (failures.length === 0) {
    fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');
  }

  // Report
  const bySpeaker = {};
  const byKind = {};
  let totalBytes = 0;
  let totalDur = 0;
  for (const entry of Object.values(manifest.lines)) {
    bySpeaker[entry.speaker] = (bySpeaker[entry.speaker] ?? 0) + 1;
    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    totalBytes += entry.bytes;
    totalDur += entry.dur;
  }
  const report = {
    schema: 1,
    builtAt: new Date().toISOString(),
    generator: 'edge-tts (Microsoft Edge online neural TTS, free/no-key) + ffprobe/ffmpeg verification',
    scriptLines: lines.length,
    manifestLines: Object.keys(manifest.lines).length,
    coverageComplete: lines.every((l) => Boolean(manifest.lines[l.key])),
    missing: lines.filter((l) => !manifest.lines[l.key]).map((l) => ({ key: l.key, speaker: l.speaker, text: l.text })),
    bySpeaker,
    byKind,
    totalBytes,
    totalDurationSec: Math.round(totalDur * 10) / 10,
    avgBytesPerLine: Object.keys(manifest.lines).length ? Math.round(totalBytes / Object.keys(manifest.lines).length) : 0,
    voices: script.voices,
    thisRun: { built, skipped, failures },
  };
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2) + '\n');
  const sha = createHash('sha256').update(JSON.stringify(manifest.lines)).digest('hex').slice(0, 16);
  console.log(`manifest: ${Object.keys(manifest.lines).length} lines, ${(totalBytes / 1024).toFixed(1)} KB, ${report.totalDurationSec}s, sha256(16)=${sha}`);
  console.log(`this run: built=${built} skipped=${skipped} failures=${failures.length}`);
  if (failures.length > 0) {
    console.error('FAILURES:', JSON.stringify(failures.map((f) => ({ key: f.key, reason: f.reason })), null, 2));
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
