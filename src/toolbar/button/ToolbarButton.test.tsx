import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../../alert-dialog'
import { Dialog } from '../../dialog'
import { DirectionProvider } from '../../direction-provider'
import { Menu } from '../../menu'
import { Popover } from '../../popover'
import { Select } from '../../select'
import { Switch } from '../../switch'
import { userClick } from '../../test-util/user-click'
import { Toggle } from '../../toggle'
import { ToggleGroup } from '../../toggle-group'
import { Toolbar, ToolbarButtonDataAttributes } from '../index'

describe('<Toolbar.Button />', () => {
  it('renders a native button with default attributes and forwards ref', () => {
    let capturedRef: HTMLButtonElement | undefined

    render(() => (
      <Toolbar.Root>
        <Toolbar.Button
          ref={(el) => {
            capturedRef = el
          }}
        >
          Save
        </Toolbar.Button>
      </Toolbar.Root>
    ))

    const button = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
    expect(button.tagName).toBe('BUTTON')
    expect(button.type).toBe('button')
    expect(button.getAttribute(ToolbarButtonDataAttributes.orientation)).toBe('horizontal')
    expect(button.hasAttribute(ToolbarButtonDataAttributes.focusable)).toBe(true)
    expect(button.hasAttribute(ToolbarButtonDataAttributes.disabled)).toBe(false)
    expect(button.getAttribute('tabindex')).toBe('0')
    expect(capturedRef).toBe(button)
  })

  it('throws when rendered outside Toolbar.Root', () => {
    expect(() => render(() => <Toolbar.Button>Orphan</Toolbar.Button>)).toThrow(
      'brace-ui: ToolbarRootContext is missing. Ensure it is rendered within <ToolbarRootProvider>.',
    )
  })

  describe('prop: nativeButton', () => {
    it('custom element: dispatches real clicks from Space keyboard activation', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleRenderClick = vi.fn<(...args: Array<any>) => any>()
      const handleAncestorClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onClick={handleAncestorClick}>
          <Toolbar.Root>
            <Toolbar.Button
              nativeButton={false}
              render={(props) => (
                <span
                  {...props}
                  onClick={(e) => {
                    handleRenderClick(e)
                    if (typeof props.onClick === 'function') {
                      props.onClick(e as any)
                    }
                  }}
                />
              )}
              onClick={handleClick}
            >
              Save
            </Toolbar.Button>
          </Toolbar.Root>
        </div>
      ))

      const button = screen.getByRole('button', { name: 'Save' })
      expect(button.tagName).toBe('SPAN')
      expect(button.getAttribute('role')).toBe('button')
      expect(button.getAttribute('tabindex')).toBe('0')

      button.focus()
      fireEvent.keyDown(button, { key: ' ' })
      fireEvent.keyUp(button, { key: ' ' })

      expect(handleRenderClick).toHaveBeenCalledTimes(1)
      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(handleAncestorClick).toHaveBeenCalledTimes(1)
    })

    it('custom element: dispatches real clicks from Enter keyboard activation', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleRenderClick = vi.fn<(...args: Array<any>) => any>()
      const handleAncestorClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onClick={handleAncestorClick}>
          <Toolbar.Root>
            <Toolbar.Button
              nativeButton={false}
              render={(props) => (
                <span
                  {...props}
                  onClick={(e) => {
                    handleRenderClick(e)
                    if (typeof props.onClick === 'function') {
                      props.onClick(e as any)
                    }
                  }}
                />
              )}
              onClick={handleClick}
            >
              Save
            </Toolbar.Button>
          </Toolbar.Root>
        </div>
      ))

      const button = screen.getByRole('button', { name: 'Save' })
      button.focus()
      fireEvent.keyDown(button, { key: 'Enter' })

      expect(handleRenderClick).toHaveBeenCalledTimes(1)
      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(handleAncestorClick).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: disabled', () => {
    it('disables the button while keeping it focusable by default', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseDown = vi.fn<(...args: Array<any>) => any>()
      const handlePointerDown = vi.fn<(...args: Array<any>) => any>()
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toolbar.Root>
          <Toolbar.Button
            disabled
            onClick={handleClick}
            onMouseDown={handleMouseDown}
            onPointerDown={handlePointerDown}
            onKeyDown={handleKeyDown}
          >
            Disabled
          </Toolbar.Button>
        </Toolbar.Root>
      ))

      const button = screen.getByRole('button', { name: 'Disabled' })

      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute(ToolbarButtonDataAttributes.disabled)).toBe(true)
      expect(button.hasAttribute(ToolbarButtonDataAttributes.focusable)).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('tabindex')).toBe('0')

      fireEvent.pointerDown(button)
      fireEvent.mouseDown(button)
      fireEvent.click(button)
      expect(fireEvent.keyDown(button, { key: ' ' })).toBe(false)
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(false)

      expect(handleClick).not.toHaveBeenCalled()
      expect(handleMouseDown).not.toHaveBeenCalled()
      expect(handlePointerDown).not.toHaveBeenCalled()
      expect(handleKeyDown).not.toHaveBeenCalled()
    })

    it('uses the native disabled attribute when focusableWhenDisabled is false', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button disabled focusableWhenDisabled={false}>
            Disabled
          </Toolbar.Button>
        </Toolbar.Root>
      ))

      const button = screen.getByRole('button', { name: 'Disabled' })

      expect(button.hasAttribute('disabled')).toBe(true)
      expect(button.hasAttribute(ToolbarButtonDataAttributes.disabled)).toBe(true)
      expect(button.hasAttribute(ToolbarButtonDataAttributes.focusable)).toBe(false)
      expect(button.hasAttribute('aria-disabled')).toBe(false)
    })

    it('allows hover handlers while blocking activation', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseMove = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toolbar.Root>
          <Toolbar.Button disabled onClick={handleClick} onMouseMove={handleMouseMove}>
            Hoverable
          </Toolbar.Button>
        </Toolbar.Root>
      ))

      const button = screen.getByRole('button', { name: 'Hoverable' })

      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute(ToolbarButtonDataAttributes.disabled)).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')

      fireEvent.mouseMove(button)
      expect(handleMouseMove).toHaveBeenCalledTimes(1)

      fireEvent.click(button)
      expect(handleClick).toHaveBeenCalledTimes(0)
    })
  })

  describe('prop: render, class, style', () => {
    it('passes reactive state to functional class, style, and render', () => {
      const [disabled, setDisabled] = createSignal(false)
      const [focusable, setFocusable] = createSignal(true)

      render(() => (
        <Toolbar.Root orientation="vertical">
          <Toolbar.Button
            disabled={disabled()}
            focusableWhenDisabled={focusable()}
            class={(state) => ['tb-btn', { 'is-disabled': state.disabled }]}
            style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
            render={(props, state) => (
              <button
                {...props}
                data-state-disabled={String(state.disabled)}
                data-state-focusable={String(state.focusable)}
                data-state-orient={state.orientation}
              />
            )}
          >
            Item
          </Toolbar.Button>
        </Toolbar.Root>
      ))

      const button = screen.getByRole('button', { name: 'Item' })
      expect(button.classList.contains('tb-btn')).toBe(true)
      expect(button.classList.contains('is-disabled')).toBe(false)
      expect(button.style.opacity).toBe('1')
      expect(button.getAttribute('data-state-disabled')).toBe('false')
      expect(button.getAttribute('data-state-focusable')).toBe('true')
      expect(button.getAttribute('data-state-orient')).toBe('vertical')

      setDisabled(true)
      setFocusable(false)
      flush()

      expect(button.classList.contains('is-disabled')).toBe(true)
      expect(button.style.opacity).toBe('0.5')
      expect(button.getAttribute('data-state-disabled')).toBe('true')
      expect(button.getAttribute('data-state-focusable')).toBe('false')
    })
  })

  describe('rendering other Base UI components', () => {
    describe('switch', () => {
      it('renders a switch', () => {
        render(() => (
          <Toolbar.Root>
            <Toolbar.Button
              data-testid="button"
              render={(props) => <Switch.Root {...(props as any)} />}
            />
          </Toolbar.Root>
        ))

        expect(screen.getByTestId('button')).toBe(screen.getByRole('switch'))
      })

      it('handles interactions', () => {
        const handleCheckedChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Toolbar.Button
              render={(props) => (
                <Switch.Root
                  {...(props as any)}
                  defaultChecked={false}
                  onCheckedChange={handleCheckedChange}
                />
              )}
            />
          </Toolbar.Root>
        ))

        const switchElement = screen.getByRole('switch')
        expect(switchElement.hasAttribute('data-unchecked')).toBe(true)
        expect(switchElement.getAttribute('tabindex')).toBe('0')

        fireEvent.click(switchElement)
        expect(handleCheckedChange).toHaveBeenCalledTimes(1)
        expect(switchElement.hasAttribute('data-checked')).toBe(true)

        fireEvent.keyDown(switchElement, { key: 'Enter' })
        expect(handleCheckedChange).toHaveBeenCalledTimes(2)
        expect(switchElement.hasAttribute('data-unchecked')).toBe(true)

        fireEvent.keyDown(switchElement, { key: ' ' })
        fireEvent.keyUp(switchElement, { key: ' ' })
        expect(handleCheckedChange).toHaveBeenCalledTimes(3)
        expect(switchElement.hasAttribute('data-checked')).toBe(true)
      })

      it('disabled state', () => {
        const handleCheckedChange = vi.fn<(...args: Array<any>) => any>()
        const handleClick = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Toolbar.Button
              disabled
              onClick={handleClick}
              render={(props) => (
                <Switch.Root {...(props as any)} onCheckedChange={handleCheckedChange} />
              )}
            />
          </Toolbar.Root>
        ))

        const switchElement = screen.getByRole('switch')
        expect(switchElement.hasAttribute('disabled')).toBe(false)
        expect(switchElement.hasAttribute('data-disabled')).toBe(true)
        expect(switchElement.getAttribute('aria-disabled')).toBe('true')
        expect(switchElement.getAttribute('tabindex')).toBe('0')

        fireEvent.keyDown(switchElement, { key: 'Enter' })
        fireEvent.keyDown(switchElement, { key: ' ' })
        fireEvent.click(switchElement)
        expect(handleCheckedChange).toHaveBeenCalledTimes(0)
        expect(handleClick).toHaveBeenCalledTimes(0)
      })
    })

    describe('menu', () => {
      it('renders a menu trigger', () => {
        render(() => (
          <Toolbar.Root>
            <Menu.Root>
              <Toolbar.Button
                data-testid="button"
                render={(props) => <Menu.Trigger {...(props as any)}>Toggle</Menu.Trigger>}
              />
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item data-testid="item-1">1</Menu.Item>
                    <Menu.Item data-testid="item-2">2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Toolbar.Root>
        ))

        expect(screen.getByTestId('button').getAttribute('aria-haspopup')).toBe('menu')
      })

      it('handles interactions', async () => {
        const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Menu.Root onOpenChange={handleOpenChange}>
              <Toolbar.Button
                data-testid="button"
                render={(props) => <Menu.Trigger {...(props as any)}>Toggle</Menu.Trigger>}
              />
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item data-testid="item-1">1</Menu.Item>
                    <Menu.Item data-testid="item-2">2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Toolbar.Root>
        ))

        expect(screen.queryByRole('menu')).toBeNull()

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        trigger.focus()
        fireEvent.click(trigger)

        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(screen.getByRole('menu')).toBeTruthy()

        fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
        await waitFor(() => {
          expect(screen.queryByRole('menu')).toBeNull()
        })
        expect(handleOpenChange).toHaveBeenCalledTimes(2)
      })

      it('disabled state', () => {
        const handleOpenChange = vi.fn<(...args: Array<any>) => any>()
        const handleClick = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Menu.Root onOpenChange={handleOpenChange}>
              <Toolbar.Button
                data-testid="button"
                disabled
                onClick={handleClick}
                render={(props) => <Menu.Trigger {...(props as any)}>Toggle</Menu.Trigger>}
              />
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item data-testid="item-1">1</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Toolbar.Root>
        ))

        const trigger = screen.getByRole('button', { name: 'Toggle' })
        expect(trigger.hasAttribute('disabled')).toBe(false)
        expect(trigger.hasAttribute('data-disabled')).toBe(true)
        expect(trigger.getAttribute('aria-disabled')).toBe('true')

        fireEvent.click(trigger)
        fireEvent.keyDown(trigger, { key: 'Enter' })
        fireEvent.keyDown(trigger, { key: ' ' })
        expect(handleClick).toHaveBeenCalledTimes(0)
        expect(handleOpenChange).toHaveBeenCalledTimes(0)
        expect(screen.queryByRole('menu')).toBeNull()
      })
    })

    describe('select', () => {
      it('renders a select trigger', () => {
        render(() => (
          <Toolbar.Root>
            <Select.Root defaultValue="a">
              <Toolbar.Button
                data-testid="button"
                render={(props) => <Select.Trigger {...(props as any)} />}
              />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="a">a</Select.Item>
                    <Select.Item value="b">b</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Toolbar.Root>
        ))

        const trigger = screen.getByTestId('button')
        expect(trigger).toBe(screen.getByRole('combobox'))
        expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
      })

      it('handles interactions', async () => {
        const handleValueChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Select.Root defaultValue="a" onValueChange={handleValueChange}>
              <Toolbar.Button
                data-testid="button"
                render={(props) => <Select.Trigger {...(props as any)} />}
              />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup data-testid="popup">
                    <Select.Item value="a">a</Select.Item>
                    <Select.Item value="b">b</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Toolbar.Root>
        ))

        expect(screen.queryByRole('listbox')).toBeNull()

        const trigger = screen.getByTestId('button')
        trigger.focus()
        fireEvent.click(trigger)

        expect(screen.getByRole('listbox')).toBe(screen.getByTestId('popup'))

        userClick(screen.getByRole('option', { name: 'b' }))
        await waitFor(() => {
          expect(screen.queryByRole('listbox')).toBeNull()
        })

        expect(handleValueChange).toHaveBeenCalledTimes(1)
        expect(handleValueChange).toHaveBeenCalledWith('b', expect.anything())
      })

      it('disabled state', () => {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Select.Root defaultValue="a" onValueChange={onValueChange} onOpenChange={onOpenChange}>
              <Toolbar.Button disabled render={(props) => <Select.Trigger {...(props as any)} />} />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="a">a</Select.Item>
                    <Select.Item value="b">b</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Toolbar.Root>
        ))

        const trigger = screen.getByRole('combobox')
        expect(trigger.hasAttribute('disabled')).toBe(false)
        expect(trigger.hasAttribute('data-disabled')).toBe(true)
        expect(trigger.getAttribute('aria-disabled')).toBe('true')

        fireEvent.click(trigger)
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        fireEvent.keyDown(trigger, { key: 'Enter' })

        expect(onOpenChange).toHaveBeenCalledTimes(0)
        expect(onValueChange).toHaveBeenCalledTimes(0)
        expect(screen.queryByRole('listbox')).toBeNull()
      })
    })

    describe('dialog', () => {
      it('renders a dialog trigger', () => {
        render(() => (
          <Toolbar.Root>
            <Dialog.Root modal={false}>
              <Toolbar.Button
                render={(props) => <Dialog.Trigger {...(props as any)} data-testid="trigger" />}
              />
              <Dialog.Portal>
                <Dialog.Backdrop />
                <Dialog.Popup>
                  <Dialog.Title>title text</Dialog.Title>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Toolbar.Root>
        ))

        expect(screen.getByTestId('trigger')).toBe(screen.getByRole('button'))
      })

      it('handles interactions', async () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Dialog.Root modal={false} onOpenChange={onOpenChange}>
              <Toolbar.Button render={(props) => <Dialog.Trigger {...(props as any)} />} />
              <Dialog.Portal>
                <Dialog.Backdrop />
                <Dialog.Popup>
                  <Dialog.Title>title text</Dialog.Title>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Toolbar.Root>
        ))

        expect(screen.queryByText('title text')).toBeNull()

        const trigger = screen.getByRole('button')
        trigger.focus()
        fireEvent.click(trigger)

        expect(screen.getByText('title text')).toBeTruthy()
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange).toHaveBeenNthCalledWith(1, true, expect.anything())

        fireEvent.keyDown(document, { key: 'Escape' })
        await waitFor(() => {
          expect(screen.queryByText('title text')).toBeNull()
        })
        expect(onOpenChange).toHaveBeenCalledTimes(2)
        expect(onOpenChange).toHaveBeenNthCalledWith(2, false, expect.anything())
      })

      it('disabled state', () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Dialog.Root modal={false} onOpenChange={onOpenChange}>
              <Toolbar.Button disabled render={(props) => <Dialog.Trigger {...(props as any)} />} />
              <Dialog.Portal>
                <Dialog.Backdrop />
                <Dialog.Popup>
                  <Dialog.Title>title text</Dialog.Title>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Toolbar.Root>
        ))

        const trigger = screen.getByRole('button')
        expect(trigger.hasAttribute('disabled')).toBe(false)
        expect(trigger.hasAttribute('data-disabled')).toBe(true)
        expect(trigger.getAttribute('aria-disabled')).toBe('true')

        fireEvent.click(trigger)
        fireEvent.keyDown(trigger, { key: 'Enter' })
        fireEvent.keyDown(trigger, { key: ' ' })
        expect(onOpenChange).toHaveBeenCalledTimes(0)
        expect(screen.queryByText('title text')).toBeNull()
      })

      it('prevents composite keydowns from escaping', async () => {
        render(() => (
          <Toolbar.Root>
            <Dialog.Root modal={false}>
              <Toolbar.Button render={(props) => <Dialog.Trigger {...(props as any)} />}>
                dialog
              </Toolbar.Button>
              <Dialog.Portal>
                <Dialog.Popup />
              </Dialog.Portal>
            </Dialog.Root>

            <Toolbar.Button>empty</Toolbar.Button>
          </Toolbar.Root>
        ))

        expect(screen.queryByRole('dialog')).toBeNull()

        const trigger = screen.getByRole('button', { name: 'dialog' })
        fireEvent.click(trigger)

        const dialog = await screen.findByRole('dialog')
        dialog.focus()
        fireEvent.keyDown(dialog, { key: 'ArrowRight' })

        expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'empty' }))
      })
    })

    describe('alertDialog', () => {
      it('handles interactions', async () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <AlertDialog.Root onOpenChange={onOpenChange}>
              <Toolbar.Button render={(props) => <AlertDialog.Trigger {...(props as any)} />} />
              <AlertDialog.Portal>
                <AlertDialog.Backdrop />
                <AlertDialog.Popup>
                  <AlertDialog.Title>title text</AlertDialog.Title>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </Toolbar.Root>
        ))

        expect(screen.queryByText('title text')).toBeNull()

        const trigger = screen.getByRole('button')
        trigger.focus()
        fireEvent.click(trigger)

        expect(screen.getByText('title text')).toBeTruthy()
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange).toHaveBeenNthCalledWith(1, true, expect.anything())

        fireEvent.keyDown(document, { key: 'Escape' })
        await waitFor(() => {
          expect(screen.queryByText('title text')).toBeNull()
        })
        expect(onOpenChange).toHaveBeenCalledTimes(2)
        expect(onOpenChange).toHaveBeenNthCalledWith(2, false, expect.anything())
      })

      it('prevents composite keydowns from escaping', async () => {
        render(() => (
          <Toolbar.Root>
            <AlertDialog.Root>
              <Toolbar.Button render={(props) => <AlertDialog.Trigger {...(props as any)} />}>
                dialog
              </Toolbar.Button>
              <AlertDialog.Portal>
                <AlertDialog.Popup />
              </AlertDialog.Portal>
            </AlertDialog.Root>

            <Toolbar.Button>empty</Toolbar.Button>
          </Toolbar.Root>
        ))

        expect(screen.queryByRole('alertdialog')).toBeNull()

        const trigger = screen.getByRole('button', { name: 'dialog' })
        fireEvent.click(trigger)

        const alertDialog = await screen.findByRole('alertdialog')
        alertDialog.focus()
        fireEvent.keyDown(alertDialog, { key: 'ArrowRight' })

        expect(document.activeElement).not.toBe(
          screen.getByRole('button', { name: 'empty', hidden: true }),
        )
      })
    })

    describe('popover', () => {
      it('renders a popover trigger', () => {
        render(() => (
          <Toolbar.Root>
            <Popover.Root>
              <Toolbar.Button
                render={(props) => <Popover.Trigger {...(props as any)} data-testid="trigger" />}
              />
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>Content</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </Toolbar.Root>
        ))

        expect(screen.getByTestId('trigger')).toBe(screen.getByRole('button'))
        expect(screen.getByRole('button').getAttribute('aria-haspopup')).toBe('dialog')
      })

      it('handles interactions', async () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Popover.Root onOpenChange={onOpenChange}>
              <Toolbar.Button render={(props) => <Popover.Trigger {...(props as any)} />} />
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>Content</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </Toolbar.Root>
        ))

        expect(screen.queryByText('Content')).toBeNull()

        const trigger = screen.getByRole('button')
        trigger.focus()
        fireEvent.click(trigger)

        expect(screen.getByText('Content')).toBeTruthy()
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange).toHaveBeenNthCalledWith(1, true, expect.anything())

        fireEvent.keyDown(document, { key: 'Escape' })
        await waitFor(() => {
          expect(screen.queryByText('Content')).toBeNull()
        })
        expect(onOpenChange).toHaveBeenCalledTimes(2)
        expect(onOpenChange).toHaveBeenNthCalledWith(2, false, expect.anything())
      })

      it('disabled state', () => {
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Popover.Root onOpenChange={onOpenChange}>
              <Toolbar.Button
                disabled
                render={(props) => <Popover.Trigger {...(props as any)} />}
              />
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup>Content</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </Toolbar.Root>
        ))

        const trigger = screen.getByRole('button')
        expect(trigger.hasAttribute('disabled')).toBe(false)
        expect(trigger.hasAttribute('data-disabled')).toBe(true)
        expect(trigger.getAttribute('aria-disabled')).toBe('true')

        fireEvent.click(trigger)
        fireEvent.keyDown(trigger, { key: 'Enter' })
        fireEvent.keyDown(trigger, { key: ' ' })
        expect(onOpenChange).toHaveBeenCalledTimes(0)
        expect(screen.queryByText('Content')).toBeNull()
      })
    })

    describe('toggle and ToggleGroup', () => {
      it('renders toggle and toggle group', () => {
        render(() => (
          <Toolbar.Root>
            <Toolbar.Button render={(props) => <Toggle {...(props as any)} value="apple" />} />
            <ToggleGroup>
              <Toolbar.Button render={(props) => <Toggle {...(props as any)} value="one" />} />
              <Toolbar.Button render={(props) => <Toggle {...(props as any)} value="two" />} />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const buttons = screen.getAllByRole('button')
        expect(buttons.length).toBe(3)
        buttons.forEach((button) => {
          expect(button.hasAttribute('aria-pressed')).toBe(true)
        })
      })

      it('handles interactions', () => {
        const onPressedChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Toolbar.Button
              render={(props) => (
                <Toggle {...(props as any)} value="apple" onPressedChange={onPressedChange} />
              )}
            />
            <ToggleGroup>
              <Toolbar.Button
                render={(props) => (
                  <Toggle {...(props as any)} value="one" onPressedChange={onPressedChange} />
                )}
              />
              <Toolbar.Button
                render={(props) => (
                  <Toggle {...(props as any)} value="two" onPressedChange={onPressedChange} />
                )}
              />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const [button1, button2, button3] = screen.getAllByRole('button')
        ;[button1, button2, button3].forEach((button) => {
          expect(button!.getAttribute('aria-pressed')).toBe('false')
        })

        button1!.focus()
        fireEvent.click(button1!)
        expect(onPressedChange).toHaveBeenCalledTimes(1)
        expect(button1!.getAttribute('aria-pressed')).toBe('true')

        fireEvent.keyDown(button1!, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(button2)

        fireEvent.click(button2!)
        expect(onPressedChange).toHaveBeenCalledTimes(2)
        expect(button2!.getAttribute('aria-pressed')).toBe('true')

        fireEvent.keyDown(button2!, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(button3)

        fireEvent.click(button3!)
        expect(onPressedChange).toHaveBeenCalledTimes(3)
        expect(button3!.getAttribute('aria-pressed')).toBe('true')
      })

      it('disabled state', () => {
        const onPressedChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <Toolbar.Button
              disabled
              render={(props) => (
                <Toggle {...(props as any)} value="apple" onPressedChange={onPressedChange} />
              )}
            />
            <ToggleGroup>
              <Toolbar.Button
                disabled
                render={(props) => (
                  <Toggle {...(props as any)} value="one" onPressedChange={onPressedChange} />
                )}
              />
              <Toolbar.Button
                disabled
                render={(props) => (
                  <Toggle {...(props as any)} value="two" onPressedChange={onPressedChange} />
                )}
              />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const [button1, button2, button3] = screen.getAllByRole('button')
        ;[button1, button2, button3].forEach((button) => {
          expect(button!.getAttribute('aria-pressed')).toBe('false')
          expect(button!.hasAttribute('disabled')).toBe(false)
          expect(button!.hasAttribute('data-disabled')).toBe(true)
          expect(button!.getAttribute('aria-disabled')).toBe('true')
          fireEvent.click(button!)
          fireEvent.keyDown(button!, { key: 'Enter' })
          fireEvent.keyDown(button!, { key: ' ' })
        })

        expect(onPressedChange).toHaveBeenCalledTimes(0)
      })

      it('navigates and selects direct ToggleGroup > Toggle children', () => {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <ToggleGroup defaultValue={['one']} onValueChange={onValueChange}>
              <Toggle value="one" data-testid="one" />
              <Toggle value="two" data-testid="two" />
              <Toggle value="three" data-testid="three" />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const one = screen.getByTestId('one')
        const two = screen.getByTestId('two')
        const three = screen.getByTestId('three')

        expect(one.getAttribute('aria-pressed')).toBe('true')

        one.focus()
        fireEvent.keyDown(one, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(two)

        fireEvent.keyDown(two, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(three)

        fireEvent.click(three)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0]?.[0]).toEqual(['three'])
        expect(one.getAttribute('aria-pressed')).toBe('false')
        expect(three.getAttribute('aria-pressed')).toBe('true')
      })

      it('skips disabled direct ToggleGroup > Toggle children', () => {
        render(() => (
          <Toolbar.Root>
            <ToggleGroup>
              <Toggle value="one" data-testid="one" />
              <Toggle value="two" data-testid="two" disabled />
              <Toggle value="three" data-testid="three" />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const one = screen.getByTestId('one')
        const two = screen.getByTestId('two') as HTMLButtonElement
        const three = screen.getByTestId('three')

        expect(two.disabled).toBe(true)

        one.focus()
        fireEvent.keyDown(one, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(three)
      })

      it('supports multiple selection for direct ToggleGroup > Toggle children', () => {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Toolbar.Root>
            <ToggleGroup multiple defaultValue={['one']} onValueChange={onValueChange}>
              <Toggle value="one" data-testid="one" />
              <Toggle value="two" data-testid="two" />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const one = screen.getByTestId('one')
        const two = screen.getByTestId('two')

        one.focus()
        fireEvent.keyDown(one, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(two)

        fireEvent.click(two)
        expect(onValueChange.mock.calls[0]?.[0]).toEqual(['one', 'two'])
        expect(one.getAttribute('aria-pressed')).toBe('true')
        expect(two.getAttribute('aria-pressed')).toBe('true')
      })

      it('supports a controlled ToggleGroup value', () => {
        const [value, setValue] = createSignal<Array<string>>([])

        render(() => (
          <Toolbar.Root>
            <ToggleGroup value={value()} onValueChange={(next) => setValue(next)}>
              <Toggle value="one" data-testid="one" />
              <Toggle value="two" data-testid="two" />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const one = screen.getByTestId('one')
        expect(one.getAttribute('aria-pressed')).toBe('false')

        fireEvent.click(one)
        expect(one.getAttribute('aria-pressed')).toBe('true')
      })

      it('disables direct ToggleGroup children when Toolbar.Group is disabled', () => {
        render(() => (
          <Toolbar.Root>
            <Toolbar.Button data-testid="before" />
            <Toolbar.Group disabled>
              <ToggleGroup>
                <Toggle value="one" data-testid="one" />
                <Toggle value="two" data-testid="two" />
              </ToggleGroup>
            </Toolbar.Group>
            <Toolbar.Button data-testid="after" />
          </Toolbar.Root>
        ))

        const before = screen.getByTestId('before')
        const one = screen.getByTestId('one') as HTMLButtonElement
        const two = screen.getByTestId('two') as HTMLButtonElement
        const after = screen.getByTestId('after')

        expect(one.disabled).toBe(true)
        expect(one.hasAttribute('data-disabled')).toBe(true)
        expect(two.disabled).toBe(true)
        expect(two.hasAttribute('data-disabled')).toBe(true)

        before.focus()
        fireEvent.keyDown(before, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(after)
      })

      it('skips a direct Toggle that becomes disabled at runtime', () => {
        const [twoDisabled, setTwoDisabled] = createSignal(false)

        render(() => (
          <Toolbar.Root>
            <ToggleGroup>
              <Toggle value="one" data-testid="one" />
              <Toggle value="two" data-testid="two" disabled={twoDisabled()} />
              <Toggle value="three" data-testid="three" />
            </ToggleGroup>
          </Toolbar.Root>
        ))

        const one = screen.getByTestId('one')
        const three = screen.getByTestId('three')

        one.focus()
        setTwoDisabled(true)
        flush()

        fireEvent.keyDown(one, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(three)
      })
    })
  })
})

describe('audit regression B2: Toolbar + ToggleGroup single roving tab stop', () => {
  it('shares one roving tab stop across Toolbar.Button and ToggleGroup in LTR and RTL', () => {
    const { unmount } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button>A</Toolbar.Button>
        <ToggleGroup>
          <Toggle value="b">B</Toggle>
          <Toggle value="c">C</Toggle>
        </ToggleGroup>
        <Toolbar.Button>D</Toolbar.Button>
      </Toolbar.Root>
    ))

    const a = screen.getByRole('button', { name: 'A' })
    const b = screen.getByRole('button', { name: 'B' })
    const c = screen.getByRole('button', { name: 'C' })
    const d = screen.getByRole('button', { name: 'D' })

    expect([a, b, c, d].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1'])

    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(b)
    fireEvent.keyDown(b, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(c)
    fireEvent.keyDown(c, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(d)
    fireEvent.keyDown(d, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(a)

    // Selection still works on Toggle inside Toolbar
    fireEvent.click(b)
    expect(b.getAttribute('aria-pressed')).toBe('true')
    unmount()

    render(() => (
      <DirectionProvider direction="rtl">
        <Toolbar.Root>
          <Toolbar.Button>A</Toolbar.Button>
          <ToggleGroup>
            <Toggle value="b">B</Toggle>
            <Toggle value="c">C</Toggle>
          </ToggleGroup>
          <Toolbar.Button>D</Toolbar.Button>
        </Toolbar.Root>
      </DirectionProvider>
    ))
    const aRtl = screen.getByRole('button', { name: 'A' })
    const bRtl = screen.getByRole('button', { name: 'B' })
    aRtl.focus()
    fireEvent.keyDown(aRtl, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(bRtl)
  })

  it('does not double-register Toolbar.Button rendered as Toggle', () => {
    render(() => (
      <Toolbar.Root>
        <ToggleGroup>
          <Toolbar.Button render={(p) => <Toggle {...p} value="bold" />}>Bold</Toolbar.Button>
          <Toolbar.Button render={(p) => <Toggle {...p} value="italic" />}>Italic</Toolbar.Button>
        </ToggleGroup>
      </Toolbar.Root>
    ))
    const bold = screen.getByRole('button', { name: 'Bold' })
    const italic = screen.getByRole('button', { name: 'Italic' })
    expect(bold.getAttribute('tabindex')).toBe('0')
    expect(italic.getAttribute('tabindex')).toBe('-1')
    bold.focus()
    fireEvent.keyDown(bold, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(italic)
  })

  it('skips toolbar buttons under a display:none ancestor for tabIndex=0 and arrow navigation while preserving disabled-but-focusable', () => {
    render(() => (
      <Toolbar.Root>
        <div style={{ display: 'none' }}>
          <Toolbar.Button data-testid="tb-hidden">Hidden</Toolbar.Button>
        </div>
        <Toolbar.Button disabled data-testid="tb-disabled-focusable">
          Disabled Focusable
        </Toolbar.Button>
        <Toolbar.Button data-testid="tb-visible">Visible</Toolbar.Button>
      </Toolbar.Root>
    ))
    flush()

    const hiddenBtn = screen.getByTestId('tb-hidden')
    const disabledFocusable = screen.getByTestId('tb-disabled-focusable')
    const visibleBtn = screen.getByTestId('tb-visible')

    expect(hiddenBtn.getAttribute('tabindex')).toBe('-1')
    expect(disabledFocusable.getAttribute('tabindex')).toBe('0')
    expect(visibleBtn.getAttribute('tabindex')).toBe('-1')

    disabledFocusable.focus()
    fireEvent.keyDown(disabledFocusable, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(visibleBtn)

    fireEvent.keyDown(visibleBtn, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(disabledFocusable)
  })

  it('moves tabIndex=0 to the next visible item when the active toolbar button or its ancestor becomes hidden dynamically', async () => {
    const [hideFirst, setHideFirst] = createSignal(false)

    render(() => (
      <Toolbar.Root>
        <div style={{ display: hideFirst() ? 'none' : undefined }}>
          <Toolbar.Button data-testid="dyn-tb-a">First</Toolbar.Button>
        </div>
        <Toolbar.Button data-testid="dyn-tb-b">Second</Toolbar.Button>
      </Toolbar.Root>
    ))
    flush()

    const btnA = screen.getByTestId('dyn-tb-a')
    const btnB = screen.getByTestId('dyn-tb-b')
    expect(btnA.getAttribute('tabindex')).toBe('0')
    expect(btnB.getAttribute('tabindex')).toBe('-1')

    setHideFirst(true)
    flush()
    await Promise.resolve()
    flush()

    expect(btnA.getAttribute('tabindex')).toBe('-1')
    expect(btnB.getAttribute('tabindex')).toBe('0')

    setHideFirst(false)
    flush()
    await Promise.resolve()
    flush()

    expect(btnA.getAttribute('tabindex')).toBe('0')
    expect(btnB.getAttribute('tabindex')).toBe('-1')
  })
})
