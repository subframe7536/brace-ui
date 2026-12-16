import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Progress, ProgressLabelDataAttributes } from '../index'

describe('<Progress.Label />', () => {
  it('renders a span with role="presentation", status data attributes, and forwards ref', () => {
    let capturedRef: HTMLSpanElement | undefined
    const [val, setVal] = createSignal<number | null>(40)

    render(() => (
      <Progress.Root value={val()}>
        <Progress.Label
          ref={(el) => {
            capturedRef = el
          }}
        >
          Upload
        </Progress.Label>
      </Progress.Root>
    ))

    const label = screen.getByText('Upload')
    const progressbar = screen.getByRole('progressbar')
    expect(label.tagName).toBe('SPAN')
    expect(capturedRef).toBe(label)
    expect(label.getAttribute('role')).toBe('presentation')
    expect(progressbar.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
    expect(label.hasAttribute(ProgressLabelDataAttributes.progressing)).toBe(true)

    setVal(100)
    flush()
    expect(label.hasAttribute(ProgressLabelDataAttributes.complete)).toBe(true)

    setVal(null)
    flush()
    expect(label.hasAttribute(ProgressLabelDataAttributes.indeterminate)).toBe(true)
  })

  it('updates and clears the progress bar label association', () => {
    function App() {
      const [labelId, setLabelId] = createSignal('label-a')
      const [showLabel, setShowLabel] = createSignal(true)

      return (
        <>
          <Progress.Root value={40}>
            <Show when={showLabel()}>
              <Progress.Label id={labelId()}>Upload progress</Progress.Label>
            </Show>
          </Progress.Root>
          <button type="button" onClick={() => setLabelId('label-b')}>
            Change id
          </button>
          <button type="button" onClick={() => setShowLabel(false)}>
            Remove label
          </button>
        </>
      )
    }

    render(() => <App />)

    const progressbar = screen.getByRole('progressbar')
    expect(progressbar.getAttribute('aria-labelledby')).toBe('label-a')

    fireEvent.click(screen.getByRole('button', { name: 'Change id' }))
    expect(progressbar.getAttribute('aria-labelledby')).toBe('label-b')

    fireEvent.click(screen.getByRole('button', { name: 'Remove label' }))
    expect(progressbar.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('throws when rendered outside Progress.Root', () => {
    expect(() => render(() => <Progress.Label>Orphan</Progress.Label>)).toThrow(
      /brace-ui: ProgressRootContext is missing/,
    )
  })

  describe('prop: render', () => {
    it('supports render prop with functional class', () => {
      render(() => (
        <Progress.Root value={30}>
          <Progress.Label
            render={(p) => <div {...p} />}
            id="tag-label"
            class={(s) => `lbl-${s.status}`}
          >
            Tag Label
          </Progress.Label>
        </Progress.Root>
      ))

      const tagLabel = screen.getByText('Tag Label')
      expect(tagLabel.tagName).toBe('DIV')
      expect(tagLabel.className).toBe('lbl-progressing')
      expect(screen.getByRole('progressbar').getAttribute('aria-labelledby')).toBe('tag-label')
    })

    it('labels the progressbar with the id of the render element', () => {
      render(() => (
        <Progress.Root value={30}>
          <Progress.Label render={(props) => <span {...props} id="custom" />}>
            Upload
          </Progress.Label>
        </Progress.Root>
      ))

      expect(screen.getByText('Upload').getAttribute('id')).toBe('custom')
      expect(screen.getByRole('progressbar').getAttribute('aria-labelledby')).toBe('custom')
    })

    it('does not reference a missing id when the render element removes it', () => {
      render(() => (
        <Progress.Root value={30}>
          <Progress.Label render={(props) => <span {...props} id={undefined} />}>
            Upload
          </Progress.Label>
        </Progress.Root>
      ))

      expect(screen.getByText('Upload').hasAttribute('id')).toBe(false)
      expect(screen.getByRole('progressbar').hasAttribute('aria-labelledby')).toBe(false)
    })
  })
})
