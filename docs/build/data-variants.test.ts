import { createGenerator } from '@subf/unocss'
import { expect, it } from 'vitest'

import config from '../unocss.config.ts'

it('matches arbitrary data names, named groups, peers, and nested variants without rewriting HTML', async () => {
  const uno = await createGenerator({ ...config, safelist: [] })
  const tokens = new Set([
    'data-custom-42:block',
    'dark:not-data-popup-open:hidden',
    'group-data-panel-open/card:flex',
    'peer-data-chosen:grid',
    'has-data-highlighted:opacity-0',
    'data-[side=top]:opacity-100',
    'has-[.combobox-clear]:[&>input]:pr-3',
    'data-highlighted:before:bg-black',
    'data-popup-open:[&>input]:pr-3',
    '[[hidden]]:hidden',
  ])
  const { matched, css } = await uno.generate(tokens, { preflights: false })
  expect(matched).toEqual(tokens)
  expect(css).toContain(String.raw`.data-custom-42\:block[data-custom-42]`)
  expect(css).toContain(':not([data-popup-open])')
  expect(css).toContain(String.raw`.group\/card)[data-panel-open]`)
  expect(css).toContain('.peer)[data-chosen]')
  expect(css).toContain(':has(*[data-highlighted])')
  expect(css).toContain('[data-side=top]')
  expect(css).toContain(':has(.combobox-clear)>input')
  expect(css).toContain('[data-popup-open]>input')
  expect(css).toContain('hidden[hidden]')
  expect(css).not.toContain('undefined')
  expect(css).toMatch(/::before\{[^}]*content:/)
})
