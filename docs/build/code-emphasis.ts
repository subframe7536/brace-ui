import type { ShikiTransformer } from 'shiki'

type HastElement = Parameters<NonNullable<ShikiTransformer['line']>>[0]
type HastElementContent = HastElement['children'][number]

export interface EmphasisMeta {
  description?: string
  strong: boolean
  position?: 'start' | 'end' | 'single'
  highlightTexts?: Array<string>
  lineHighlight: boolean
  focus?: boolean
  paddingFrameMaxSize?: number
  focusFramesMaxSize?: number
  containingRangeDepth?: number
  /** When `displayComments` is enabled and a trailing comment is present, restrict text search to code before the comment. */
  maxSearchLength?: number
}

interface EmphasisDirective {
  /** 1-indexed line number in the post-processed code */
  line: number
  type: 'single' | 'start' | 'end' | 'text'
  description?: string
  highlightTexts?: Array<string>
  focus?: boolean
  lineHighlight: boolean
  paddingFrameMaxSize?: number
  focusFramesMaxSize?: number
  isStandalone: boolean
}

export interface PreprocessedCodeEmphasis {
  /** Code to highlight (directive comments stripped unless `displayComments` is true) */
  code: string
  /** Map of 1-indexed line numbers to their emphasis metadata */
  emphasizedLines: Map<number, EmphasisMeta>
  /** 1-indexed line numbers visible when collapsed (non-empty only when `@focus` is used) */
  focusedVisibleLines: Set<number>
}

export interface PreprocessCodeEmphasisOptions {
  displayComments?: boolean
}

const DIRECTIVE_TOKEN_RE = /^@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?=\s|$)/

const STANDALONE_COMMENT_PATTERNS: Array<RegExp> = [
  /^\s*\{\/\*\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*\*\/\}\s*$/,
  /^\s*\/\*\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*\*\/\s*$/,
  /^\s*\/\/\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*$/,
  /^\s*<!--\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*-->\s*$/,
  /^\s*#\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*$/,
]

const TRAILING_COMMENT_PATTERNS: Array<RegExp> = [
  /^([\s\S]*?\S)[ \t]*\{\/\*\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*\*\/\}[ \t]*$/,
  /^([\s\S]*?\S)[ \t]*\/\*\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*\*\/[ \t]*$/,
  /^([\s\S]*?\S)[ \t]*<!--\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)\s*-->[ \t]*$/,
  /^([\s\S]*?\S)[ \t]*\/\/\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)[ \t]*$/,
  /^([\s\S]*?\S)[ \t]*#\s*(@(?:highlight(?:-start|-end|-text)?|focus(?:-start|-end)?)(?:\s[\s\S]*?)?)[ \t]*$/,
]

function isWhitespace(char: string | undefined): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r'
}

/**
 * Replaces characters inside single/double quoted strings with spaces so
 * unquoted modifier tokens (`@focus`, `@padding`, `@min`) can be matched safely.
 */
function maskQuotedContent(content: string): string {
  let result = ''
  let quote: '"' | "'" | null = null
  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i]!
    if (quote !== null) {
      if (ch === '\\' && i + 1 < content.length) {
        result += '  '
        i += 1
        continue
      }
      if (ch === quote) {
        quote = null
      }
      result += ' '
    } else if (ch === '"' || ch === "'") {
      quote = ch
      result += ' '
    } else {
      result += ch
    }
  }
  return result
}

function extractQuotedCommentStrings(content: string): Array<string> {
  const results: Array<string> = []
  let i = 0
  while (i < content.length) {
    const ch = content[i]
    if (ch === '"' || ch === "'") {
      const quote = ch
      i += 1
      let buf = ''
      let closed = false
      while (i < content.length) {
        const cur = content[i]!
        if (cur === '\\' && i + 1 < content.length) {
          buf += content[i + 1]!
          i += 2
          continue
        }
        if (cur === quote) {
          closed = true
          i += 1
          break
        }
        buf += cur
        i += 1
      }
      if (closed && buf.length > 0) {
        results.push(buf)
      }
    } else {
      i += 1
    }
  }
  return results
}

