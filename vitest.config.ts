import path from 'node:path'

import solid from '@solidjs/vite-plugin'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify('test'),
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
  plugins: [solid({ solid: { hydratable: true } })],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    include: [
      'src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
      'docs/build/**/*.{test,spec}.ts',
      'scripts/demo-presentation.test.mjs',
    ],
    exclude: [...configDefaults.exclude],
    setupFiles: ['./src/test-util/jsdom-exit-animation.ts'],
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      '**/src/index.ts',
      '**/docs/pages/**/*.mdx',
      '**/docs/pages/**/types.md',
      '**/docs/pages/**/demos/**',
      '**/scripts/generate-docs-api.mjs',
    ],
    globals: true,
    passWithNoTests: true,
  },
})
