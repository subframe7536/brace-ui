import { render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Title', () => {
  it('renders an h2 by default, links aria-labelledby, and cleans up on unmount', () => {
    const [showTitle, setShowTitle] = createSignal(true)

    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Show when={showTitle()}>
              <Dialog.Title id="custom-title">Heading</Dialog.Title>
            </Show>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const dialog = screen.getByRole('dialog')
    const title = screen.getByRole('heading', { name: 'Heading' })
    expect(title.tagName).toBe('H2')
    expect(dialog.getAttribute('aria-labelledby')).toBe('custom-title')

    setShowTitle(false)
    flush()
    expect(dialog.getAttribute('aria-labelledby')).toBeNull()
  })

  describe('prop: render', () => {
    it('labels the popup with the id of the render element', () => {
      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title render={(props) => <h2 {...props} id="custom" />}>Title</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByRole('heading').getAttribute('id')).toBe('custom')
      expect(screen.getByRole('dialog').getAttribute('aria-labelledby')).toBe('custom')
    })

    it('does not reference a missing id when the render element removes it', () => {
      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title render={(props) => <h2 {...props} id={undefined} />}>
                Title
              </Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByRole('heading').hasAttribute('id')).toBe(false)
      expect(screen.getByRole('dialog').hasAttribute('aria-labelledby')).toBe(false)
    })
  })

  describe('with two titles', () => {
    it('does not let an older title without an id clear the newer title', () => {
      const [removeOldId, setRemoveOldId] = createSignal(false)

      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Show
                when={!removeOldId()}
                fallback={
                  <Dialog.Title id="old-title" render={(props) => <h2 {...props} id={undefined} />}>
                    Old
                  </Dialog.Title>
                }
              >
                <Dialog.Title id="old-title">Old</Dialog.Title>
              </Show>
              <Dialog.Title id="new-title">New</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-labelledby')).toBe('new-title')

      setRemoveOldId(true)
      flush()
      expect(popup.getAttribute('aria-labelledby')).toBe('new-title')
    })

    it('does not let an older title that unmounts clear the newer title', () => {
      const [withOld, setWithOld] = createSignal(true)

      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Show when={withOld()}>
                <Dialog.Title id="old-title">Old</Dialog.Title>
              </Show>
              <Dialog.Title id="new-title">New</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-labelledby')).toBe('new-title')

      setWithOld(false)
      flush()
      expect(popup.getAttribute('aria-labelledby')).toBe('new-title')
    })
  })
})
