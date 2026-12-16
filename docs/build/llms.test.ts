import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { beforeAll, describe, expect, it } from 'vitest'

import { DOCS_NAV } from '../src/nav.ts'

import { buildLlmsOutputs, convertMdxToMarkdown } from './llms.ts'

const docsRoot = path.resolve(import.meta.dirname, '..')
const projectRoot = path.resolve(docsRoot, '..')

describe('docs llms.txt and markdown generation', () => {
  beforeAll(() => {
    const dialogTypesMd = path.join(docsRoot, 'pages/components/dialog/types.md')
    if (!fs.existsSync(dialogTypesMd)) {
      const result = spawnSync(
        process.execPath,
        [path.join(projectRoot, 'scripts/generate-docs-api.mjs'), '--md-only'],
        { cwd: projectRoot, stdio: 'pipe' },
      )
      if (result.status !== 0) {
        throw new Error(`generate-docs-api.mjs --md-only failed: ${result.stderr.toString()}`)
      }
    }
  })

  it('converts MDX with imports, code emphasis directives, and internal links into clean markdown', () => {
    const mdx = `---
title: Example
description: A sample component using <div>.
package: 'brace-ui/example'
---

import { FakeDemo } from './demos/fake'

See [Dialog](/components/dialog) and [Anchor](/components/dialog#anatomy) and [llms.txt](/llms.txt).

\`\`\`tsx title="Snippet.tsx"
// @highlight
const a = 1
// @highlight-text "b"
const b = 2
\`\`\`
`

    const result = convertMdxToMarkdown(
      mdx,
      path.join(docsRoot, 'pages/components/example/index.mdx'),
      {
        urlPath: '/components/example',
        knownRoutes: new Set(['/components/dialog', '/components/example']),
        linkPrefix: 'https://brace-ui.subf.dev/',
      },
    )

    expect(result.title).toBe('Example')
    expect(result.mdFileName).toBe('components/example.md')
    expect(result.fileContent).toContain('package: brace-ui/example')
    expect(result.fileContent).not.toContain('import { FakeDemo }')
    expect(result.fileContent).not.toContain('@highlight')
    expect(result.fileContent).toContain('[Dialog](https://brace-ui.subf.dev/components/dialog.md)')
    expect(result.fileContent).toContain(
      '[Anchor](https://brace-ui.subf.dev/components/dialog.md#anatomy)',
    )
    expect(result.fileContent).toContain('[llms.txt](https://brace-ui.subf.dev/llms.txt)')
    expect(result.fileContent).toContain('const a = 1\nconst b = 2')
  })

  it('builds llms.txt, llms-full.txt, and per-page .md files for every nav page', () => {
    const outputs = buildLlmsOutputs(docsRoot, {
      base: '/',
      siteUrl: 'https://brace-ui.subf.dev/',
    })

    const llmsTxt = outputs.get('llms.txt')
    const llmsFullTxt = outputs.get('llms-full.txt')
    expect(llmsTxt).toBeDefined()
    expect(llmsFullTxt).toBeDefined()

    expect(llmsTxt).toContain('# brace-ui')
    expect(llmsTxt).toContain('## Overview')
    expect(llmsTxt).toContain('## Handbook')
    expect(llmsTxt).toContain('## Utils')
    expect(llmsTxt).toContain('## Components')
    expect(llmsTxt).toContain('[Dialog](https://brace-ui.subf.dev/components/dialog.md)')
    expect(llmsTxt).not.toContain('(https://brace-ui.subf.dev/llms.txt.md)')

    const expectedPages = DOCS_NAV.flatMap((section) =>
      section.items.filter((item) => !item.external),
    )

    for (const item of expectedPages) {
      const mdKey = `${item.href.replace(/^\/+/, '')}.md`
      const mdContent = outputs.get(mdKey)
      expect(mdContent, `missing generated markdown for ${item.href}`).toBeDefined()
      expect(mdContent).not.toMatch(/^\s*<Demo\b/m)
      expect(mdContent).not.toMatch(/^\s*<Types\w+\.\w+/m)
      expect(mdContent).not.toContain('// @highlight')
    }

    const dialogMd = outputs.get('components/dialog.md')!
    expect(dialogMd).toContain('```tsx title="BasicDialog.tsx"')
    expect(dialogMd).toContain('**Root Props:**')
    expect(dialogMd).toContain('**Backdrop Data Attributes:**')
  })
})
