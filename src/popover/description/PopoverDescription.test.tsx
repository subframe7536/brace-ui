import { cleanup, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Description />', () => {
  it('describes the popup element with its generated id', () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Description>Helpful description</Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const description = screen.getByText('Helpful description')
    expect(description.tagName).toBe('P')
    expect(description.id).not.toBe('')
    expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe(description.id)
  })

  describe('prop: id', () => {
    it('supports a custom id and links aria-describedby', () => {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description id="custom-description">Custom</Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByText('Custom').id).toBe('custom-description')
      expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe('custom-description')
    })

    it('keeps a generated id when id prop is undefined', () => {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description id={undefined}>Generated</Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const desc = screen.getByText('Generated')
      expect(desc.id).not.toBe('')
      expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe(desc.id)
    })

    it('updates aria-describedby reactively when id changes', () => {
      const [descId, setDescId] = createSignal('desc-1')

      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description id={descId()}>Reactive Desc</Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-describedby')).toBe('desc-1')

      setDescId('desc-2')
      flush()
      expect(screen.getByText('Reactive Desc').id).toBe('desc-2')
      expect(popup.getAttribute('aria-describedby')).toBe('desc-2')
    })
  })

  describe('prop: render', () => {
    it('supports render function and respects custom id override', () => {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description render={(props) => <div {...props} id="render-desc" />}>
                  Rendered
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const desc = screen.getByText('Rendered')
      expect(desc.tagName).toBe('DIV')
      expect(desc.id).toBe('render-desc')
      expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe('render-desc')
    })

    it('supports render prop and forwards ref/class/style', () => {
      let capturedRef: HTMLElement | undefined

      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description
                  render={(p) => <span {...p} />}
                  ref={(el) => {
                    capturedRef = el
                  }}
                  class={() => 'desc-class'}
                  style={() => ({ color: 'rgb(10, 20, 30)' })}
                >
                  Tag Desc
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const tagDesc = screen.getByText('Tag Desc')
      expect(tagDesc.tagName).toBe('SPAN')
      expect(capturedRef).toBe(tagDesc)
      expect(tagDesc.classList.contains('desc-class')).toBe(true)
      expect(tagDesc.style.color).toBe('rgb(10, 20, 30)')
      expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe(tagDesc.id)
    })
  })

  it('does not let an older description that unmounts clear a newer description id', () => {
    const [withOld, setWithOld] = createSignal(true)
    const [withNew, setWithNew] = createSignal(false)

    render(() => (
      <Popover.Root open>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Show when={withOld()}>
                <Popover.Description id="old-description">Old</Popover.Description>
              </Show>
              <Show when={withNew()}>
                <Popover.Description id="new-description">New</Popover.Description>
              </Show>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const popup = screen.getByRole('dialog')
    expect(popup.getAttribute('aria-describedby')).toBe('old-description')

    setWithNew(true)
    flush()
    expect(popup.getAttribute('aria-describedby')).toBe('new-description')

    setWithOld(false)
    flush()

    expect(popup.getAttribute('aria-describedby')).toBe('new-description')
  })

  it('throws when rendered outside Popover.Root', () => {
    expect(() => render(() => <Popover.Description>Desc</Popover.Description>)).toThrow(
      /brace-ui: PopoverContext is missing/,
    )
  })
})

describe('<Popover.Description /> render element id', () => {
  it('does not reference a missing id when the render element removes it', () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Description render={(props) => <p {...props} id={undefined} />}>
                Text
              </Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByText('Text').hasAttribute('id')).toBe(false)
    expect(screen.getByRole('dialog').hasAttribute('aria-describedby')).toBe(false)
  })
})