function extractQuotedString(content: string): string | undefined {
  const trimmed = content.trim()
  const first = trimmed[0]
  if (trimmed.length >= 2 && (first === '"' || first === "'") && trimmed.endsWith(first)) {
    return trimmed.slice(1, -1)
  }
  return extractQuotedCommentStrings(content)[0]
}

function findToken(masked: string, token: string, startFrom = 0): number {
  let idx = masked.indexOf(token, startFrom)
  while (idx !== -1) {
    const before = idx === 0 || isWhitespace(masked[idx - 1])
    const after = idx + token.length >= masked.length || isWhitespace(masked[idx + token.length])
    if (before && after) {
      return idx
    }
    idx = masked.indexOf(token, idx + 1)
  }
  return -1
}

function readDigits(str: string, pos: number): string {
  let end = pos
  while (end < str.length && str[end]! >= '0' && str[end]! <= '9') {
    end += 1
  }
  return str.slice(pos, end)
}

function collapseWhitespace(str: string): string {
  return str.replaceAll(/\s+/g, ' ').trim()
}

function extractNumericModifier(
  content: string,
  token: '@padding' | '@min',
  minValue: number,
): number | undefined {
  const masked = maskQuotedContent(content)
  const idx = findToken(masked, token)
  if (idx === -1) {
    return undefined
  }
  let pos = idx + token.length
  while (pos < masked.length && isWhitespace(masked[pos])) {
    pos += 1
  }
  const digits = readDigits(masked, pos)
  if (digits.length === 0) {
    return undefined
  }
  const afterDigits = pos + digits.length
  if (afterDigits < masked.length && !isWhitespace(masked[afterDigits])) {
    return undefined
  }
  const value = Number.parseInt(digits, 10)
  return Number.isNaN(value) || value < minValue ? undefined : value
}

function removeNumericModifier(content: string, token: '@padding' | '@min'): string {
  const masked = maskQuotedContent(content)
  const idx = findToken(masked, token)
  if (idx === -1) {
    return content
  }
  let start = idx
  while (start > 0 && isWhitespace(content[start - 1])) {
    start -= 1
  }
  let end = idx + token.length
  let ws = end
  while (ws < content.length && isWhitespace(content[ws])) {
    ws += 1
  }
  if (ws < content.length && content[ws] !== '"' && content[ws] !== "'") {
    end = ws
    while (end < content.length && !isWhitespace(content[end])) {
      end += 1
    }
  }
  while (end < content.length && isWhitespace(content[end])) {
    end += 1
  }
  return collapseWhitespace(`${content.slice(0, start)} ${content.slice(end)}`)
}

function extractFocus(content: string): { focus: boolean; remaining: string } {
  const masked = maskQuotedContent(content)
  const idx = findToken(masked, '@focus')
  if (idx === -1) {
    return { focus: false, remaining: content }
  }
  const remaining = `${content.slice(0, idx)} ${content.slice(idx + '@focus'.length)}`.trim()
  return { focus: true, remaining }
}

