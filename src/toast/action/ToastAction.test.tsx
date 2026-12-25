import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { For, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Toast } from '../index'

afterEach(cleanup)

describe('<Toast.Action />', () => {
  it('renders action button from actionProps, forwards props, and invokes onClick', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()

    function App() {
      const manager = Toast.useToastManager()
      const { add } = manager
      return (
        <>
          <Toast.Viewport>
            <For each={manager.toasts}>
              {(toast) => (
                <Toast.Root toast={toast}>
                  <Toast.Action data-testid="action" />
                </Toast.Root>
              )}
            </For>
          </Toast.Viewport>
          <button
            type="button"
            onClick={() =>
              add({
                title: 'Saved',
                type: 'success',
                actionProps: {
                  id: 'undo-btn',
                  children: 'Undo',
                  onClick,
                },
              })
            }
          >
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

    const action = screen.getByTestId('action')
    expect(action.tagName).toBe('BUTTON')
    expect(action.id).toBe('undo-btn')
    expect(action.textContent).toBe('Undo')
    expect(action.getAttribute('data-type')).toBe('success')

    fireEvent.click(action)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not render when there are no children and no actionProps.children', () => {
    const toast: Toast.Root.ToastObject = { id: 'empty', title: 'No action' }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action data-testid="action" />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    expect(screen.queryByTestId('action')).toBeNull()
  })

  it('prefers actionProps.children over direct children and composes both onClick handlers', () => {
    const propClick = vi.fn<(...args: Array<any>) => any>()
    const actionClick = vi.fn<(...args: Array<any>) => any>()
    const toast: Toast.Root.ToastObject = {
      id: 'compose',
      actionProps: {
        children: 'From ActionProps',
        onClick: actionClick,
      },
    }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action data-testid="action" onClick={propClick}>
              Fallback Child
            </Toast.Action>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const action = screen.getByTestId('action')
    expect(action.textContent).toBe('From ActionProps')

    fireEvent.click(action)
    expect(propClick).toHaveBeenCalledTimes(1)
    expect(actionClick).toHaveBeenCalledTimes(1)
  })

  it('supports disabled state via props.disabled or actionProps.disabled', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    const toast1: Toast.Root.ToastObject = { id: 'd1', type: 'warning' }
    const toast2: Toast.Root.ToastObject = {
      id: 'd2',
      actionProps: { children: 'Action Disabled', disabled: true, onClick },
    }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast1}>
            <Toast.Action
              data-testid="prop-disabled"
              disabled
              onClick={onClick}
              class={(state) => `act-${state.type}`}
              style={(state) => ({ opacity: state.type === 'warning' ? '0.5' : '1' })}
            >
              Disabled
            </Toast.Action>
          </Toast.Root>
          <Toast.Root toast={toast2}>
            <Toast.Action data-testid="action-disabled" />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const propDisabled = screen.getByTestId<HTMLButtonElement>('prop-disabled')
    expect(propDisabled.disabled).toBe(true)
    expect(propDisabled.getAttribute('data-disabled')).toBe('')
    expect(propDisabled.className).toBe('act-warning')
    expect(propDisabled.style.opacity).toBe('0.5')
    fireEvent.click(propDisabled)

    const actionDisabled = screen.getByTestId<HTMLButtonElement>('action-disabled')
    expect(actionDisabled.disabled).toBe(true)
    fireEvent.click(actionDisabled)

    expect(onClick).not.toHaveBeenCalled()
  })

  it('supports non-native button rendering with keyboard Enter/Space activation', () => {
    const onClick = vi.fn<(...args: Array<any>) => any>()
    const toast: Toast.Root.ToastObject = {
      id: 'non-native',
      actionProps: { children: 'Retry', onClick },
    }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action
              data-testid="action-span"
              render={(p) => <span {...p} />}
              nativeButton={false}
            />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const spanAction = screen.getByTestId('action-span')
    expect(spanAction.tagName).toBe('SPAN')
    expect(spanAction.getAttribute('role')).toBe('button')
    expect(spanAction.tabIndex).toBe(0)

    fireEvent.keyDown(spanAction, { key: 'Enter' })
    expect(onClick).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(spanAction, { key: ' ' })
    fireEvent.keyUp(spanAction, { key: ' ' })
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('supports render function receiving ToastActionState and forwards ref', () => {
    let capturedRef: HTMLElement | undefined
    const toast: Toast.Root.ToastObject = { id: 'fn', type: 'info' }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action
              ref={(el) => {
                capturedRef = el
              }}
              render={(props, state) => (
                <a {...props} data-testid="action-fn" data-state-type={state.type} />
              )}
            >
              Fn Action
            </Toast.Action>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const fnAction = screen.getByTestId('action-fn')
    expect(fnAction.tagName).toBe('A')
    expect(fnAction.getAttribute('data-state-type')).toBe('info')
    expect(capturedRef).toBe(fnAction)
  })

  it('composes onKeyDown and onKeyUp from both component props and actionProps', () => {
    const propKeyDown = vi.fn<(...args: Array<any>) => any>()
    const propKeyUp = vi.fn<(...args: Array<any>) => any>()
    const actionKeyDown = vi.fn<(...args: Array<any>) => any>()
    const actionKeyUp = vi.fn<(...args: Array<any>) => any>()
    const toast: Toast.Root.ToastObject = {
      id: 'keys',
      actionProps: {
        children: 'Keys',
        onKeyDown: actionKeyDown,
        onKeyUp: actionKeyUp,
      },
    }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action data-testid="action" onKeyDown={propKeyDown} onKeyUp={propKeyUp} />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const action = screen.getByTestId('action')
    fireEvent.keyDown(action, { key: 'a' })
    fireEvent.keyUp(action, { key: 'a' })

    expect(propKeyDown).toHaveBeenCalledTimes(1)
    expect(actionKeyDown).toHaveBeenCalledTimes(1)
    expect(propKeyUp).toHaveBeenCalledTimes(1)
    expect(actionKeyUp).toHaveBeenCalledTimes(1)
  })

  it('supports custom type and tabindex from props or actionProps', () => {
    const toast: Toast.Root.ToastObject = {
      id: 'attrs',
      actionProps: {
        children: 'Submit',
        type: 'submit',
        tabindex: -1,
      },
    }

    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Action data-testid="action" />
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))

    const action = screen.getByTestId('action')
    expect(action.getAttribute('type')).toBe('submit')
    expect(action.tabIndex).toBe(-1)
  })

  it('throws when rendered outside Toast.Root', () => {
    expect(() => render(() => <Toast.Action>Undo</Toast.Action>)).toThrow(
      /ToastRootContext is missing/,
    )
  })
})
