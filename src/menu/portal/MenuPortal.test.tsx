import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Menu } from '../index'

describe('<Menu.Portal />', () => {
  describe('prop: id', () => {
    it('points aria-owns at the custom portal id', () => {
      render(() => (
        <Menu.Root open>
          <Menu.Portal id="custom-portal">
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
      expect(document.querySelector('[aria-owns]')?.getAttribute('aria-owns')).toBe('custom-portal')
      expect(document.getElementById('custom-portal')?.contains(screen.getByRole('menu'))).toBe(
        true,
      )
    })
  })
  describe('prop: render', () => {
    it.each(['override', undefined])('uses the actual rendered id %s', (id) => {
      render(() => (
        <Menu.Root open>
          <Menu.Portal data-testid="portal" render={(p) => <div {...p} id={id} />} />
        </Menu.Root>
      ))
      expect(screen.getByTestId('portal').id).toBe(id ?? '')
      expect(document.querySelector('[aria-owns]')?.getAttribute('aria-owns')).toBe(id)
    })
  })
  describe('prop: container', () => {
    it('renders portal content inside a custom container element when initially open', () => {
      const container = document.createElement('div')
      container.setAttribute('data-testid', 'custom-container')
      document.body.append(container)

      try {
        render(() => (
          <Menu.Root defaultOpen>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal container={container}>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Portaled item</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        const item = screen.getByRole('menuitem', { name: 'Portaled item' })
        expect(container.contains(item)).toBe(true)
      } finally {
        container.remove()
      }
    })

    it('keeps a closed menu inside a custom container when keepMounted is true and opens in place', () => {
      const container = document.createElement('div')
      document.body.append(container)
      const [open, setOpen] = createSignal(false)

      try {
        render(() => (
          <Menu.Root open={open()} onOpenChange={setOpen}>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal container={container} keepMounted>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Item>Kept item</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ))

        const popup = screen.getByTestId('popup')
        expect(container.contains(popup)).toBe(true)
        expect(popup.getAttribute('data-closed')).toBe('')

        setOpen(true)
        flush()
        expect(container.contains(popup)).toBe(true)
        expect(popup.getAttribute('data-open')).toBe('')
      } finally {
        container.remove()
      }
    })
  })

  it('unmounts portal children when closed unless keepMounted is set', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Menu.Root open={open()}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Dynamic item</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.queryByRole('menuitem', { name: 'Dynamic item' })).toBeNull()
    setOpen(true)
    flush()
    expect(screen.getByRole('menuitem', { name: 'Dynamic item' })).toBeTruthy()
    setOpen(false)
    flush()
    expect(screen.queryByRole('menuitem', { name: 'Dynamic item' })).toBeNull()
  })
})
