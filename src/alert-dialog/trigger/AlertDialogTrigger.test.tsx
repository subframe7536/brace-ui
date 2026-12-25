import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { AlertDialog } from '../index'

describe('AlertDialog.Trigger', () => {
  it('supports function render prop, functional class/style, and ref composition', () => {
    let triggerEl: HTMLElement | undefined

    render(() => (
      <AlertDialog.Root>
        <AlertDialog.Trigger
          ref={(el) => {
            triggerEl = el
          }}
          class={(state) => (state.open ? 'is-open' : 'is-closed')}
          style={(state) => ({ opacity: state.open ? '0.5' : '1' })}
          render={(props, state) => (
            <button {...props} data-custom-open={String(state.open)}>
              Custom Trigger
            </button>
          )}
        />
        <AlertDialog.Portal>
          <AlertDialog.Popup
            render={(p) => <section {...p} />}
            class={(state) => (state.open ? 'popup-open' : 'popup-closed')}
          >
            <AlertDialog.Title>Title</AlertDialog.Title>
            <AlertDialog.Close>Done</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Custom Trigger' })
    expect(triggerEl).toBe(trigger)
    expect(trigger.className).toBe('is-closed')
    expect(trigger.style.opacity).toBe('1')
    expect(trigger.getAttribute('data-custom-open')).toBe('false')

    fireEvent.click(trigger)

    const popup = screen.getByRole('alertdialog')
    expect(popup.tagName).toBe('SECTION')
    expect(popup.className).toBe('popup-open')
    expect(trigger.className).toBe('is-open')
    expect(trigger.style.opacity).toBe('0.5')
  })

  it('respects disabled state, non-native button semantics, and preventBaseUIHandler', () => {
    render(() => (
      <AlertDialog.Root>
        <AlertDialog.Trigger render={(p) => <span {...p} />} nativeButton={false} disabled>
          Disabled Span
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          onClick={(event) => {
            event.preventBaseUIHandler()
          }}
        >
          Blocked Trigger
        </AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Popup>Content</AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    const disabledSpan = screen.getByRole('button', { name: 'Disabled Span' })
    expect(disabledSpan.tagName).toBe('SPAN')
    expect(disabledSpan.getAttribute('aria-disabled')).toBe('true')
    expect(disabledSpan.hasAttribute('data-disabled')).toBe(true)
    expect(disabledSpan.hasAttribute('disabled')).toBe(false)
    expect(disabledSpan.getAttribute('tabindex')).toBe('-1')

    fireEvent.click(disabledSpan)
    expect(screen.queryByRole('alertdialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Blocked Trigger' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
