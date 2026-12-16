import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Progress, ProgressTrackDataAttributes } from '../index'

describe('<Progress.Track />', () => {
  it('renders a div with status data attributes and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined
    const [val, setVal] = createSignal<number | null>(40)

    render(() => (
      <Progress.Root value={val()}>
        <Progress.Track
          data-testid="track"
          ref={(el) => {
            capturedRef = el
          }}
        >
          <Progress.Indicator data-testid="indicator" />
        </Progress.Track>
      </Progress.Root>
    ))

    const track = screen.getByTestId('track')
    expect(track.tagName).toBe('DIV')
    expect(capturedRef).toBe(track)
    expect(track.contains(screen.getByTestId('indicator'))).toBe(true)
    expect(track.hasAttribute(ProgressTrackDataAttributes.progressing)).toBe(true)
    expect(track.hasAttribute(ProgressTrackDataAttributes.complete)).toBe(false)
    expect(track.hasAttribute(ProgressTrackDataAttributes.indeterminate)).toBe(false)

    setVal(100)
    flush()
    expect(track.hasAttribute(ProgressTrackDataAttributes.complete)).toBe(true)
    expect(track.hasAttribute(ProgressTrackDataAttributes.progressing)).toBe(false)

    setVal(null)
    flush()
    expect(track.hasAttribute(ProgressTrackDataAttributes.indeterminate)).toBe(true)
    expect(track.hasAttribute(ProgressTrackDataAttributes.complete)).toBe(false)
  })

  it('supports function render prop with functional class and style', () => {
    render(() => (
      <Progress.Root value={50}>
        <Progress.Track
          class={(state) => `track-${state.status}`}
          style={(state) => ({ height: state.status === 'progressing' ? '6px' : '4px' })}
          render={(props, state) => (
            <div {...props} data-testid="fn-track" data-state-status={state.status} />
          )}
        />
      </Progress.Root>
    ))

    const fnTrack = screen.getByTestId('fn-track')
    expect(fnTrack.className).toBe('track-progressing')
    expect(fnTrack.style.height).toBe('6px')
    expect(fnTrack.getAttribute('data-state-status')).toBe('progressing')
  })

  it('throws when rendered outside Progress.Root', () => {
    expect(() => render(() => <Progress.Track />)).toThrow(
      /brace-ui: ProgressRootContext is missing/,
    )
  })
})
