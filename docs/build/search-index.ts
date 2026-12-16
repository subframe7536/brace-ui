import fs from 'node:fs'

import path from 'pathe'
import { mdxToMdast } from 'satteri'
import type { Plugin } from 'vite'

import { DOCS_NAV } from '../src/nav.ts'

interface MdastNode {
  type?: string
  depth?: number
  value?: string
  children?: ReadonlyArray<MdastNode>
}

export interface DocsSearchEntry {
  id: string
  section: string
  title: string
  heading?: string
  breadcrumbs: ReadonlyArray<string>
  description?: string
  url: string
  keywords: string
  external?: boolean
}

const VIRTUAL_ID = 'virtual:docs-search-index'
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`

function defaultSlugify(value: string): string {
  return (
    value
      .replaceAll(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replaceAll(/([A-Z])([A-Z][a-z])/g, '$1-$2')
      .replaceAll(/[^a-zA-Z0-9]+/g, '-')
      .replaceAll(/^-+|-+$/g, '')
      .toLowerCase() || 'section'
  )
}

function extractText(node: MdastNode): string {
  if (typeof node.value === 'string') {
    return node.value
  }
  if (Array.isArray(node.children)) {
    return node.children.map((child) => extractText(child)).join('')
  }
  return ''
}

function parseFrontmatter(source: string): { title?: string; description?: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)
  const block = match?.[1]
  if (!block) {
    return {}
  }
  const result: { title?: string; description?: string } = {}
  for (const line of block.split(/\r?\n/)) {
    const colonIndex = line.indexOf(':')
    if (colonIndex === -1) {
      continue
    }
    const key = line.slice(0, colonIndex).trim()
    let val = line.slice(colonIndex + 1).trim()
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1)
    }
    if (key === 'title' && val) {
      result.title = val
    } else if (key === 'description' && val) {
      result.description = val
    }
  }
  return result
}

function resolvePageFile(pagesDir: string, href: string): string | null {
  const cleanHref = href.replace(/^\//, '')
  const indexMdx = path.resolve(pagesDir, cleanHref, 'index.mdx')
  if (fs.existsSync(indexMdx)) {
    return indexMdx
  }
  const directMdx = path.resolve(pagesDir, `${cleanHref}.mdx`)
  if (fs.existsSync(directMdx)) {
    return directMdx
  }
  return null
}

function buildSearchIndex(docsRoot: string): Array<DocsSearchEntry> {
  const pagesDir = path.resolve(docsRoot, 'pages')
  const entries: Array<DocsSearchEntry> = []

  for (const navSection of DOCS_NAV) {
    for (const item of navSection.items) {
      if (item.external) {
        const description =
          item.href === '/llms.txt' ? 'LLM-friendly documentation index for brace-ui.' : undefined
        entries.push({
          id: item.href,
          section: navSection.title,
          title: item.title,
          breadcrumbs: [item.title],
          description,
          url: item.href,
          keywords: [navSection.title, item.title, description, 'llm markdown ai']
            .filter(Boolean)
            .join(' '),
          external: true,
        })
        continue
      }

      const filePath = resolvePageFile(pagesDir, item.href)
      if (!filePath) {
        entries.push({
          id: item.href,
          section: navSection.title,
          title: item.title,
          breadcrumbs: [item.title],
          url: item.href,
          keywords: `${navSection.title} ${item.title}`,
        })
        continue
      }

      const source = fs.readFileSync(filePath, 'utf8')
      const frontmatter = parseFrontmatter(source)
      const pageTitle = frontmatter.title || item.title
      const description = frontmatter.description

      entries.push({
        id: item.href,
        section: navSection.title,
        title: pageTitle,
        breadcrumbs: [pageTitle],
        description,
        url: item.href,
        keywords: [navSection.title, pageTitle, description].filter(Boolean).join(' '),
      })

      const tree = mdxToMdast(source, { features: { gfm: true, frontmatter: true } }) as {
        children?: ReadonlyArray<MdastNode>
      }
      const slugCounts = new Map<string, number>()
      let currentH2 = ''

      for (const node of tree.children ?? []) {
        if (node.type !== 'heading') {
          continue
        }
        const text = (node.children ?? [])
          .map((child) => extractText(child))
          .join('')
          .trim()
        if (!text) {
          continue
        }
        const base = defaultSlugify(text)
        const count = (slugCounts.get(base) ?? 0) + 1
        slugCounts.set(base, count)
        const slug = count === 1 ? base : `${base}-${count}`

        if (node.depth === 2) {
          currentH2 = text
          entries.push({
            id: `${item.href}#${slug}`,
            section: navSection.title,
            title: pageTitle,
            heading: text,
            breadcrumbs: [pageTitle, text],
            url: `${item.href}#${slug}`,
            keywords: [navSection.title, pageTitle, text].filter(Boolean).join(' '),
          })
        } else if (node.depth === 3) {
          const breadcrumbs = currentH2 ? [pageTitle, currentH2, text] : [pageTitle, text]
          entries.push({
            id: `${item.href}#${slug}`,
            section: navSection.title,
            title: pageTitle,
            heading: text,
            breadcrumbs,
            url: `${item.href}#${slug}`,
            keywords: [navSection.title, pageTitle, currentH2, text].filter(Boolean).join(' '),
          })
        }
      }
    }
  }

  return entries
}

export function createDocsSearchPlugin(docsRoot: string): Plugin {
  return {
    name: 'brace-ui-docs-search-index',
    resolveId(id) {
      if (id === VIRTUAL_ID) {
        return RESOLVED_VIRTUAL_ID
      }
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        const entries = buildSearchIndex(docsRoot)
        return `export const DOCS_SEARCH_INDEX = ${JSON.stringify(entries)};\n`
      }
    },
    handleHotUpdate({ file, server }) {
      if (!file.endsWith('.mdx')) {
        return
      }
      const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID)
      if (mod) {
        server.moduleGraph.invalidateModule(mod)
      }
    },
  }
}
