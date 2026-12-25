import solid from '@solidjs/vite-plugin'
import uno from '@subf/unocss/vite'
import path from 'pathe'
import { fileRouter } from 'solid-file-router/plugin'
import { defineConfig } from 'vite'

import { createDocsLlmsPlugin } from './build/llms.ts'
import { createDocsMdxOptions } from './build/mdx.ts'
import { createDocsSearchPlugin } from './build/search-index.ts'
import unocfg from './unocss.config.ts'

const docsRoot = import.meta.dirname
const projectRoot = path.resolve(docsRoot, '..')
const sourceRoot = path.resolve(projectRoot, 'src')

function normalizeBase(raw?: string): string {
  if (!raw || raw === '/') {
    return '/'
  }
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

const docsBase = normalizeBase(process.env.DOCS_BASE)

export default defineConfig({
  base: docsBase,
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              inlineChunks: { maxSize: 24 * 1024 },
            },
          },
        },
      },
    },
  },
  plugins: [
    createDocsSearchPlugin(docsRoot),
    createDocsLlmsPlugin(docsRoot),
    {
      name: 'brace-ui-docs-demo-hmr',
      handleHotUpdate({ file, server }) {
        if (!file.includes('/pages/') || !file.includes('/demos/')) {
          return
        }
        const mdxFile = path.resolve(path.dirname(file), '..', 'index.mdx')
        const mod = server.moduleGraph.getModuleById(mdxFile)
        if (mod) {
          server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }
      },
    },
    uno(unocfg),
    solid({
      start: {
        app: 'App.tsx',
        document: 'Document.tsx',
      },
      ssr: true,
    }),
    fileRouter({
      pagesDir: {
        dir: 'pages',
        extensions: ['ts', 'tsx', 'mdx'],
        ignore: ['**/demos/**'],
      },
      eager: ['/'],
      mdx: createDocsMdxOptions(docsBase),
      output: 'routes.d.ts',
      ssg: { enable: 'build-only', crawlLinks: false },
    }),
  ],
  resolve: {
    alias: [
      { find: /^brace-ui\/(.+)$/, replacement: `${sourceRoot}/$1/index.ts` },
      { find: 'brace-ui', replacement: path.resolve(sourceRoot, 'index.ts') },
    ],
    dedupe: ['solid-js', '@solidjs/web', '@solidjs/router'],
  },
})
