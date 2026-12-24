import { render } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createInitialLiveRegionTextMutation,
  INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY,
} from './initial-live-region-text-mutation'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'

function Status(props: { present?: () => boolean; text?: string }) {
  const ref = createInitialLiveRegionTextMutation<HTMLDivElement>(props.present)
  return (
    <Show when={props.present ? props.present() : true}>
      <div ref={ref} data-testid="status">
        {props.text ?? 'Ready'}
      </div>
    </Show>
  )
}

describe('createInitialLiveRegionTextMutation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('appends a word joiner on mount and restores it after the delay', () => {
    const { getByTestId } = render(() => <Status />)
    flush()

    const text = getByTestId('status').firstChild as Text
    expect(text.nodeValue).toBe('Ready\u2060')

    vi.advanceTimersByTime(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY)
    expect(text.nodeValue).toBe('Ready')
  })

  it('leaves text unchanged on iOS', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IOS_UA)
    const { getByTestId } = render(() => <Status />)
    flush()

    expect(getByTestId('status').textContent).toBe('Ready')
  })

  it('restores text and clears the timeout on unmount', () => {
    const { getByTestId, unmount } = render(() => <Status />)
    flush()

    const text = getByTestId('status').firstChild as Text
    expect(text.nodeValue).toBe('Ready\u2060')

    unmount()
    expect(text.nodeValue).toBe('Ready')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('re-runs the marker each time the element reappears', () => {
    const [present, setPresent] = createSignal(false)
    const { getByTestId, queryByTestId } = render(() => <Status present={present} />)
    flush()
    expect(queryByTestId('status')).toBe(null)

    setPresent(true)
    flush()
    expect(getByTestId('status').firstChild?.nodeValue).toBe('Ready\u2060')

    vi.advanceTimersByTime(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY)
    setPresent(false)
    flush()
    setPresent(true)
    flush()
    expect(getByTestId('status').firstChild?.nodeValue).toBe('Ready\u2060')
  })

  it('does nothing when the element has no text', () => {
    const { getByTestId } = render(() => <Status text="" />)
    flush()

    expect(getByTestId('status').textContent).toBe('')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('marks the last non-empty text node and skips empty ones', () => {
    function Multi() {
      const ref = createInitialLiveRegionTextMutation<HTMLDivElement>()
      return (
        <div ref={ref} data-testid="multi">
          <span>First</span>
          <span>Second</span>
        </div>
      )
    }
    const { getByTestId } = render(() => <Multi />)
    flush()

    const root = getByTestId('multi')
    const [first, second] = Array.from(root.querySelectorAll('span'))
    const empty = document.createTextNode('')
    root.append(empty)
    expect(first!.firstChild?.nodeValue).toBe('First')
    expect(second!.firstChild?.nodeValue).toBe('Second\u2060')
    expect(empty.nodeValue).toBe('')
  })

  it('does not overwrite text that changes before the reset', () => {
    const { getByTestId } = render(() => <Status />)
    flush()

    const text = getByTestId('status').firstChild as Text
    text.nodeValue = 'Changed'
    vi.advanceTimersByTime(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY)
    expect(text.nodeValue).toBe('Changed')
  })

  it('does not restore on unmount when the text changed', () => {
    const { getByTestId, unmount } = render(() => <Status />)
    flush()

    const text = getByTestId('status').firstChild as Text
    text.nodeValue = 'Changed'
    unmount()
    expect(text.nodeValue).toBe('Changed')
  })

  it('does not restore early before the delay elapses', () => {
    const { getByTestId } = render(() => <Status />)
    flush()

    const text = getByTestId('status').firstChild as Text
    vi.advanceTimersByTime(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY - 1)
    expect(text.nodeValue).toBe('Ready\u2060')
  })
})
