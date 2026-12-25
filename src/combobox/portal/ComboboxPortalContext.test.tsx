import { render } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { useComboboxPortalContext } from './ComboboxPortalContext'

describe('ComboboxPortalContext', () => {
  it('defaults to false outside Combobox.Portal', () => {
    let keepMounted: boolean | undefined
    function Probe() {
      keepMounted = useComboboxPortalContext().keepMounted
      return null
    }
    render(() => <Probe />)
    expect(keepMounted).toBe(false)
  })
})
