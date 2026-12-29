import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    // Phase 03-D (D4)：把 Three.js 引擎代码拆到独立的长缓存 vendor chunk，应用代码单独成块，
    // 首屏并行下载、且更新玩法代码时玩家不必重新下载引擎。
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vendor',
              test: /node_modules[\\/]three/,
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
