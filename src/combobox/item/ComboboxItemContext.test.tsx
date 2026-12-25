import { render } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('ComboboxItemContext', () => {
  it('throws when Combobox.ItemIndicator is rendered outside Combobox.Item', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Combobox.Root>
            <Combobox.ItemIndicator />
          </Combobox.Root>
        )),
      ).toThrow(/ComboboxItemContext/)
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
