import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Viewport', () => {
  it('renders only when the dialog is mounted by default', () => {
    function App() {
      const [open, setOpen] = createSignal(false)
      return (
        <Dialog.Root open={open()} onOpenChange={setOpen} modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Viewport data-testid="viewport">
              <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      )
    }

    render(() => <App />)

    expect(screen.queryByTestId('viewport')).toBeNull()

    fireEvent.click(screen.getByText('Open'))

    const viewport = screen.getByTestId('viewport')
    expect(viewport).not.toBeNull()
    expect(viewport.contains(screen.getByTestId('popup'))).toBe(true)
  })

  it('stays mounted when used within a keepMounted portal', () => {
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Dialog.Root open={open()} modal={false}>
        <Dialog.Portal keepMounted>
          <Dialog.Viewport data-testid="viewport">
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.getByTestId('viewport')).not.toBeNull()

    setOpen(false)
    flush()

    expect(screen.getByTestId('viewport')).not.toBeNull()
  })

  it('exposes open and nested data attributes and supports functional class/render', () => {
    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Viewport
            data-testid="parent-vp"
            class={(state) => (state.nestedDialogOpen ? 'has-nested' : 'no-nested')}
            render={(props) => <div {...props} />}
          >
            <Dialog.Popup>
              Parent
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Viewport data-testid="child-vp">
                    <Dialog.Popup>Child</Dialog.Popup>
                  </Dialog.Viewport>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const parentVp = screen.getByTestId('parent-vp')
    const childVp = screen.getByTestId('child-vp')

    expect(parentVp.hasAttribute('data-open')).toBe(true)
    expect(parentVp.hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(parentVp.className).toContain('has-nested')
    expect(childVp.hasAttribute('data-nested')).toBe(true)
  })
})
