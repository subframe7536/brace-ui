import path from 'node:path'

import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  resolve: {
    alias: [
      {
        find: /^@solidjs\/testing-library$/,
        replacement: path.resolve('src/test-util/testing-library.ts'),
      },
      {
        find: '#tl',
        replacement: path.resolve('node_modules/@solidjs/testing-library/dist/index.js'),
      },
    ],
    dedupe: ['solid-js'],
  },
  plugins: [solid({ solid: { hydratable: false } })],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    include: ['scripts/bench-hot-paths.test.tsx'],
    setupFiles: ['./src/test-util/jsdom-exit-animation.ts'],
    globals: true,
  },
})
