import path from 'node:path'

import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vitest/config'

const sourceRoot = path.resolve('src')

export default defineConfig({
  resolve: {
    conditions: ['development', 'browser'],
    alias: [
      { find: /^brace-ui\/(.+)$/, replacement: `${sourceRoot}/$1/index.ts` },
      { find: 'brace-ui', replacement: path.resolve(sourceRoot, 'index.ts') },
      {
        find: /^@solidjs\/testing-library$/,
        replacement: path.resolve('src/test-util/testing-library.ts'),
      },
      {
        find: '#tl',
        replacement: path.resolve('node_modules/@solidjs/testing-library/dist/index.js'),
      },
    ],
    dedupe: ['solid-js', '@solidjs/web', '@solidjs/router'],
  },
  plugins: [solid({ solid: { hydratable: true } })],
  test: {
    environment: 'jsdom',
    include: ['scripts/docs-console.test.tsx'],
    setupFiles: ['./src/test-util/jsdom-exit-animation.ts'],
    globals: true,
    server: {
      deps: {
        inline: ['@solidjs/router'],
      },
    },
  },
})
