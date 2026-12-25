import { render, screen } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Backdrop', () => {
  it('has role="presentation"', () => {
    render(() => (
      <Dialog.Root open>
        <Dialog.Backdrop data-testid="backdrop" />
      </Dialog.Root>
    ))

    expect(screen.getByTestId('backdrop').getAttribute('role')).toBe('presentation')
  })

  it('renders presentation role, transition data attributes, functional class/style, and render prop', () => {
    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Backdrop
            data-testid="backdrop"
            class={(state) => (state.open ? 'backdrop-open' : 'backdrop-closed')}
            style={(state) => ({ opacity: state.open ? '0.5' : '0' })}
            render={(props) => <section {...props} />}
          />
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const backdrop = screen.getByTestId('backdrop')
    expect(backdrop.tagName).toBe('SECTION')
    expect(backdrop.getAttribute('role')).toBe('presentation')
    expect(backdrop.hasAttribute('data-open')).toBe(true)
    expect(backdrop.className).toContain('backdrop-open')
    expect(backdrop.style.opacity).toBe('0.5')
  })

  describe('prop: forceRender', () => {
    it('renders only the root backdrop by default', () => {
      function App() {
        const [nestedOpen, setNestedOpen] = createSignal(true)

        return (
          <Dialog.Root open>
            <Dialog.Backdrop data-testid="root-backdrop" />
            <Dialog.Portal>
              <Dialog.Popup>
                Root dialog
                <Dialog.Root open={nestedOpen()} onOpenChange={setNestedOpen}>
                  <Dialog.Backdrop data-testid="nested-backdrop" />
                  <Dialog.Portal>
                    <Dialog.Popup>Nested dialog</Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )
      }

      render(() => <App />)

      expect(screen.getByTestId('root-backdrop')).not.toBeNull()
      expect(screen.queryByTestId('nested-backdrop')).toBeNull()
    })

    it('always renders by default when not nested', () => {
      render(() => (
        <Dialog.Root open>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByTestId('backdrop')).not.toBeNull()
    })

    it('renders only the root backdrop with multiple nesting levels', () => {
      function App() {
        const [level2Open, setLevel2Open] = createSignal(true)
        const [level3Open, setLevel3Open] = createSignal(true)

        return (
          <Dialog.Root open>
            <Dialog.Backdrop data-testid="level-1-backdrop" />
            <Dialog.Portal>
              <Dialog.Popup>
                Level 1 dialog
                <Dialog.Root open={level2Open()} onOpenChange={setLevel2Open}>
                  <Dialog.Backdrop data-testid="level-2-backdrop" />
                  <Dialog.Portal>
                    <Dialog.Popup>
                      Level 2 dialog
                      <Dialog.Root open={level3Open()} onOpenChange={setLevel3Open}>
                        <Dialog.Backdrop data-testid="level-3-backdrop" />
                        <Dialog.Portal>
                          <Dialog.Popup>Level 3 dialog</Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )
      }

      render(() => <App />)

      expect(screen.getByTestId('level-1-backdrop')).not.toBeNull()
      expect(screen.queryByTestId('level-2-backdrop')).toBeNull()
      expect(screen.queryByTestId('level-3-backdrop')).toBeNull()
    })

    it('always renders when true', () => {
      function App() {
        const [level2Open, setLevel2Open] = createSignal(true)
        const [level3Open, setLevel3Open] = createSignal(true)

        return (
          <Dialog.Root open>
            <Dialog.Backdrop data-testid="level-1-backdrop" forceRender />
            <Dialog.Portal>
              <Dialog.Popup>
                Level 1 dialog
                <Dialog.Root open={level2Open()} onOpenChange={setLevel2Open}>
                  <Dialog.Backdrop data-testid="level-2-backdrop" forceRender />
                  <Dialog.Portal>
                    <Dialog.Popup>
                      Level 2 dialog
                      <Dialog.Root open={level3Open()} onOpenChange={setLevel3Open}>
                        <Dialog.Backdrop data-testid="level-3-backdrop" forceRender />
                        <Dialog.Portal>
                          <Dialog.Popup>Level 3 dialog</Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        )
      }

      render(() => <App />)

      expect(screen.getByTestId('level-1-backdrop')).not.toBeNull()
      expect(screen.getByTestId('level-2-backdrop')).not.toBeNull()
      expect(screen.getByTestId('level-3-backdrop')).not.toBeNull()
    })
  })
})