function parseDirectiveComment(
  rawComment: string,
  line: number,
  isStandalone: boolean,
): EmphasisDirective | null {
  const trimmed = rawComment.trim()
  if (!DIRECTIVE_TOKEN_RE.test(trimmed)) {
    return null
  }

  if (trimmed.startsWith('@highlight')) {
    const content = trimmed.slice('@highlight'.length)
    const paddingFrameMaxSize = extractNumericModifier(content, '@padding', 0)
    const focusFramesMaxSize = extractNumericModifier(content, '@min', 1)
    const cleaned = removeNumericModifier(removeNumericModifier(content, '@padding'), '@min')

    if (cleaned.startsWith('-end')) {
      return {
        line,
        type: 'end',
        lineHighlight: true,
        paddingFrameMaxSize,
        focusFramesMaxSize,
        isStandalone,
      }
    }

    if (cleaned.startsWith('-start')) {
      const afterStart = cleaned.slice('-start'.length).trim()
      const { focus, remaining } = extractFocus(afterStart)
      const description = extractQuotedString(remaining)
      return {
        line,
        type: 'start',
        description,
        focus,
        lineHighlight: true,
        paddingFrameMaxSize,
        focusFramesMaxSize,
        isStandalone,
      }
    }

    if (cleaned.startsWith('-text')) {
      const afterText = cleaned.slice('-text'.length).trim()
      const { focus, remaining } = extractFocus(afterText)
      const highlightTexts = extractQuotedCommentStrings(remaining)
      if (highlightTexts.length === 0) {
        return null
      }
      return {
        line,
        type: 'text',
        highlightTexts,
        focus,
        lineHighlight: false,
        isStandalone,
      }
    }

    const afterHighlight = cleaned.trim()
    const { focus, remaining } = extractFocus(afterHighlight)
    const description = extractQuotedString(remaining) || undefined
    return {
      line,
      type: 'single',
      description,
      focus,
      lineHighlight: true,
      paddingFrameMaxSize,
      focusFramesMaxSize,
      isStandalone,
    }
  }

  if (trimmed.startsWith('@focus')) {
    const content = trimmed.slice('@focus'.length)
    const paddingFrameMaxSize = extractNumericModifier(content, '@padding', 0)
    const focusFramesMaxSize = extractNumericModifier(content, '@min', 1)
    const cleaned = removeNumericModifier(removeNumericModifier(content, '@padding'), '@min')

    if (cleaned.startsWith('-end')) {
      return {
        line,
        type: 'end',
        lineHighlight: false,
        paddingFrameMaxSize,
        focusFramesMaxSize,
        isStandalone,
      }
    }

    if (cleaned.startsWith('-start')) {
      const afterStart = cleaned.slice('-start'.length).trim()
      const description = extractQuotedString(afterStart)
      return {
        line,
        type: 'start',
        description,
        focus: true,
        lineHighlight: false,
        paddingFrameMaxSize,
        focusFramesMaxSize,
        isStandalone,
      }
    }

    const afterFocus = cleaned.trim()
    const description = extractQuotedString(afterFocus) || undefined
    return {
      line,
      type: 'single',
      description,
      focus: true,
      lineHighlight: false,
      paddingFrameMaxSize,
      focusFramesMaxSize,
      isStandalone,
    }
  }

  return null
}

function capitalize(str: string | undefined): string | undefined {
  if (!str) {
    return str
  }
  return str.charAt(0).toUpperCase() + str.slice(1)
}

function matchStandaloneComment(line: string): string | null {
  for (const pattern of STANDALONE_COMMENT_PATTERNS) {
    const match = line.match(pattern)
    if (match?.[1]) {
      return match[1]
    }
  }
  return null
}

function matchTrailingComment(line: string): { code: string; comment: string } | null {
  for (const pattern of TRAILING_COMMENT_PATTERNS) {
    const match = line.match(pattern)
    if (match?.[1] !== undefined && match[2]) {
      return { code: match[1], comment: match[2] }
    }
  }
  return null
}

export function hasDisplayCommentsMeta(meta?: string): boolean {
  if (!meta) {
    return false
  }
  return /\bdisplayComments\b/.test(meta)
}

/**
 * Parses `@highlight`, `@highlight-start`, `@highlight-end`, `@highlight-text`,
 * `@focus`, `@focus-start`, `@focus-end`, `@padding`, and `@min` comment
 * directives from raw code, strips them (unless `displayComments` is enabled),
 * and computes per-line emphasis metadata and collapsed focus visibility.
 */
