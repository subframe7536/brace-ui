// Translate at UnoCSS token parsing time, keeping the original class selector
// and leaving arbitrary selector/value contents untouched.
export function normalizeDataVariants(token: string): string {
  let start = 0
  let depth = 0
  const variants: Array<string> = []
  for (let index = 0; index < token.length; index += 1) {
    const char = token[index]
    if (char === '\\') {
      index += 1
    } else if (char === '[' || char === '(') {
      depth += 1
    } else if (char === ']' || char === ')') {
      depth -= 1
    } else if (char === ':' && depth === 0) {
      variants.push(
        token
          .slice(start, index)
          .replace(/^((?:(?:group|peer|not|has|in|is)-)*data-)([\w-]+)(\/[^/]+)?$/, '$1[$2]$3'),
      )
      start = index + 1
    }
  }

  // Compose subject variants before a descendant selector. Wind4 otherwise
  // applies the data/has condition to the descendant instead of the host.
  const normalized: Array<string> = []
  for (let index = 0; index < variants.length; index += 1) {
    const variant = variants[index] ?? ''
    const next = variants[index + 1]
    const data = /^data-\[(.+)\]$/.exec(variant)?.[1]
    const selector =
      variant.startsWith('has-[') && variant.endsWith(']')
        ? `:has(${variant.slice(5, -1)})`
        : data && `[data-${data}]`
    if (selector && next?.startsWith('[&') && next.endsWith(']')) {
      normalized.push(`[&${selector}${next.slice(2, -1)}]`)
      index += 1
    } else if (variant.startsWith('[[') && variant.endsWith(']]')) {
      normalized.push(`[&${variant.slice(1, -1)}]`)
    } else {
      normalized.push(variant)
    }
  }
  return [...normalized, token.slice(start)].join(':')
}
