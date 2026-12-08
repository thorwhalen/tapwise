// Build for tapwise.
//
// Every URL in the build is relative (`base: './'`), so the same files work at the root of a host,
// under a GitHub Pages sub-path, and inside the native shells (Capacitor).
//
// Three things are done at build time:
// - links baked into the page (the source repository, the Android download, the optional TestFlight
//   invitation) come from package.json and the environment, never from the code;
// - the web build gets a Content-Security-Policy: nothing leaves the device, and the browser enforces
//   it (the native build skips it, because the native bridge injects its own script);
// - the web build's service worker gets the exact list of files to keep, so the app opens offline
//   (all but the voice clips, which the app keeps itself on first use: see src/voice/clips.ts).
import { readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  // the voice clips play from blob: URLs (src/voice/speaker.ts)
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "worker-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** The repository's web address: the CI's own repository when building there, else package.json's. */
function repoUrl(): string {
  const fromCi = process.env.GITHUB_REPOSITORY;
  if (fromCi) return `https://github.com/${fromCi}`;
  return pkg.repository.url.replace(/\.git$/, '');
}

function contentSecurityPolicy(): Plugin {
  return {
    name: 'tapwise-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`),
    },
  };
}

/** pre-rendered voice clips: fetched when first spoken and kept by the app, not by the service worker */
const VOICE_CLIPS_DIR = `voice${path.sep}clips${path.sep}`;

async function listFiles(dir: string, base = dir): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((e) =>
      e.isDirectory() ? listFiles(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))],
    ),
  );
  return nested.flat();
}

/** Fill the service worker's build id and file list (web build), or drop the worker (native build). */
function serviceWorker(native: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'tapwise-sw',
    apply: 'build',
    configResolved: (config) => {
      outDir = config.build.outDir;
    },
    closeBundle: async () => {
      const swPath = path.join(outDir, 'sw.js');
      if (native) {
        await rm(swPath, { force: true });
        return;
      }
      const files = (await listFiles(outDir)).filter(
        (f) => f !== 'sw.js' && f !== 'index.html' && !f.endsWith('.map') && !f.startsWith(VOICE_CLIPS_DIR),
      );
      const hash = createHash('sha256');
      for (const f of [...files, 'index.html'].sort()) hash.update(f).update(await readFile(path.join(outDir, f)));
      const buildId = hash.digest('hex').slice(0, 12);
      const source = await readFile(swPath, 'utf8');
      await writeFile(
        swPath,
        source.replaceAll('__BUILD_ID__', buildId).replace('"__PRECACHE__"', JSON.stringify(['./', ...files])),
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const native = mode === 'native';
  const repo = repoUrl();
  return {
    base: './',
    plugins: [preact(), ...(native ? [] : [contentSecurityPolicy()]), serviceWorker(native)],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __REPO_URL__: JSON.stringify(repo),
      __TESTFLIGHT_URL__: JSON.stringify(process.env.TAPWISE_TESTFLIGHT_URL ?? ''),
      __ANDROID_APK_URL__: JSON.stringify(
        process.env.TAPWISE_APK_URL ?? `${repo}/releases/latest/download/tapwise.apk`,
      ),
      __NATIVE_BUILD__: JSON.stringify(native),
    },
    test: { environment: 'node', include: ['tests/**/*.test.ts'], maxWorkers: 2 },
  };
});
