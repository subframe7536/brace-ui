import { render } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('ComboboxPositionerContext', () => {
  it('throws when Combobox.Arrow is rendered outside Combobox.Positioner', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Combobox.Root>
            <Combobox.Arrow />
          </Combobox.Root>
        )),
      ).toThrow(/ComboboxPositionerContext/)
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
