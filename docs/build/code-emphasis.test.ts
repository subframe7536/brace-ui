// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { hasDisplayCommentsMeta, preprocessCodeEmphasis } from './code-emphasis.ts'
import { highlightCode } from './shiki.ts'

describe('code-emphasis preprocessing', () => {
  it('supports single-line @highlight in JS/TS, JSX, CSS, HTML, and bash comments', () => {
    const code = [
      '// @highlight',
      'const a = 1',
      'const b = 2 // @highlight',
      '{/* @highlight */}',
      '<div />',
      '/* @highlight */',
      '.foo { color: red; }',
      '<!-- @highlight -->',
      '<span>hi</span>',
      '# @highlight',
      'pnpm add brace-ui',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe(
      [
        'const a = 1',
        'const b = 2',
        '<div />',
        '.foo { color: red; }',
        '<span>hi</span>',
        'pnpm add brace-ui',
      ].join('\n'),
    )

    for (let line = 1; line <= 6; line += 1) {
      const meta = result.emphasizedLines.get(line)
      expect(meta?.lineHighlight).toBe(true)
      expect(meta?.strong).toBe(false)
      expect(meta?.position).toBe('single')
    }
  })

  it('supports @highlight descriptions and strong emphasis with trailing !', () => {
    const code = [
      '// @highlight "track counter state"',
      'const [count, setCount] = createSignal(0)',
      'const apiKey = env.API_KEY // @highlight "must provide API key!"',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe(
      ['const [count, setCount] = createSignal(0)', 'const apiKey = env.API_KEY'].join('\n'),
    )
    expect(result.emphasizedLines.get(1)).toMatchObject({
      lineHighlight: true,
      strong: false,
      description: 'Track counter state',
      position: 'single',
    })
    expect(result.emphasizedLines.get(2)).toMatchObject({
      lineHighlight: true,
      strong: true,
      description: 'Must provide API key',
      position: 'single',
    })
  })

  it('supports @highlight-start/end ranges and nested strong promotion', () => {
    const code = [
      '<Menu.Root>',
      '  {/* @highlight-start */}',
      '  <Menu.SubmenuRoot>',
      '    {/* @highlight */}',
      '    <Menu.SubmenuTrigger />',
      '  </Menu.SubmenuRoot>',
      '  {/* @highlight-end */}',
      '</Menu.Root>',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe(
      [
        '<Menu.Root>',
        '  <Menu.SubmenuRoot>',
        '    <Menu.SubmenuTrigger />',
        '  </Menu.SubmenuRoot>',
        '</Menu.Root>',
      ].join('\n'),
    )

    expect(result.emphasizedLines.get(1)).toBeUndefined()
    expect(result.emphasizedLines.get(2)).toMatchObject({
      lineHighlight: true,
      strong: false,
      position: 'start',
      containingRangeDepth: 1,
    })
    expect(result.emphasizedLines.get(3)).toMatchObject({
      lineHighlight: true,
      strong: true,
      containingRangeDepth: 2,
    })
    expect(result.emphasizedLines.get(4)).toMatchObject({
      lineHighlight: true,
      strong: false,
      position: 'end',
      containingRangeDepth: 1,
    })
    expect(result.emphasizedLines.get(5)).toBeUndefined()
  })

  it('stacks standalone @highlight and @highlight-text onto the same line', () => {
    const code = [
      '// @highlight',
      '// @highlight-text "handle={demoMenu}"',
      '<Menu.Trigger handle={demoMenu}>Actions</Menu.Trigger>',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe('<Menu.Trigger handle={demoMenu}>Actions</Menu.Trigger>')
    expect(result.emphasizedLines.get(1)).toMatchObject({
      lineHighlight: true,
      strong: false,
      highlightTexts: ['handle={demoMenu}'],
      containingRangeDepth: 1,
    })
  })

  it('supports multiple quoted strings in @highlight-text and //@highlight-text', () => {
    const code = [
      '{/* @highlight-text "nativeButton" "render={<button />}" */}',
      '<Checkbox.Root nativeButton render={<button />} />',
      'forwardedRef: HTMLElement, //@highlight-text "forwardedRef"',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe(
      ['<Checkbox.Root nativeButton render={<button />} />', 'forwardedRef: HTMLElement,'].join(
        '\n',
      ),
    )
    expect(result.emphasizedLines.get(1)?.highlightTexts).toEqual([
      'nativeButton',
      'render={<button />}',
    ])
    expect(result.emphasizedLines.get(1)?.lineHighlight).toBe(false)
    expect(result.emphasizedLines.get(2)?.highlightTexts).toEqual(['forwardedRef'])
  })

  it('supports @focus, @focus-start/@focus-end, @padding, and @min', () => {
    const code = [
      'line 1',
      'line 2',
      'line 3',
      '// @focus @padding 1',
      'line 4',
      'line 5',
      'line 6',
    ].join('\n')

    const result = preprocessCodeEmphasis(code)
    expect(result.code).toBe(
      ['line 1', 'line 2', 'line 3', 'line 4', 'line 5', 'line 6'].join('\n'),
    )
    expect(result.emphasizedLines.get(4)?.lineHighlight).toBe(false)
    expect(result.emphasizedLines.get(4)?.focus).toBe(true)
    expect([...result.focusedVisibleLines].sort((a, b) => a - b)).toEqual([3, 4, 5])

    const minCode = [
      'line 1',
      'line 2',
      'line 3',
      '// @highlight @focus @min 4',
      'line 4',
      'line 5',
      'line 6',
    ].join('\n')
    const minResult = preprocessCodeEmphasis(minCode)
    expect(minResult.emphasizedLines.get(4)?.lineHighlight).toBe(true)
    expect(minResult.focusedVisibleLines.size).toBe(4)
    expect(minResult.focusedVisibleLines.has(4)).toBe(true)
  })

  it('preserves comments when displayComments is enabled', () => {
    const code = ['// @highlight', '// @highlight-text "demo"', 'const demo = 1'].join('\n')

    expect(hasDisplayCommentsMeta('title="Example" displayComments')).toBe(true)
    expect(hasDisplayCommentsMeta('title="Example"')).toBe(false)

    const result = preprocessCodeEmphasis(code, { displayComments: true })
    expect(result.code).toBe(code)
    expect(result.emphasizedLines.get(1)).toBeUndefined()
    expect(result.emphasizedLines.get(2)).toBeUndefined()
    expect(result.emphasizedLines.get(3)).toMatchObject({
      lineHighlight: true,
      highlightTexts: ['demo'],
    })
  })
})

describe('shiki highlightCode integration', () => {
  it('renders data-hl, strong data-hl, and tiered <mark> elements', async () => {
    const code = [
      'const demoMenu = Menu.createHandle()',
      '',
      '// @highlight',
      '// @highlight-text "handle={demoMenu}"',
      '<Menu.Trigger handle={demoMenu}>Actions</Menu.Trigger>',
      '',
      '/* @highlight-start */',
      '<Menu.SubmenuRoot>',
      '  {/* @highlight */}',
      '  {/* @highlight-text "SubmenuTrigger" */}',
      '  <Menu.SubmenuTrigger />',
      '</Menu.SubmenuRoot>',
      '/* @highlight-end */',
      '',
      '{({ payload }) => ( // @highlight-text "payload"',
    ].join('\n')

    const { html, code: cleanCode } = await highlightCode(code, 'tsx')

    expect(cleanCode).not.toContain('@highlight')
    expect(html).not.toContain('@highlight')
    expect(html).toContain('data-hl=""')
    expect(html).toMatch(/<mark[^>]*data-hl=""[^>]*>/)
    expect(html).toContain('data-hl="strong"')
    expect(html).toMatch(/<mark[^>]*data-hl="strong"[^>]*>SubmenuTrigger<\/mark>/)
    expect(html).toMatch(/<mark(?![^>]*data-hl)[^>]*>payload<\/mark>/)
  })

  it('highlights CSS custom properties and data attributes across tokens', async () => {
    const css = [
      '.Toast {',
      '  transform: translateX(var(--toast-swipe-x)) /* @highlight-text "--toast-swipe-x" */',
      '    /* @highlight-text "--toast-swipe-y" */',
      '    translateY(var(--toast-swipe-y));',
      '}',
    ].join('\n')

    const { html, code: cleanCode } = await highlightCode(css, 'css')
    expect(cleanCode).not.toContain('@highlight-text')
    expect(html).not.toContain('@highlight-text')
    expect(html).toContain('<mark')
    expect(html).toContain('--toast-swipe-x')
    expect(html).toContain('--toast-swipe-y')
  })

  it('emits data-has-focus and data-focus-visible for @focus directives', async () => {
    const code = [
      'const a = 1',
      '// @focus-start @padding 0',
      'const b = 2',
      '// @focus-end',
      'const c = 3',
    ].join('\n')

    const { html } = await highlightCode(code, 'ts')
    expect(html).toContain('data-has-focus=""')
    expect(html).toContain('data-focus-visible=""')
  })
})