export function preprocessCodeEmphasis(
  rawCode: string,
  options: PreprocessCodeEmphasisOptions = {},
): PreprocessedCodeEmphasis {
  const displayComments = options.displayComments === true
  const normalized = rawCode.replaceAll(/\r\n?/g, '\n')
  const rawLines = normalized.split('\n')

  const outputLines: Array<string> = []
  const directives: Array<EmphasisDirective> = []
  const maxSearchLengthByLine = new Map<number, number>()

  // In displayComments mode, standalone single/text directives apply to the next
  // non-standalone-comment line (so stacked directives like `@highlight` +
  // `@highlight-text` both target the code line underneath them).
  const pendingStandaloneDirectives: Array<EmphasisDirective> = []

  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i]!
    const standaloneComment = matchStandaloneComment(rawLine)

    if (standaloneComment !== null) {
      const nextOutputLine = outputLines.length + 1
      const directive = parseDirectiveComment(standaloneComment, nextOutputLine, true)
      if (directive) {
        if (displayComments) {
          outputLines.push(rawLine)
          if (directive.type === 'single' || directive.type === 'text') {
            pendingStandaloneDirectives.push(directive)
          } else {
            directives.push(directive)
          }
        } else {
          directives.push(directive)
        }
        continue
      }
    }

    const trailing = matchTrailingComment(rawLine)
    const currentLineNumber = outputLines.length + 1

    if (pendingStandaloneDirectives.length > 0) {
      for (const pending of pendingStandaloneDirectives) {
        pending.line = currentLineNumber
        directives.push(pending)
      }
      pendingStandaloneDirectives.length = 0
    }

    if (trailing !== null) {
      const directive = parseDirectiveComment(trailing.comment, currentLineNumber, false)
      if (directive) {
        if (displayComments) {
          outputLines.push(rawLine)
          maxSearchLengthByLine.set(currentLineNumber, trailing.code.length)
        } else {
          outputLines.push(trailing.code)
        }
        directives.push(directive)
        continue
      }
    }

    outputLines.push(rawLine)
  }

  const totalLines = outputLines.length
  const emphasizedLines = calculateEmphasizedLines(
    directives,
    totalLines,
    displayComments,
    maxSearchLengthByLine,
  )
  const focusedVisibleLines = calculateFocusedVisibleLines(emphasizedLines, totalLines)

  return {
    code: outputLines.join('\n'),
    emphasizedLines,
    focusedVisibleLines,
  }
}

