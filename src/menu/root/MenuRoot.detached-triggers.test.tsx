import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.Root /> detached triggers', () => {
  describe('prop: disabled', () => {
    it('reads its own root instead of the enclosing root', () => {
      const handle = Menu.createHandle()
      const [disabled, setDisabled] = createSignal(true)
      render(() => (
        <>
          <Menu.Root disabled>
            <Menu.Trigger handle={handle}>Open</Menu.Trigger>
          </Menu.Root>
          <Menu.Root handle={handle} disabled={disabled()} />
        </>
      ))
      const button = screen.getByRole('button') as HTMLButtonElement
      expect(button.disabled).toBe(true)
      setDisabled(false)
      flush()
      expect(button.disabled).toBe(false)
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens menu from a detached trigger connected via handle', () => {
    const handle = Menu.createHandle<{ label: string }>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload={{ label: 'Alpha' }}>
          Open Alpha
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {({ payload }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>{payload?.label ?? 'None'}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Alpha' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Alpha' })).toBeTruthy()
  })

  it('switches payloads across multiple detached triggers', () => {
    const handle = Menu.createHandle<{ label: string }>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload={{ label: 'First' }}>
          Trigger 1
        </Menu.Trigger>
        <Menu.Trigger handle={handle} id="t2" payload={{ label: 'Second' }}>
          Trigger 2
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {({ payload }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>{payload?.label ?? 'Empty'}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'Trigger 1' })
    const t2 = screen.getByRole('button', { name: 'Trigger 2' })

    fireEvent.click(t1)
    expect(t1.getAttribute('aria-expanded')).toBe('true')
    expect(t2.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('menuitem', { name: 'First' })).toBeTruthy()

    fireEvent.click(t2)
    expect(t1.getAttribute('aria-expanded')).toBe('false')
    expect(t2.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Second' })).toBeTruthy()
  })

  it('closes menu when clicking the currently active detached trigger again', () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload="One">
          Trigger 1
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {({ payload }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>{payload ?? 'None'}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'Trigger 1' })
    fireEvent.click(t1)
    expect(screen.getByRole('menu')).toBeTruthy()

    fireEvent.click(t1)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(t1.getAttribute('aria-expanded')).toBe('false')
  })

  it('supports controlled triggerId prop with detached triggers', () => {
    const handle = Menu.createHandle<{ label: string }>()
    const [open, setOpen] = createSignal(true)
    const [triggerId, setTriggerId] = createSignal<string | null>('t1')

    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload={{ label: 'One' }}>
          T1
        </Menu.Trigger>
        <Menu.Trigger handle={handle} id="t2" payload={{ label: 'Two' }}>
          T2
        </Menu.Trigger>
        <Menu.Root
          handle={handle}
          open={open()}
          triggerId={triggerId()}
          onOpenChange={(next, details) => {
            setOpen(next)
            if (details.trigger?.id) {
              setTriggerId(details.trigger.id)
            }
          }}
        >
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    expect(
      screen.getByRole('button', { name: 'T1', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('true')
    expect(
      screen.getByRole('button', { name: 'T2', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('false')

    setTriggerId('t2')
    flush()
    expect(
      screen.getByRole('button', { name: 'T1', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('false')
    expect(
      screen.getByRole('button', { name: 'T2', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('true')
  })

  it('supports defaultTriggerId with defaultOpen', () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="a" payload="A">
          A
        </Menu.Trigger>
        <Menu.Trigger handle={handle} id="b" payload="B">
          B
        </Menu.Trigger>
        <Menu.Root handle={handle} defaultOpen defaultTriggerId="b">
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Content</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    expect(
      screen.getByRole('button', { name: 'A', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('false')
    expect(
      screen.getByRole('button', { name: 'B', hidden: true }).getAttribute('aria-expanded'),
    ).toBe('true')
  })

  it('returns focus to the active detached trigger on Escape', () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload="One">
          T1
        </Menu.Trigger>
        <Menu.Trigger handle={handle} id="t2" payload="Two">
          T2
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    const t2 = screen.getByRole('button', { name: 'T2', hidden: true })
    fireEvent.click(t2)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(t2)
  })

  it('opens detached trigger on hover when openOnHover is enabled on the trigger', () => {
    vi.useFakeTimers()
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="h1" payload="Hovered" openOnHover delay={50}>
          Hover Trigger
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {({ payload }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>{payload ?? 'None'}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </div>
    ))

    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover Trigger' }), {
      pointerType: 'mouse',
    })
    vi.advanceTimersByTime(60)
    flush()
    expect(screen.getByRole('menuitem', { name: 'Hovered' })).toBeTruthy()
  })

  it('sets data-popup-open only on the currently active detached trigger', () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload="1">
          T1
        </Menu.Trigger>
        <Menu.Trigger handle={handle} id="t2" payload="2">
          T2
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'T1', hidden: true })
    const t2 = screen.getByRole('button', { name: 'T2', hidden: true })

    fireEvent.click(t1)
    expect(t1.getAttribute('data-popup-open')).toBe('')
    expect(t2.hasAttribute('data-popup-open')).toBe(false)

    fireEvent.click(t2)
    expect(t1.hasAttribute('data-popup-open')).toBe(false)
    expect(t2.getAttribute('data-popup-open')).toBe('')
  })

  it('disables all detached triggers when Menu.Root is disabled', () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload="1">
          T1
        </Menu.Trigger>
        <Menu.Root handle={handle} disabled>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'T1', hidden: true }) as HTMLButtonElement
    expect(t1.disabled).toBe(true)
    fireEvent.click(t1)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('passes active trigger element in onOpenChange eventDetails', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const handle = Menu.createHandle<string>()
    render(() => (
      <div>
        <Menu.Trigger handle={handle} id="t1" payload="1">
          T1
        </Menu.Trigger>
        <Menu.Root handle={handle} onOpenChange={onOpenChange}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'T1', hidden: true })
    fireEvent.click(t1)
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press', trigger: t1 }),
    )
  })
})
