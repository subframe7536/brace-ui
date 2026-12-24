import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('<Combobox.Status /> (iOS live region updates)', () => {
  it('keeps the status container mounted while updating text content', () => {
    const [message, setMessage] = createSignal('')
    const { getByRole } = render(() => (
      <Combobox.Root>
        <Combobox.Status>{message()}</Combobox.Status>
      </Combobox.Root>
    ))

    const status = getByRole('status')
    expect(status.textContent).toBe('')
    setMessage('Loading...')
    flush()
    expect(status.textContent).toBe('Loading...')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('skips the initial text mutation', () => {
    vi.useFakeTimers()
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    )
    render(() => (
      <Combobox.Root items={['a']} open>
        <Combobox.Status data-testid="status">Searching…</Combobox.Status>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('status').textContent).toBe('Searching…')
    vi.advanceTimersByTime(200)
    expect(screen.getByTestId('status').textContent).toBe('Searching…')
  })
})