function calculateEmphasizedLines(
  directives: Array<EmphasisDirective>,
  totalLines: number,
  displayComments: boolean,
  maxSearchLengthByLine: Map<number, number>,
): Map<number, EmphasisMeta> {
  const emphasizedLines = new Map<number, EmphasisMeta>()
  if (directives.length === 0) {
    return emphasizedLines
  }

  const sortedDirectives = [...directives].sort((a, b) => a.line - b.line)

  // Step 1: Process single-line and inline text directives
  for (const directive of sortedDirectives) {
    if (directive.line < 1 || directive.line > totalLines) {
      continue
    }

    if (directive.type === 'single') {
      const strong = directive.description?.endsWith('!') ?? false
      const description = capitalize(
        strong ? directive.description?.slice(0, -1).trimEnd() : directive.description,
      )
      const existing = emphasizedLines.get(directive.line)
      emphasizedLines.set(directive.line, {
        ...existing,
        description: description ?? existing?.description,
        strong:
          strong ||
          existing?.strong ||
          ((existing?.containingRangeDepth ?? 0) >= 1 && directive.lineHighlight),
        position: existing?.position ?? 'single',
        lineHighlight: Boolean(existing?.lineHighlight || directive.lineHighlight),
        focus: directive.focus || existing?.focus,
        paddingFrameMaxSize: directive.paddingFrameMaxSize ?? existing?.paddingFrameMaxSize,
        focusFramesMaxSize: directive.focusFramesMaxSize ?? existing?.focusFramesMaxSize,
        containingRangeDepth: directive.lineHighlight
          ? (existing?.containingRangeDepth ?? 0) + 1
          : existing?.containingRangeDepth,
        maxSearchLength: maxSearchLengthByLine.get(directive.line) ?? existing?.maxSearchLength,
      })
    } else if (directive.type === 'text') {
      const existing = emphasizedLines.get(directive.line)
      const mergedTexts = existing?.highlightTexts
        ? [...existing.highlightTexts, ...(directive.highlightTexts ?? [])]
        : directive.highlightTexts
      emphasizedLines.set(directive.line, {
        ...existing,
        strong: existing?.strong ?? false,
        position: existing?.position ?? 'single',
        lineHighlight: existing?.lineHighlight ?? false,
        highlightTexts: mergedTexts,
        focus: directive.focus || existing?.focus,
        paddingFrameMaxSize: directive.paddingFrameMaxSize ?? existing?.paddingFrameMaxSize,
        focusFramesMaxSize: directive.focusFramesMaxSize ?? existing?.focusFramesMaxSize,
        maxSearchLength: maxSearchLengthByLine.get(directive.line) ?? existing?.maxSearchLength,
      })
    }
  }

  // Step 2: Process multi-line highlight and focus blocks on independent stacks
  const focusStartStack: Array<EmphasisDirective> = []
  const highlightStartStack: Array<EmphasisDirective> = []

  for (const directive of sortedDirectives) {
    const startStack = directive.lineHighlight ? highlightStartStack : focusStartStack

    if (directive.type === 'start') {
      startStack.push(directive)
    } else if (directive.type === 'end' && startStack.length > 0) {
      const startDirective = startStack.pop()!

      const startLine =
        displayComments && startDirective.isStandalone
          ? startDirective.line + 1
          : startDirective.line
      const endLine = directive.isStandalone ? directive.line - 1 : directive.line

      const clampedStart = Math.max(1, startLine)
      const clampedEnd = Math.min(totalLines, endLine)
      if (clampedStart > clampedEnd) {
        continue
      }

      const strong = startDirective.description?.endsWith('!') ?? false
      const description = capitalize(
        strong ? startDirective.description?.slice(0, -1).trimEnd() : startDirective.description,
      )

      for (let line = clampedStart; line <= clampedEnd; line += 1) {
        const existing = emphasizedLines.get(line)

        let position: 'start' | 'end' | 'single' | undefined
        if (line === clampedStart && line === clampedEnd) {
          position = 'single'
        } else if (line === clampedStart) {
          position = 'start'
        } else if (line === clampedEnd) {
          position = 'end'
        }

        let mergedPosition = position
        if (existing && (existing.lineHighlight || !startDirective.lineHighlight)) {
          mergedPosition = existing.position
        }

        const meta: EmphasisMeta = existing
          ? {
              strong:
                ((existing.containingRangeDepth ?? 0) >= 1 && startDirective.lineHighlight) ||
                existing.strong ||
                strong,
              description:
                existing.description ?? (line === clampedStart ? description : undefined),
              position: mergedPosition,
              highlightTexts: existing.highlightTexts,
              lineHighlight: existing.lineHighlight || startDirective.lineHighlight,
              focus: existing.focus || startDirective.focus,
              paddingFrameMaxSize:
                startDirective.focus && !existing.focus
                  ? (startDirective.paddingFrameMaxSize ?? existing.paddingFrameMaxSize)
                  : (existing.paddingFrameMaxSize ?? startDirective.paddingFrameMaxSize),
              focusFramesMaxSize:
                startDirective.focus && !existing.focus
                  ? (startDirective.focusFramesMaxSize ?? existing.focusFramesMaxSize)
                  : (existing.focusFramesMaxSize ?? startDirective.focusFramesMaxSize),
              containingRangeDepth: startDirective.lineHighlight
                ? (existing.containingRangeDepth ?? 0) + 1
                : existing.containingRangeDepth,
              maxSearchLength: existing.maxSearchLength,
            }
          : {
              strong,
              description: line === clampedStart ? description : undefined,
              position,
              lineHighlight: startDirective.lineHighlight,
              focus: startDirective.focus,
              paddingFrameMaxSize: startDirective.paddingFrameMaxSize,
              focusFramesMaxSize: startDirective.focusFramesMaxSize,
              containingRangeDepth: startDirective.lineHighlight ? 1 : undefined,
              maxSearchLength: maxSearchLengthByLine.get(line),
            }

        emphasizedLines.set(line, meta)
      }
    }
  }

  return emphasizedLines
}

