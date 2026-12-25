import { render } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('ComboboxGroupContext', () => {
  it('throws when Combobox.GroupLabel is rendered outside Combobox.Group', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Combobox.Root>
            <Combobox.GroupLabel>Orphan</Combobox.GroupLabel>
          </Combobox.Root>
        )),
      ).toThrow(/ComboboxGroupContext/)
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
