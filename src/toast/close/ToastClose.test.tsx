import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { For, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Toast } from '../index'

afterEach(cleanup)

describe('<Toast.Close />', () => {
  it('closes the toast when clicked and toggles aria-hidden on focus/expand', () => {
    function App() {
      const manager = Toast.useToastManager()
      const { add } = manager
      return (
        <>
          <Toast.Viewport data-testid="viewport">
            <For each={manager.toasts}>
              {(toast) => (
                <Toast.Root toast={toast}>
                  <Toast.Title data-testid="title" />
                  <Toast.Close data-testid="close" aria-label="Dismiss">
                    ×
                  </Toast.Close>
                </Toast.Root>
              )}
            </For>
          </Toast.Viewport>
          <button type="button" onClick={() => add({ title: 'Hello', type: 'info', timeout: 0 })}>
            add
          </button>
        </>
      )
    }

    render(() => (
      <Toast.Provider>
        <App />
      </Toast.Provider>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'add' }))
    flush()

    const closeBtn = screen.getByTestId('close')
    expect(closeBtn.tagName).toBe('BUTTON')
    expect(closeBtn.getAttribute('type')).toBe('button')
    expect(closeBtn.getAttribute('data-type')).toBe('info')
    expect(closeBtn.getAttribute('aria-hidden')).toBe('true')

    fireEvent.focus(closeBtn)
    flush()
    expect(closeBtn.getAttribute('aria-hidden')).toBe('false')

    fireEvent.blur(closeBtn)
    flush()
    expect(closeBtn.getAttribute('aria-hidden')).toBe('true')

    fireEvent.mouseEnter(screen.getByTestId('viewport'))
    flush()
    expect(closeBtn.getAttribute('aria-hidden')).toBe('false')

    fireEvent.click(closeBtn)
    flush()
    expect(screen.queryByTestId('title')).toBeNull()
  })

  it('respects disabled prop and supports function class/style and render prop', () => {
    const toast: Toast.Root.ToastObject = { id: 't1', title: 'Keep', type: 'error' }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Close
              data-testid="close-disabled"
              disabled
              class={(state) => `cls-${state.type}`}
              style={(state) => ({ opacity: state.type === 'error' ? '0.4' : '1' })}
            >
              Disabled
            </Toast.Close>
            <Toast.Close
              data-testid="close-span"
              nativeButton={false}
              render={(p) => <span {...p} />}
            >
              Span Close
            </Toast.Close>
            <Toast.Close
              data-testid="close-fn"
              render={(props, state) => <div {...props} data-custom-type={state.type} />}
            >
              Fn Close
            </Toast.Close>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const disabledBtn = screen.getByTestId('close-disabled') as HTMLButtonElement
    expect(disabledBtn.disabled).toBe(true)
    expect(disabledBtn.getAttribute('data-disabled')).toBe('')
    expect(disabledBtn.className).toBe('cls-error')
    expect(disabledBtn.style.opacity).toBe('0.4')

    const spanClose = screen.getByTestId('close-span')
    expect(spanClose.tagName).toBe('SPAN')
    expect(spanClose.getAttribute('role')).toBe('button')

    const fnClose = screen.getByTestId('close-fn')
    expect(fnClose.tagName).toBe('DIV')
    expect(fnClose.getAttribute('data-custom-type')).toBe('error')
  })

  it('throws when rendered outside Toast.Provider or Toast.Root', () => {
    expect(() => render(() => <Toast.Close>Close</Toast.Close>)).toThrow(
      /brace-ui: ToastProviderContext is missing/,
    )
  })
})
