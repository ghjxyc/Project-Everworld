/* global window */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(root, 'docs', 'evidence');
const baseUrl = 'http://127.0.0.1:4173/';
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');

const browserCandidates = [
  process.env.EVERWORLD_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

function findBrowserExecutable() {
  return browserCandidates.find((candidate) => existsSync(candidate));
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // Preview server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Preview server did not become ready within ${timeoutMs}ms.`);
}

async function main() {
  let serverLog = '';
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  server.stdout.on('data', (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk.toString();
  });

  try {
    await waitForServer(baseUrl);

    const executablePath = findBrowserExecutable();
    const browser = await chromium.launch({
      headless: true,
      executablePath,
      args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
    });

    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });

      const consoleErrors = [];
      page.on('console', (message) => {
        if (message.type() === 'error') {
          consoleErrors.push(message.text());
        }
      });
      page.on('pageerror', (error) => {
        consoleErrors.push(error.message);
      });

      await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30_000 });
      await page.waitForFunction(() => window.__EVERWORLD_SMOKE__?.booted === true, null, {
        timeout: 10_000,
      });

      const smoke = await page.evaluate(() => window.__EVERWORLD_SMOKE__);
      const title = await page.title();
      const boot = await page.locator('html').getAttribute('data-boot');
      const bootText = (await page.locator('#boot-status').innerText()).replace(/\s+/g, ' ').trim();

      await mkdir(evidenceDir, { recursive: true });
      const screenshotPath = path.join(evidenceDir, 'phase01-smoke.png');
      await page.screenshot({ path: screenshotPath, fullPage: true });

      const result = {
        timestamp: new Date().toISOString(),
        url: baseUrl,
        browser: executablePath ?? 'playwright-bundled-chromium',
        title,
        boot,
        bootText,
        smoke,
        consoleErrors,
        screenshot: 'docs/evidence/phase01-smoke.png',
        passed:
          boot === 'ok' &&
          smoke?.booted === true &&
          title.includes('Project Everworld') &&
          bootText.includes('BOOT OK') &&
          consoleErrors.length === 0,
      };

      await writeFile(
        path.join(evidenceDir, 'phase01-smoke.json'),
        `${JSON.stringify(result, null, 2)}\n`,
        'utf8',
      );
      console.log(JSON.stringify(result, null, 2));

      if (!result.passed) {
        process.exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  } catch (error) {
    console.error(error);
    if (serverLog.trim()) {
      console.error('--- preview server log ---');
      console.error(serverLog.trim());
    }
    process.exitCode = 1;
  } finally {
    server.kill();
  }
}

await main();