import { transformerStyleToClass } from '@shikijs/transformers'
import { createHighlighter } from 'shiki'
import type { Highlighter, ShikiTransformer } from 'shiki'

import {
  createCodeEmphasisTransformer,
  hasDisplayCommentsMeta,
  preprocessCodeEmphasis,
} from './code-emphasis.ts'

const GLOBAL_SHIKI_KEY = Symbol.for('brace.ui.docs.shikiStyleToClass')

type ShikiGlobal = typeof globalThis & {
  [GLOBAL_SHIKI_KEY]?: ReturnType<typeof transformerStyleToClass>
}

const shikiGlobal = globalThis as ShikiGlobal

export const docsShikiStyleToClass = (shikiGlobal[GLOBAL_SHIKI_KEY] ??= transformerStyleToClass({
  classPrefix: '__shiki_',
}))

export function getDocsShikiCss(): string {
  return docsShikiStyleToClass.getCSS()
}

const THEMES = {
  light: 'github-light',
  dark: 'github-dark-default',
} as const

const LANGS = [
  'tsx',
  'typescript',
  'ts',
  'jsx',
  'javascript',
  'js',
  'bash',
  'sh',
  'shell',
  'css',
  'json',
  'html',
  'text',
  'diff',
] as const

let highlighterPromise: Promise<Highlighter> | null = null

async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [THEMES.light, THEMES.dark],
      langs: [...LANGS],
    })
  }
  return highlighterPromise
}

export function parseCodeTitle(meta?: string): string | undefined {
  if (!meta) {
    return undefined
  }
  const match = meta.match(/(?:title|filename)=(?:"([^"]+)"|'([^']+)'|([^\s{}]+))/)
  if (match) {
    return match[1] ?? match[2] ?? match[3]
  }
  return undefined
}

function normalizeLang(lang?: string): string {
  const trimmed = lang?.trim().toLowerCase()
  if (!trimmed) {
    return 'text'
  }
  switch (trimmed) {
    case 'sh':
    case 'shell':
    case 'zsh':
    case 'terminal':
      return 'bash'
    case 'ts':
      return 'typescript'
    case 'js':
      return 'javascript'
    default:
      return trimmed
  }
}

export interface HighlightedCode {
  html: string
  code: string
  lang: string
  title?: string
}

export async function highlightCode(
  code: string,
  language?: string,
  meta?: string,
): Promise<HighlightedCode> {
  const highlighter = await getHighlighter()
  let lang = normalizeLang(language)

  if (!highlighter.getLoadedLanguages().includes(lang)) {
    try {
      await highlighter.loadLanguage(lang as Parameters<Highlighter['loadLanguage']>[0])
    } catch {
      lang = 'text'
    }
  }

  const title = parseCodeTitle(meta)
  const displayComments = hasDisplayCommentsMeta(meta)
  const emphasis = preprocessCodeEmphasis(code, { displayComments })

  const transformers: Array<ShikiTransformer> = [
    {
      name: 'brace-ui:no-tabindex',
      pre(node) {
        node.properties.tabIndex = -1
      },
    },
    docsShikiStyleToClass,
    createCodeEmphasisTransformer(emphasis),
  ]

  const html = highlighter.codeToHtml(emphasis.code, {
    lang,
    tabindex: false,
    themes: {
      light: THEMES.light,
      dark: THEMES.dark,
    },
    defaultColor: false,
    transformers,
  })

  return { html, code: emphasis.code, lang, title }
}