function calculateFocusedVisibleLines(
  emphasizedLines: Map<number, EmphasisMeta>,
  totalLines: number,
): Set<number> {
  const focusedLines: Array<number> = []
  let maxPadding = 0
  let minWindow = 0

  for (const [line, meta] of emphasizedLines) {
    if (meta.focus) {
      focusedLines.push(line)
      if (meta.paddingFrameMaxSize !== undefined) {
        maxPadding = Math.max(maxPadding, meta.paddingFrameMaxSize)
      }
      if (meta.focusFramesMaxSize !== undefined) {
        minWindow = Math.max(minWindow, meta.focusFramesMaxSize)
      }
    }
  }

  const visible = new Set<number>()
  if (focusedLines.length === 0) {
    return visible
  }

  focusedLines.sort((a, b) => a - b)

  // Group contiguous focused lines into ranges and apply per-range padding
  const ranges: Array<{ start: number; end: number; padding: number }> = []
  for (const line of focusedLines) {
    const linePadding = emphasizedLines.get(line)?.paddingFrameMaxSize ?? maxPadding
    const last = ranges.at(-1)
    if (last && line <= last.end + 1) {
      last.end = line
      last.padding = Math.max(last.padding, linePadding)
    } else {
      ranges.push({ start: line, end: line, padding: linePadding })
    }
  }

  for (const range of ranges) {
    const start = Math.max(1, range.start - range.padding)
    const end = Math.min(totalLines, range.end + range.padding)
    for (let line = start; line <= end; line += 1) {
      visible.add(line)
    }
  }

  // Respect `@min N` by expanding outward from the focused span if needed
  if (minWindow > visible.size && totalLines > 0) {
    let minLine = Math.min(...visible)
    let maxLine = Math.max(...visible)
    while (visible.size < Math.min(minWindow, totalLines)) {
      let expanded = false
      if (minLine > 1) {
        minLine -= 1
        visible.add(minLine)
        expanded = true
      }
      if (visible.size < Math.min(minWindow, totalLines) && maxLine < totalLines) {
        maxLine += 1
        visible.add(maxLine)
        expanded = true
      }
      if (!expanded) {
        break
      }
    }
  }

  return visible
}

function getHastTextContent(node: HastElementContent): string {
  if (node.type === 'text') {
    return node.value
  }
  if (node.type === 'element' && node.children) {
    return node.children.map(getHastTextContent).join('')
  }
  return ''
}

function getSearchableText(node: HastElementContent): string {
  if (node.type === 'text') {
    return node.value
  }
  if (node.type === 'element') {
    if (node.tagName === 'mark') {
      return '\0'.repeat(getHastTextContent(node).length)
    }
    if (node.children) {
      return node.children.map(getSearchableText).join('')
    }
  }
  return ''
}

function groupToMark(
  nodes: Array<HastElementContent>,
  props: Record<string, string>,
): HastElementContent {
  if (nodes.length === 1 && nodes[0]?.type === 'element' && nodes[0].tagName === 'span') {
    const child = nodes[0]
    return {
      ...child,
      tagName: 'mark',
      properties: { ...child.properties, ...props },
    }
  }
  return {
    type: 'element',
    tagName: 'mark',
    properties: props,
    children: nodes,
  }
}

type PlanItem =
  | { kind: 'group'; nodes: Array<HastElementContent> }
  | { kind: 'inject'; element: HastElement; from: number; to: number }

