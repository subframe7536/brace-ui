import { render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Description', () => {
  it('renders a paragraph, links aria-describedby, and cleans up on unmount', () => {
    const [showDesc, setShowDesc] = createSignal(true)

    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Show when={showDesc()}>
              <Dialog.Description id="custom-desc">Details</Dialog.Description>
            </Show>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const dialog = screen.getByRole('dialog')
    const desc = screen.getByText('Details')
    expect(desc.tagName).toBe('P')
    expect(dialog.getAttribute('aria-describedby')).toBe('custom-desc')

    setShowDesc(false)
    flush()
    expect(dialog.getAttribute('aria-describedby')).toBeNull()
  })

  describe('prop: render', () => {
    it('describes the popup with the id of the render element', () => {
      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Description render={(props) => <p {...props} id="custom" />}>
                Description
              </Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByText('Description').getAttribute('id')).toBe('custom')
      expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe('custom')
    })

    it('does not reference a missing id when the render element removes it', () => {
      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Description render={(props) => <p {...props} id={undefined} />}>
                Description
              </Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByText('Description').hasAttribute('id')).toBe(false)
      expect(screen.getByRole('dialog').hasAttribute('aria-describedby')).toBe(false)
    })
  })

  describe('with two descriptions', () => {
    it('does not let an older description without an id clear the newer description', () => {
      const [removeOldId, setRemoveOldId] = createSignal(false)

      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Show
                when={!removeOldId()}
                fallback={
                  <Dialog.Description
                    id="old-description"
                    render={(props) => <p {...props} id={undefined} />}
                  >
                    Old
                  </Dialog.Description>
                }
              >
                <Dialog.Description id="old-description">Old</Dialog.Description>
              </Show>
              <Dialog.Description id="new-description">New</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-describedby')).toBe('new-description')

      setRemoveOldId(true)
      flush()
      expect(popup.getAttribute('aria-describedby')).toBe('new-description')
    })

    it('does not let an older description that unmounts clear the newer description', () => {
      const [withOld, setWithOld] = createSignal(true)

      render(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Show when={withOld()}>
                <Dialog.Description id="old-description">Old</Dialog.Description>
              </Show>
              <Dialog.Description id="new-description">New</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByRole('dialog')
      expect(popup.getAttribute('aria-describedby')).toBe('new-description')

      setWithOld(false)
      flush()
      expect(popup.getAttribute('aria-describedby')).toBe('new-description')
    })
  })
})
