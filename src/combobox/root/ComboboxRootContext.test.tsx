import { render } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Combobox } from '../index'

describe('ComboboxRootContext', () => {
  it('throws when Combobox parts are rendered outside Combobox.Root', () => {
    expect(() => render(() => <Combobox.Input />)).toThrow(/ComboboxRootContext/)
  })
})