function injectHighlightInChildren(
  children: Array<HastElementContent>,
  from: number,
  to: number,
  part: string | undefined,
): Array<HastElementContent> {
  const before: Array<HastElementContent> = []
  const after: Array<HastElementContent> = []
  const plan: Array<PlanItem> = []
  let currentGroup: Array<HastElementContent> = []
  let offset = 0
  let pastRange = false

  const childLengths = children.map((child) => getHastTextContent(child).length)

  function flushGroup(): void {
    if (currentGroup.length > 0) {
      plan.push({ kind: 'group', nodes: currentGroup })
      currentGroup = []
    }
  }

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!
    const len = childLengths[i]!
    const childStart = offset
    const childEnd = offset + len
    offset = childEnd

    if (pastRange) {
      after.push(child)
      continue
    }

    if (childEnd <= from) {
      before.push(child)
      continue
    }

    if (childStart >= to) {
      flushGroup()
      after.push(child)
      pastRange = true
      continue
    }

    if (childStart >= from && childEnd <= to) {
      currentGroup.push(child)
      continue
    }

    const overlapFrom = Math.max(from, childStart) - childStart
    const overlapTo = Math.min(to, childEnd) - childStart

    if (child.type === 'text') {
      const beforeText = child.value.slice(0, overlapFrom)
      const matchedText = child.value.slice(overlapFrom, overlapTo)
      const afterText = child.value.slice(overlapTo)

      if (beforeText) {
        flushGroup()
        before.push({ type: 'text', value: beforeText })
      }
      if (matchedText) {
        currentGroup.push({ type: 'text', value: matchedText })
      }
      if (afterText) {
        flushGroup()
        after.push({ type: 'text', value: afterText })
        pastRange = true
      }
    } else if (child.type === 'element' && child.children) {
      flushGroup()
      plan.push({
        kind: 'inject',
        element: child,
        from: overlapFrom,
        to: overlapTo,
      })
      if (childEnd > to) {
        pastRange = true
      }
    } else {
      currentGroup.push(child)
    }
  }

  flushGroup()

  const needsParts = part === undefined && plan.length > 1
  const highlighted: Array<HastElementContent> = []

  for (let i = 0; i < plan.length; i += 1) {
    const item = plan[i]!
    let effectivePart = part
    if (needsParts) {
      if (i === 0) {
        effectivePart = 'start'
      } else if (i === plan.length - 1) {
        effectivePart = 'end'
      } else {
        effectivePart = 'middle'
      }
    }

    if (item.kind === 'group') {
      const props: Record<string, string> = {}
      if (effectivePart !== undefined) {
        props['data-hl-part'] = effectivePart
      }
      highlighted.push(groupToMark(item.nodes, props))
    } else {
      highlighted.push({
        ...item.element,
        children: injectHighlightInChildren(
          item.element.children,
          item.from,
          item.to,
          effectivePart,
        ),
      })
    }
  }

  return [...before, ...highlighted, ...after]
}

