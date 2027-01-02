import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // EW-07: release builds ship no source maps (Pages artifact stays lean).
    // Opt in locally for debugging with EVERWORLD_SOURCEMAP=1 npm run build.
    sourcemap: process.env.EVERWORLD_SOURCEMAP === '1',
    // Phase 03-D (D4)：把 Three.js 引擎代码拆到独立的长缓存 vendor chunk，应用代码单独成块，
    // 首屏并行下载、且更新玩法代码时玩家不必重新下载引擎。
    rolldownOptions: {
      // Phase 07-D release hygiene: the graybox is NOT part of the default
      // production/release bundle. It remains available in dev (`npm run dev`
      // -> /graybox.html) or opt-in via EVERWORLD_BUILD_GRAYBOX=1.
      input: process.env.EVERWORLD_BUILD_GRAYBOX === '1'
        ? { main: 'index.html', graybox: 'graybox.html' }
        : { main: 'index.html' },
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vendor',
              // Phase 05-B: keep GLTFLoader out of the initial vendor chunk; it
              // is only imported dynamically after first paint.
              test: /node_modules[\\/]three(?![\\/]examples[\\/]jsm[\\/]loaders[\\/]GLTFLoader)/,
            },
            {
              name: 'gltf-loader',
              test: /node_modules[\\/]three[\\/]examples[\\/]jsm[\\/]loaders[\\/]GLTFLoader\.js/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