function wrapTextInHighlightSpan(
  children: Array<HastElementContent>,
  textToHighlight: string,
  maxSearchLength?: number,
): Array<HastElementContent> {
  if (!textToHighlight) {
    return children
  }

  const segments = children.map(getSearchableText)
  const fullText = segments.join('')
  const searchable =
    maxSearchLength !== undefined ? fullText.slice(0, Math.max(0, maxSearchLength)) : fullText
  const matchIndex = searchable.indexOf(textToHighlight)

  if (matchIndex === -1) {
    return children
  }

  const matchEnd = matchIndex + textToHighlight.length
  const before: Array<HastElementContent> = []
  const after: Array<HastElementContent> = []
  const plan: Array<PlanItem> = []
  let currentGroup: Array<HastElementContent> = []
  let offset = 0
  let pastMatch = false

  function flushGroup(): void {
    if (currentGroup.length > 0) {
      plan.push({ kind: 'group', nodes: currentGroup })
      currentGroup = []
    }
  }

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!
    const len = segments[i]!.length
    const childStart = offset
    const childEnd = offset + len
    offset = childEnd

    if (pastMatch) {
      after.push(child)
      continue
    }

    if (childEnd <= matchIndex) {
      before.push(child)
      continue
    }

    if (childStart >= matchEnd) {
      flushGroup()
      after.push(child)
      pastMatch = true
      continue
    }

    if (childStart >= matchIndex && childEnd <= matchEnd) {
      currentGroup.push(child)
      continue
    }

    const overlapFrom = Math.max(matchIndex, childStart) - childStart
    const overlapTo = Math.min(matchEnd, childEnd) - childStart

    if (child.type === 'text') {
      const beforeText = child.value.slice(0, overlapFrom)
      const matchedText = child.value.slice(overlapFrom, overlapTo)
      const afterText = child.value.slice(overlapTo)

      if (beforeText) {
        flushGroup()
        before.push({ type: 'text', value: beforeText })
      }
      if (matchedText) {
        currentGroup.push({ type: 'text', value: matchedText })
      }
      if (afterText) {
        flushGroup()
        after.push({ type: 'text', value: afterText })
        pastMatch = true
      }
    } else if (child.type === 'element' && child.children) {
      flushGroup()
      plan.push({
        kind: 'inject',
        element: child,
        from: overlapFrom,
        to: overlapTo,
      })
      if (childEnd > matchEnd) {
        pastMatch = true
      }
    } else {
      currentGroup.push(child)
    }
  }

  flushGroup()

  const needsParts = plan.length > 1
  const highlighted: Array<HastElementContent> = []

  for (let i = 0; i < plan.length; i += 1) {
    const item = plan[i]!
    let part: string | undefined
    if (needsParts) {
      if (i === 0) {
        part = 'start'
      } else if (i === plan.length - 1) {
        part = 'end'
      } else {
        part = 'middle'
      }
    }

    if (item.kind === 'group') {
      const props: Record<string, string> = {}
      if (part !== undefined) {
        props['data-hl-part'] = part
      }
      highlighted.push(groupToMark(item.nodes, props))
    } else {
      const injectedChildren = injectHighlightInChildren(
        item.element.children,
        item.from,
        item.to,
        part,
      )
      highlighted.push({
        ...item.element,
        children: wrapTextInHighlightSpan(injectedChildren, textToHighlight),
      })
    }
  }

  const remainingLimit =
    maxSearchLength !== undefined ? Math.max(0, maxSearchLength - matchEnd) : undefined

  return [
    ...before,
    ...highlighted,
    ...wrapTextInHighlightSpan(after, textToHighlight, remainingLimit),
  ]
}

function propagateHlToMarks(children: Array<HastElementContent>, hlValue: string): void {
  for (const child of children) {
    if (child.type === 'element') {
      if (child.tagName === 'mark') {
        child.properties ??= {}
        child.properties['data-hl'] = hlValue
      }
      if (child.children) {
        propagateHlToMarks(child.children, hlValue)
      }
    }
  }
}

/**
 * Shiki transformer that applies Base UI-compatible `data-hl`, `data-hl-position`,
 * `data-hl-description`, inline `<mark>` text highlights, and `@focus` collapse
 * attributes onto Shiki's HAST output.
 */
export function createCodeEmphasisTransformer(
  emphasis: PreprocessedCodeEmphasis,
): ShikiTransformer {
  return {
    name: 'brace-ui:code-emphasis',
    pre(node) {
      if (emphasis.focusedVisibleLines.size > 0) {
        node.properties['data-has-focus'] = ''
      }
    },
    line(node, lineNumber) {
      if (emphasis.focusedVisibleLines.has(lineNumber)) {
        node.properties['data-focus-visible'] = ''
      }

      const meta = emphasis.emphasizedLines.get(lineNumber)
      if (!meta) {
        return
      }

      if (meta.highlightTexts && meta.highlightTexts.length > 0) {
        let children = node.children
        for (const text of meta.highlightTexts) {
          children = wrapTextInHighlightSpan(children, text, meta.maxSearchLength)
        }
        node.children = children

        if (meta.containingRangeDepth && meta.containingRangeDepth > 0) {
          const markHlValue = meta.strong || meta.containingRangeDepth >= 2 ? 'strong' : ''
          propagateHlToMarks(node.children, markHlValue)
        }
      }

      if (meta.lineHighlight) {
        node.properties['data-hl'] = meta.strong ? 'strong' : ''
        if (meta.description) {
          node.properties['data-hl-description'] = meta.description
        }
        if (meta.position) {
          node.properties['data-hl-position'] = meta.position
        }
      }
    },
  }
}
