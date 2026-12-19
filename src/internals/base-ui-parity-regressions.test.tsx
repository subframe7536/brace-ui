import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Accordion } from '../accordion'
import { Autocomplete } from '../autocomplete'
import { Checkbox } from '../checkbox'
import { CheckboxGroup } from '../checkbox-group'
import { Combobox } from '../combobox'
import { Dialog } from '../dialog'
import { Field } from '../field'
import { Form } from '../form'
import { Input } from '../input'
import { Menu } from '../menu'
import { Menubar } from '../menubar'
import { NavigationMenu } from '../navigation-menu'
import { NumberField } from '../number-field'
import { OTPField } from '../otp-field'
import { Popover } from '../popover'
import { Radio } from '../radio'
import { RadioGroup } from '../radio-group'
import { ScrollArea } from '../scroll-area'
import { Select } from '../select'
import { Slider } from '../slider'
import { Switch } from '../switch'
import { Tabs } from '../tabs'
import { Toggle } from '../toggle'
import { ToggleGroup } from '../toggle-group'
import { Toolbar } from '../toolbar'

describe('base UI behavioral parity regressions (F01–F15)', () => {
  describe('f01: RadioGroup native input sync on cancel / controlled rejection', () => {
    it('restores native radio checked state when controlled value does not update', () => {
      render(() => (
        <RadioGroup name="plan" value="a">
          <Radio.Root value="a" data-testid="radio-a" />
          <Radio.Root value="b" data-testid="radio-b" />
        </RadioGroup>
      ))
      flush()

      const inputs = document.querySelectorAll<HTMLInputElement>('input[type="radio"][name="plan"]')
      expect(inputs).toHaveLength(2)
      expect(inputs[0]!.checked).toBe(true)
      expect(inputs[1]!.checked).toBe(false)

      fireEvent.click(inputs[1]!)
      flush()

      expect(inputs[0]!.checked).toBe(true)
      expect(inputs[1]!.checked).toBe(false)
    })

    it('restores native radio checked state when onValueChange calls details.cancel()', () => {
      render(() => (
        <RadioGroup
          name="tier"
          defaultValue="a"
          onValueChange={(_val, details) => details.cancel()}
        >
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      ))
      flush()

      const inputs = document.querySelectorAll<HTMLInputElement>('input[type="radio"][name="tier"]')
      expect(inputs[0]!.checked).toBe(true)

      fireEvent.click(inputs[1]!)
      flush()

      expect(inputs[0]!.checked).toBe(true)
      expect(inputs[1]!.checked).toBe(false)
    })
  })

  describe('f02: Required form validation for Select, Combobox, and Autocomplete', () => {
    it('blocks Form submission when required Select is empty and allows when filled', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="form" onFormSubmit={onFormSubmit}>
          <Field.Root name="fruit">
            <Select.Root required>
              <Select.Trigger data-testid="trigger">
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="apple">Apple</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
            <Field.Error />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent.submit(form)
      expect(onFormSubmit).not.toHaveBeenCalled()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      const apple = screen.getByText('Apple')
      fireEvent.pointerDown(apple)
      fireEvent.pointerUp(apple)
      fireEvent.click(apple)
      flush()

      fireEvent.submit(form)
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0]![0]).toEqual({ fruit: 'apple' })
    })

    it('blocks Form submission when required Combobox or Autocomplete is empty', () => {
      const onComboSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="combo-form" onFormSubmit={onComboSubmit}>
          <Field.Root name="item">
            <Combobox.Root items={['Alpha']} required>
              <Combobox.Input />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
            <Field.Error />
          </Field.Root>
        </Form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('combo-form'))
      expect(onComboSubmit).not.toHaveBeenCalled()

      const onAutoSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form data-testid="auto-form" onFormSubmit={onAutoSubmit}>
          <Field.Root name="query">
            <Autocomplete.Root items={['Alpha']} required>
              <Autocomplete.Input />
            </Autocomplete.Root>
            <Field.Error />
          </Field.Root>
        </Form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('auto-form'))
      expect(onAutoSubmit).not.toHaveBeenCalled()
    })
  })

  describe('f03: Form reset restores Select, Combobox, and NumberField defaults', () => {
    it('resets NumberField and Select to default values on form.reset()', () => {
      render(() => (
        <form data-testid="reset-form">
          <NumberField.Root name="qty" defaultValue={5}>
            <NumberField.Input data-testid="num-input" />
            <NumberField.Increment data-testid="inc">+</NumberField.Increment>
          </NumberField.Root>
          <Select.Root name="color" defaultValue="red">
            <Select.Trigger data-testid="sel-trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="red">Red</Select.Item>
                  <Select.Item value="blue">Blue</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </form>
      ))
      flush()

      fireEvent.pointerDown(screen.getByTestId('inc'), { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(screen.getByTestId('inc'), { button: 0, pointerType: 'mouse' })
      flush()
      expect((screen.getByTestId('num-input') as HTMLInputElement).value).toBe('6')

      fireEvent.click(screen.getByTestId('sel-trigger'))
      flush()
      const blue = screen.getByText('Blue')
      fireEvent.pointerDown(blue)
      fireEvent.pointerUp(blue)
      fireEvent.click(blue)
      flush()
      expect(screen.getByTestId('sel-trigger').textContent).toContain('Blue')

      const form = screen.getByTestId('reset-form') as HTMLFormElement
      form.reset()
      flush()

      expect((screen.getByTestId('num-input') as HTMLInputElement).value).toBe('5')
      expect(screen.getByTestId('sel-trigger').textContent).toContain('Red')
    })
  })

  describe('f04 & F05: Select form serialization & hidden input accessibility/autofill', () => {
    it('serializes Select multiple values as repeated entries and omits empty selection', () => {
      const items = [
        { id: '1', label: 'One' },
        { id: '2', label: 'Two' },
      ]
      render(() => (
        <form data-testid="multi-form">
          <Select.Root
            name="tags"
            multiple
            defaultValue={[items[0]!, items[1]!]}
            itemToStringValue={(item) => item.id}
            itemToStringLabel={(item) => item.label}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
          <Select.Root name="empty-multi" multiple>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('multi-form') as HTMLFormElement
      const data = new FormData(form)
      expect(data.getAll('tags')).toEqual(['1', '2'])
      expect(data.has('empty-multi')).toBe(false)

      const hiddenInputs = form.querySelectorAll<HTMLInputElement>('input[aria-hidden="true"]')
      expect(hiddenInputs.length).toBeGreaterThan(0)
      for (const input of hiddenInputs) {
        expect(input.getAttribute('tabindex')).toBe('-1')
      }
    })

    it('updates Combobox selected value when hidden input receives autofill change', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <form>
          <Combobox.Root name="fruit" items={['Apple', 'Banana']} onValueChange={onValueChange}>
            <Combobox.Input data-testid="cb-input" />
          </Combobox.Root>
        </form>
      ))
      flush()

      const hidden = document.querySelector<HTMLInputElement>('input[name="fruit"]')!
      expect(hidden.getAttribute('tabindex')).toBe('-1')
      expect(hidden.getAttribute('aria-hidden')).toBe('true')

      hidden.value = 'Banana'
      fireEvent.change(hidden)
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Banana', expect.any(Object))
      expect((screen.getByTestId('cb-input') as HTMLInputElement).value).toBe('Banana')
    })
  })

  describe('f06: Select ArrowUp last item & closed focus typeahead', () => {
    it('opens to last item on ArrowUp with list-navigation reason', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root onOpenChange={onOpenChange}>
          <Select.Trigger data-testid="sel-trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
                <Select.Item value="c">Gamma</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('sel-trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      flush()

      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe('list-navigation')
      expect(screen.getByRole('option', { name: 'Gamma' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('supports closed typeahead immediately after focusing Select.Trigger', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root onValueChange={onValueChange}>
          <Select.Trigger data-testid="sel-trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="alpha">Alpha</Select.Item>
                <Select.Item value="beta">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('sel-trigger')
      fireEvent.focus(trigger)
      flush()
      fireEvent.keyDown(trigger, { key: 'b' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('beta', expect.any(Object))
    })
  })

  describe('f07: Combobox & Autocomplete keyboard parity & positioner align', () => {
    it('combobox ArrowDown opens and highlights first item, Space selects when empty, Shift+Enter ignored, closed Escape clears', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={['Alpha', 'Beta']} onValueChange={onValueChange}>
          <Combobox.Input data-testid="cb-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="cb-popup">
                <Combobox.List>
                  <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                  <Combobox.Item value="Beta">Beta</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByTestId('cb-input') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(screen.getByTestId('cb-popup').getAttribute('data-align')).toBe('center')
      expect(screen.getByRole('option', { name: 'Alpha' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      // Shift+Enter does not select
      fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      // Space selects highlighted item when input is empty
      fireEvent.keyDown(input, { key: ' ' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Alpha', expect.any(Object))
      expect(input.value).toBe('Alpha')

      // Closed Escape clears value
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(input.value).toBe('')
      expect(onValueChange).toHaveBeenLastCalledWith(
        null,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('autocomplete ArrowDown opens without highlighting and Enter closes while allowing submit', () => {
      const onSubmit = vi.fn<(...args: Array<any>) => any>((e) => e.preventDefault())
      render(() => (
        <form onSubmit={onSubmit}>
          <Autocomplete.Root items={['Alpha', 'Beta']}>
            <Autocomplete.Input data-testid="ac-input" />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.List>
                    <Autocomplete.Item value="Alpha">Alpha</Autocomplete.Item>
                    <Autocomplete.Item value="Beta">Beta</Autocomplete.Item>
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('ac-input') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Alpha' }).hasAttribute('data-highlighted')).toBe(
        false,
      )

      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(enterEvent)
      flush()
      expect(enterEvent.defaultPrevented).toBe(false)
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(input.value).toBe('')
    })
  })

  describe('f08: IME Escape does not dismiss overlays', () => {
    it('ignores Escape during active IME composition on Dialog', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dlg-popup">
              <input data-testid="dlg-input" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()

      const input = screen.getByTestId('dlg-input')
      fireEvent.keyDown(input, { key: 'Escape', isComposing: true })
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dlg-popup')).toBeTruthy()
    })
  })

  describe('f09: Menu disabled item focus & canceled Escape focus retention', () => {
    it('focuses disabled menu items on ArrowDown and retains focus when Escape is canceled', async () => {
      render(() => (
        <Menu.Root
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && details.reason === 'escape-key') {
              details.cancel()
            }
          }}
        >
          <Menu.Trigger data-testid="menu-trigger">Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item disabled data-testid="item-1">
                  Disabled
                </Menu.Item>
                <Menu.Item data-testid="item-2">Enabled</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
      flush()

      const trigger = screen.getByTestId('menu-trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      flush()

      await new Promise<void>((r) => {
        setTimeout(r, 20)
      })
      const item1 = screen.getByTestId('item-1')
      expect(item1.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(item1)

      fireEvent.keyDown(item1, { key: 'Escape' })
      flush()
      expect(document.activeElement).toBe(item1)
    })
  })

  describe('f10: Tabs disabled focus, Menubar roving tabindex, Accordion arrow keys', () => {
    it('focuses disabled tab without activating it', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" data-testid="tab-a">
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" disabled data-testid="tab-b">
              B
            </Tabs.Tab>
            <Tabs.Tab value="c" data-testid="tab-c">
              C
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))
      flush()

      const tabA = screen.getByTestId('tab-a')
      tabA.focus()
      fireEvent.keyDown(tabA, { key: 'ArrowRight' })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('tab-b'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('uses single roving tabindex across Menubar triggers', () => {
      render(() => (
        <Menubar>
          <Menu.Root>
            <Menu.Trigger data-testid="mb-1">File</Menu.Trigger>
          </Menu.Root>
          <Menu.Root>
            <Menu.Trigger data-testid="mb-2">Edit</Menu.Trigger>
          </Menu.Root>
        </Menubar>
      ))
      flush()

      expect(screen.getByTestId('mb-1').getAttribute('tabindex')).toBe('0')
      expect(screen.getByTestId('mb-2').getAttribute('tabindex')).toBe('-1')
    })

    it('does not move focus on ArrowDown in Accordion triggers', () => {
      render(() => (
        <Accordion.Root>
          <Accordion.Item value="1">
            <Accordion.Header>
              <Accordion.Trigger data-testid="acc-1">One</Accordion.Trigger>
            </Accordion.Header>
          </Accordion.Item>
          <Accordion.Item value="2">
            <Accordion.Header>
              <Accordion.Trigger data-testid="acc-2">Two</Accordion.Trigger>
            </Accordion.Header>
          </Accordion.Item>
        </Accordion.Root>
      ))
      flush()

      const acc1 = screen.getByTestId('acc-1')
      acc1.focus()
      fireEvent.keyDown(acc1, { key: 'ArrowDown' })
      flush()

      expect(document.activeElement).toBe(acc1)
    })
  })

  describe('f11: NumberField stepper pointerdown preventDefault', () => {
    it('prevents default on mouse pointerdown even when stepper is disabled', () => {
      render(() => (
        <NumberField.Root defaultValue={10} max={10}>
          <NumberField.Input />
          <NumberField.Increment data-testid="inc">+</NumberField.Increment>
        </NumberField.Root>
      ))
      flush()

      const inc = screen.getByTestId('inc')
      const ev = new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true })
      inc.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })
  })

  describe('f12: Button Space defaultPrevented, composite Space keydown, disabled Switch/Checkbox tabindex', () => {
    it('activates Toolbar.Button and Toggle inside ToggleGroup on Space keydown', () => {
      const onToolbarClick = vi.fn<(...args: Array<any>) => any>()
      const onGroupChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <Toolbar.Root>
            <Toolbar.Button
              nativeButton={false}
              render={(p) => <span {...p} />}
              onClick={onToolbarClick}
            >
              Bold
            </Toolbar.Button>
          </Toolbar.Root>
          <ToggleGroup onValueChange={onGroupChange}>
            <Toggle
              value="italic"
              nativeButton={false}
              render={(p) => <span {...p} />}
              data-testid="tg-toggle"
            >
              Italic
            </Toggle>
          </ToggleGroup>
        </div>
      ))
      flush()

      fireEvent.keyDown(screen.getByText('Bold'), { key: ' ' })
      expect(onToolbarClick).toHaveBeenCalledTimes(1)

      fireEvent.keyDown(screen.getByTestId('tg-toggle'), { key: ' ' })
      flush()
      expect(onGroupChange).toHaveBeenCalledWith(['italic'], expect.any(Object))
    })

    it('sets tabindex=-1 on disabled Checkbox and Switch so programmatic focus works', () => {
      render(() => (
        <div>
          <Checkbox.Root disabled data-testid="cb" />
          <Switch.Root disabled data-testid="sw" />
        </div>
      ))
      flush()

      expect(screen.getByTestId('cb').getAttribute('tabindex')).toBe('-1')
      expect(screen.getByTestId('sw').getAttribute('tabindex')).toBe('-1')
    })
  })

  describe('f13: Dialog & Popover defaultOpen focus restore & Close trigger details', () => {
    it('restores focus to sole trigger when defaultOpen Dialog closes and passes trigger on close-press', () => {
      const onDialogOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Dialog.Root defaultOpen onOpenChange={onDialogOpenChange}>
          <Dialog.Trigger data-testid="dlg-trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close data-testid="dlg-close">Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()

      const dlgTrigger = screen.getByTestId('dlg-trigger')
      fireEvent.click(screen.getByTestId('dlg-close'))
      flush()
      expect(onDialogOpenChange).toHaveBeenCalledTimes(1)
      expect(onDialogOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onDialogOpenChange.mock.calls[0]?.[1]?.reason).toBe('close-press')
      expect(onDialogOpenChange.mock.calls[0]?.[1]?.trigger).toBe(dlgTrigger)
      expect(document.activeElement).toBe(dlgTrigger)
    })

    it('restores focus to sole trigger when defaultOpen Popover closes and passes trigger on close-press', () => {
      const onPopoverOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Popover.Root defaultOpen onOpenChange={onPopoverOpenChange}>
          <Popover.Trigger data-testid="pop-trigger">Open Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close data-testid="pop-close">Close Popover</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))
      flush()

      const popTrigger = screen.getByTestId('pop-trigger')
      fireEvent.click(screen.getByTestId('pop-close'))
      flush()
      expect(onPopoverOpenChange).toHaveBeenCalledTimes(1)
      expect(onPopoverOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onPopoverOpenChange.mock.calls[0]?.[1]?.reason).toBe('close-press')
      expect(onPopoverOpenChange.mock.calls[0]?.[1]?.trigger).toBe(popTrigger)
      expect(document.activeElement).toBe(popTrigger)
    })
  })

  describe('f15: DOM parity attributes (NavigationMenu, OTPField, ScrollArea)', () => {
    it('exposes data-open on NavigationMenu Root/List, data-length on OTPField, and omits hidden on keepMounted Scrollbar', () => {
      render(() => (
        <div>
          <NavigationMenu.Root value="home" data-testid="nav-root">
            <NavigationMenu.List data-testid="nav-list">
              <NavigationMenu.Item value="home">
                <NavigationMenu.Trigger>Home</NavigationMenu.Trigger>
                <NavigationMenu.Content>Home content</NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
          </NavigationMenu.Root>

          <OTPField.Root length={6}>
            <OTPField.Input data-testid="otp-input" />
          </OTPField.Root>

          <ScrollArea.Root>
            <ScrollArea.Viewport>Content</ScrollArea.Viewport>
            <ScrollArea.Scrollbar keepMounted data-testid="sa-bar">
              <ScrollArea.Thumb />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </div>
      ))
      flush()

      expect(screen.getByTestId('nav-root').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('nav-list').hasAttribute('data-open')).toBe(true)
      expect(screen.getByTestId('otp-input').getAttribute('data-length')).toBe('6')
      expect(screen.getByTestId('sa-bar').hasAttribute('hidden')).toBe(false)
    })
  })

  describe('pR #88 review follow-up parity regressions', () => {
    it('f03: Combobox native Reset button click keeps UI and FormData aligned at defaultValue', async () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root
            name="choice"
            items={['Alpha', 'Beta']}
            defaultValue="Alpha"
            onValueChange={onValueChange}
          >
            <Combobox.Input />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
          <button type="reset">Reset</button>
        </form>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(input)
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Beta' }))
      flush()
      expect(input.value).toBe('Beta')
      expect(new FormData(formEl!).get('choice')).toBe('Beta')

      fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
      flush()
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 20)
      })
      flush()

      expect(input.value).toBe('Alpha')
      expect(onValueChange).toHaveBeenLastCalledWith(
        'Alpha',
        expect.objectContaining({ reason: 'none' }),
      )
      expect(new FormData(formEl!).get('choice')).toBe('Alpha')
    })

    it('f05: canceling autofill on Select and Combobox preserves original FormData value', () => {
      let selectForm: HTMLFormElement | undefined
      let comboboxForm: HTMLFormElement | undefined
      render(() => (
        <div>
          <form
            ref={(el) => {
              selectForm = el
            }}
          >
            <Select.Root
              name="country"
              defaultValue="CA"
              items={[
                { value: 'CA', label: 'Canada' },
                { value: 'US', label: 'United States' },
              ]}
              onValueChange={(_val, details) => {
                details.cancel()
              }}
            >
              <Select.Trigger data-testid="cancel-select-trigger">
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.List>
                      <Select.Item value="CA">Canada</Select.Item>
                      <Select.Item value="US">United States</Select.Item>
                    </Select.List>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </form>
          <form
            ref={(el) => {
              comboboxForm = el
            }}
          >
            <Combobox.Root
              name="letter"
              items={['Alpha', 'Beta']}
              defaultValue="Alpha"
              onValueChange={(_val, details) => {
                details.cancel()
              }}
            >
              <Combobox.Input data-testid="cancel-cb-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </form>
        </div>
      ))
      flush()

      const selectHidden = selectForm!.querySelector<HTMLInputElement>('input[name="country"]')!
      selectHidden.value = 'US'
      fireEvent.input(selectHidden)
      flush()
      expect(screen.getByTestId('cancel-select-trigger').textContent).toContain('Canada')
      expect(new FormData(selectForm!).get('country')).toBe('CA')

      const cbHidden = comboboxForm!.querySelector<HTMLInputElement>('input[name="letter"]')!
      cbHidden.value = 'Beta'
      fireEvent.input(cbHidden)
      flush()
      expect((screen.getByTestId('cancel-cb-input') as HTMLInputElement).value).toBe('Alpha')
      expect(new FormData(comboboxForm!).get('letter')).toBe('Alpha')
    })

    it('f05: unfocused Select without items prop force-mounts options to match autofill', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Select.Root name="country" onValueChange={onValueChange}>
            <Select.Trigger data-testid="lazy-select-trigger">
              <Select.Value placeholder="Choose" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.List>
                    <Select.Item value="CA">Canada</Select.Item>
                    <Select.Item value="US">United States</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </form>
      ))
      flush()

      const hidden = formEl!.querySelector<HTMLInputElement>('input[name="country"]')!
      hidden.value = 'US'
      fireEvent.input(hidden)
      flush()

      expect(onValueChange).toHaveBeenCalledWith('US', expect.objectContaining({ reason: 'none' }))
      expect(screen.getByTestId('lazy-select-trigger').textContent).toContain('United States')
      expect(new FormData(formEl!).get('country')).toBe('US')
    })

    it('f07: Autocomplete renders hidden companion input (preventing single-input implicit submit) and Combobox End keeps highlight', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      let autoForm: HTMLFormElement | undefined
      render(() => (
        <div>
          <form
            ref={(el) => {
              autoForm = el
            }}
          >
            <Autocomplete.Root items={['Alpha', 'Beta']}>
              <Autocomplete.Input data-testid="auto-input" />
              <Autocomplete.Portal>
                <Autocomplete.Positioner>
                  <Autocomplete.Popup>
                    <Autocomplete.List>
                      {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                    </Autocomplete.List>
                  </Autocomplete.Popup>
                </Autocomplete.Positioner>
              </Autocomplete.Portal>
            </Autocomplete.Root>
          </form>
          <Combobox.Root items={['Alpha', 'Beta']} defaultOpen onValueChange={onValueChange}>
            <Combobox.Input data-testid="cb-end-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </div>
      ))
      flush()

      // Companion hidden input ensures the form has >1 text inputs so HTML5 implicit submit never triggers
      expect(autoForm!.querySelectorAll('input').length).toBeGreaterThanOrEqual(2)

      const cbInput = screen.getByTestId('cb-end-input') as HTMLInputElement
      fireEvent.keyDown(cbInput, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(cbInput, { key: 'End' })
      flush()
      fireEvent.keyDown(cbInput, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        'Alpha',
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('f05/f06/f09: Combobox.Root.inputRef targets named hidden input, Select closed typeahead uses reason none, and Menu Escape passes details.trigger', () => {
      let cbInputRef: HTMLInputElement | null = null
      const onSelectChange = vi.fn<(...args: Array<any>) => any>()
      const onMenuOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <Combobox.Root
            name="fruit"
            items={['Apple', 'Banana']}
            inputRef={(el) => {
              cbInputRef = el
            }}
          >
            <Combobox.Input data-testid="ref-cb-input" />
          </Combobox.Root>

          <Select.Root onValueChange={onSelectChange}>
            <Select.Trigger data-testid="typeahead-select-trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal keepMounted>
              <Select.Positioner>
                <Select.Popup>
                  <Select.List>
                    <Select.Item value="apple">Apple</Select.Item>
                    <Select.Item value="cherry">Cherry</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>

          <Menu.Root
            onOpenChange={(nextOpen, details) => {
              onMenuOpenChange(nextOpen, details)
              if (!nextOpen && details.reason === 'escape-key') {
                details.cancel()
              }
            }}
          >
            <Menu.Trigger data-testid="esc-menu-trigger">Open Menu</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item data-testid="esc-menu-item">Item 1</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      ))
      flush()

      // Combobox.Root.inputRef points to named hidden input
      expect(cbInputRef).toBeInstanceOf(HTMLInputElement)
      expect(cbInputRef).not.toBe(screen.getByTestId('ref-cb-input'))
      expect((cbInputRef as unknown as HTMLInputElement).getAttribute('name')).toBe('fruit')

      // Select closed typeahead fires with reason 'none'
      fireEvent.keyDown(screen.getByTestId('typeahead-select-trigger'), { key: 'c' })
      flush()
      expect(onSelectChange).toHaveBeenCalledWith(
        'cherry',
        expect.objectContaining({ reason: 'none' }),
      )

      // Menu Escape passes details.trigger even when canceled
      const menuTrigger = screen.getByTestId('esc-menu-trigger')
      fireEvent.click(menuTrigger)
      flush()
      const menuItem = screen.getByTestId('esc-menu-item')
      menuItem.focus()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      const lastCall = onMenuOpenChange.mock.calls.at(-1)
      expect(lastCall?.[0]).toBe(false)
      expect(lastCall?.[1]?.reason).toBe('escape-key')
      expect(lastCall?.[1]?.trigger).toBe(menuTrigger)
      expect(document.activeElement).toBe(menuItem)
    })

    it('p2: unfocused Combobox without items prop force-mounts Portal options to match autofill', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root name="choice" onValueChange={onValueChange}>
            <Combobox.Input data-testid="lazy-cb-input" />
            <Combobox.Portal>
              <Combobox.Positioner data-testid="lazy-cb-positioner">
                <Combobox.Popup>
                  <Combobox.List>
                    <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                    <Combobox.Item value="Beta">Beta</Combobox.Item>
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>
      ))
      flush()

      const hidden = formEl!.querySelector<HTMLInputElement>('input[name="choice"]')!
      hidden.value = 'Beta'
      fireEvent.input(hidden)
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        'Beta',
        expect.objectContaining({ reason: 'none' }),
      )
      expect((screen.getByTestId('lazy-cb-input') as HTMLInputElement).value).toBe('Beta')
      expect(new FormData(formEl!).get('choice')).toBe('Beta')
      expect(screen.getByTestId('lazy-cb-positioner').hasAttribute('hidden')).toBe(true)
    })

    it('p2: Autocomplete with submit button allows Enter submit when no item is highlighted and blocks submit when an item is highlighted', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <form>
          <Autocomplete.Root
            items={['Alpha', 'Beta']}
            defaultValue="Alpha"
            onOpenChange={onOpenChange}
            onValueChange={onValueChange}
          >
            <Autocomplete.Input name="query" data-testid="submit-auto-input" />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.List>
                    {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
          <button type="submit">Submit</button>
        </form>
      ))
      flush()

      const input = screen.getByTestId('submit-auto-input') as HTMLInputElement
      // Open with ArrowDown (Autocomplete does not auto-highlight on open)
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation', trigger: input }),
      )

      // Press Enter with no highlighted item -> closes popup AND does not preventDefault (allows form submit)
      const submitEnter = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(submitEnter)
      flush()
      expect(submitEnter.defaultPrevented).toBe(false)
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'none', trigger: input }),
      )

      // Open again, highlight first item, press Enter -> selects item AND prevents form submit
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      const selectEnter = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(selectEnter)
      flush()
      expect(selectEnter.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalled()
    })

    it('combobox keyboard open/close passes input as details.trigger', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={['Alpha', 'Beta']} onOpenChange={onOpenChange}>
          <Combobox.Input data-testid="trigger-cb-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByTestId('trigger-cb-input') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation', trigger: input }),
      )

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(onOpenChange).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key', trigger: input }),
      )
    })
  })
  describe('f14: uncontrolled input cancel and native form reset parity', () => {
    it('keeps uncontrolled Input and Field.Control value and dirty/filled state when onValueChange calls details.cancel()', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => null)
      render(() => (
        <Form>
          <Field.Root
            name="text"
            validationMode="onChange"
            validate={validate}
            data-testid="f14-field"
          >
            <Field.Control
              data-testid="f14-fc"
              onValueChange={(_, details) => {
                details.cancel()
              }}
            />
          </Field.Root>
          <Input
            name="raw"
            data-testid="f14-input"
            onValueChange={(_, details) => {
              details.cancel()
            }}
          />
        </Form>
      ))
      flush()

      const fc = screen.getByTestId('f14-fc') as HTMLInputElement
      const fieldRoot = screen.getByTestId('f14-field')
      const raw = screen.getByTestId('f14-input') as HTMLInputElement

      fireEvent.input(fc, { target: { value: 'Bob' } })
      fireEvent.input(raw, { target: { value: 'Bob' } })
      flush()

      expect(fc.value).toBe('Bob')
      expect(raw.value).toBe('Bob')
      expect(fieldRoot.hasAttribute('data-dirty')).toBe(true)
      expect(fieldRoot.hasAttribute('data-filled')).toBe(true)
      expect(validate).not.toHaveBeenCalled()
    })

    it('preserves managed state and avoids reset callbacks on Switch, Checkbox, CheckboxGroup, RadioGroup, Slider, OTPField, and Input', () => {
      const onSwitch = vi.fn<(...args: Array<any>) => any>()
      const onCheckbox = vi.fn<(...args: Array<any>) => any>()
      const onGroup = vi.fn<(...args: Array<any>) => any>()
      const onRadio = vi.fn<(...args: Array<any>) => any>()
      const onSlider = vi.fn<(...args: Array<any>) => any>()
      const onOtp = vi.fn<(...args: Array<any>) => any>()
      const onInput = vi.fn<(...args: Array<any>) => any>()

      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Switch.Root name="sw" data-testid="f14-sw" onCheckedChange={onSwitch} />
          <Checkbox.Root name="cb" data-testid="f14-cb" onCheckedChange={onCheckbox} />
          <CheckboxGroup defaultValue={['A']} onValueChange={onGroup}>
            <Checkbox.Root name="cg" value="A" data-testid="f14-cg-a" />
            <Checkbox.Root name="cg" value="B" data-testid="f14-cg-b" />
          </CheckboxGroup>
          <RadioGroup name="rg" defaultValue="A" onValueChange={onRadio}>
            <Radio.Root value="A" data-testid="f14-rg-a" />
            <Radio.Root value="B" data-testid="f14-rg-b" />
          </RadioGroup>
          <Slider.Root name="sl" defaultValue={[20, 50]} step={5} onValueChange={onSlider}>
            <Slider.Control>
              <Slider.Track>
                <Slider.Thumb index={0} />
                <Slider.Thumb index={1} />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
          <OTPField.Root name="otp" length={3} onValueChange={onOtp}>
            <OTPField.Input data-testid="f14-otp-0" />
            <OTPField.Input data-testid="f14-otp-1" />
            <OTPField.Input data-testid="f14-otp-2" />
          </OTPField.Root>
          <Input name="txt" defaultValue="old" data-testid="f14-txt" onValueChange={onInput} />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByTestId('f14-sw'))
      fireEvent.click(screen.getByTestId('f14-cb'))
      fireEvent.click(screen.getByTestId('f14-cg-b'))
      fireEvent.click(screen.getByTestId('f14-rg-b'))
      const sliders = screen.getAllByRole('slider') as Array<HTMLInputElement>
      fireEvent.keyDown(sliders[0]!, { key: 'Home' })
      fireEvent.change(screen.getByTestId('f14-otp-0'), { target: { value: '13' } })
      fireEvent.input(screen.getByTestId('f14-txt'), { target: { value: 'new' } })
      flush()

      onSwitch.mockClear()
      onCheckbox.mockClear()
      onGroup.mockClear()
      onRadio.mockClear()
      onSlider.mockClear()
      onOtp.mockClear()
      onInput.mockClear()

      formEl!.reset()
      flush()

      expect(onSwitch).not.toHaveBeenCalled()
      expect(onCheckbox).not.toHaveBeenCalled()
      expect(onGroup).not.toHaveBeenCalled()
      expect(onRadio).not.toHaveBeenCalled()
      expect(onSlider).not.toHaveBeenCalled()
      expect(onOtp).not.toHaveBeenCalled()
      expect(onInput).not.toHaveBeenCalled()

      expect(screen.getByTestId('f14-sw').getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('f14-cb').getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('f14-cg-b').getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('f14-rg-b').getAttribute('aria-checked')).toBe('true')
      expect(sliders[0]!.value).toBe('0')
      expect(sliders[1]!.value).toBe('50')

      const fd = new FormData(formEl!)
      expect(fd.get('sw')).toBe('on')
      expect(fd.get('cb')).toBe('on')
      expect(fd.getAll('cg')).toEqual(['A', 'B'])
      expect(fd.get('rg')).toBe('B')
      expect(fd.getAll('sl')).toEqual(['0', '50'])
      expect(fd.get('otp')).toBe('13')
      expect(fd.get('txt')).toBe('old')
    })

    it('keeps Checkbox uncheckedValue, indeterminate, controlled refusal, and required in sync with FormData across form.reset()', () => {
      const [controlledChecked, setControlledChecked] = createSignal(true)
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Checkbox.Root
            name="terms"
            value="yes"
            uncheckedValue="no"
            defaultChecked={false}
            data-testid="cb-unchecked-val"
          />
          <Checkbox.Root name="tri" value="partial" indeterminate data-testid="cb-indet" />
          <Checkbox.Root
            name="locked"
            value="on"
            checked={controlledChecked()}
            onCheckedChange={() => {
              // Controlled parent refuses update without calling cancel()
            }}
            data-testid="cb-locked"
          />
          <Checkbox.Root
            name="req"
            value="ok"
            required
            defaultChecked={false}
            data-testid="cb-req"
          />
        </form>
      ))
      flush()

      // Toggle uncheckedValue and required checkboxes to checked
      fireEvent.click(screen.getByTestId('cb-unchecked-val'))
      fireEvent.click(screen.getByTestId('cb-req'))
      // Attempt to toggle controlled locked checkbox (refused)
      fireEvent.click(screen.getByTestId('cb-locked'))
      flush()

      expect(formEl!.checkValidity()).toBe(true)

      // Consecutive native form resets must not desync FormData or native checked/defaultChecked
      formEl!.reset()
      formEl!.reset()
      flush()

      const fd = new FormData(formEl!)
      expect(screen.getByTestId('cb-unchecked-val').getAttribute('aria-checked')).toBe('true')
      expect(fd.get('terms')).toBe('yes')
      expect(screen.getByTestId('cb-indet').getAttribute('aria-checked')).toBe('mixed')
      expect(fd.get('tri')).toBeNull()
      expect(screen.getByTestId('cb-locked').getAttribute('aria-checked')).toBe('true')
      expect(fd.get('locked')).toBe('on')
      expect(screen.getByTestId('cb-req').getAttribute('aria-checked')).toBe('true')
      expect(fd.get('req')).toBe('ok')
      expect(formEl!.checkValidity()).toBe(true)

      // Programmatic controlled update to false stays synced across reset
      setControlledChecked(false)
      flush()
      formEl!.reset()
      flush()
      expect(new FormData(formEl!).get('locked')).toBeNull()
    })
  })

  describe('p1/p2 review fixes: form validation, array select, popup autocomplete, autofill, reset, and IME', () => {
    it('p1 #2: required Combobox validates hidden selection input instead of visible search input', () => {
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root name="fruit" required items={['Apple', 'Banana']}>
            <Combobox.Input data-testid="req-cb-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>
      ))
      flush()

      const visibleInput = screen.getByTestId('req-cb-input') as HTMLInputElement
      const hiddenInput = formEl!.querySelector('input[name="fruit"]') as HTMLInputElement

      expect(visibleInput.hasAttribute('required')).toBe(false)
      expect(visibleInput.getAttribute('aria-required')).toBe('true')
      expect(visibleInput.hasAttribute('data-required')).toBe(true)
      expect(hiddenInput.required).toBe(true)

      // Non-empty search query with empty selection MUST remain invalid
      fireEvent.input(visibleInput, { target: { value: 'App' } })
      flush()
      expect(hiddenInput.value).toBe('')
      expect(hiddenInput.validity.valueMissing).toBe(true)
      expect(formEl!.checkValidity()).toBe(false)

      // Select 'Apple': selection is populated so form MUST be valid
      const option = screen.getByRole('option', { name: 'Apple' })
      fireEvent.click(option)
      flush()
      expect(hiddenInput.value).toBe('Apple')
      expect(formEl!.checkValidity()).toBe(true)

      // Populated selection with an empty visible search query (e.g., popup or decoupled input) MUST be valid
      let form2: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            form2 = el
          }}
        >
          <Combobox.Root
            name="preset_fruit"
            required
            defaultValue="Apple"
            defaultInputValue=""
            items={['Apple', 'Banana']}
          >
            <Combobox.Input data-testid="req-cb-empty-query" />
          </Combobox.Root>
        </form>
      ))
      flush()
      const emptyQueryInput = screen.getByTestId('req-cb-empty-query') as HTMLInputElement
      const presetHidden = form2!.querySelector('input[name="preset_fruit"]') as HTMLInputElement
      expect(emptyQueryInput.value).toBe('')
      expect(emptyQueryInput.hasAttribute('required')).toBe(false)
      expect(presetHidden.value).toBe('Apple')
      expect(form2!.checkValidity()).toBe(true)
    })

    it('p1 #2: required multiple Combobox and Form integration avoid double validation', () => {
      let nativeForm: HTMLFormElement | undefined
      render(() => (
        <Form
          ref={(el: HTMLFormElement) => {
            nativeForm = el
          }}
        >
          <Combobox.Root
            name="tags"
            multiple
            required
            defaultValue={['One']}
            items={['One', 'Two']}
          >
            <Combobox.Input data-testid="req-multi-input" />
          </Combobox.Root>
        </Form>
      ))
      flush()

      const visibleInput = screen.getByTestId('req-multi-input') as HTMLInputElement
      expect(visibleInput.hasAttribute('required')).toBe(false)
      expect(visibleInput.getAttribute('aria-required')).toBe('true')
      expect(nativeForm!.checkValidity()).toBe(true)
    })

    it('p2 #3: Select single array value serializes, updates, resets, and cancels reset properly', () => {
      type Pair = [number, number]
      const a: Pair = [1, 2]
      const b: Pair = [3, 4]
      let cancelReset = false
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Select.Root
            name="pair"
            defaultValue={a}
            items={[
              { value: a, label: '1-2' },
              { value: b, label: '3-4' },
            ]}
            itemToStringValue={(item: Pair) => item.join(',')}
            itemToStringLabel={(item: Pair) => `${item[0]}-${item[1]}`}
            isItemEqualToValue={(item: Pair, val: Pair) => item[0] === val[0] && item[1] === val[1]}
            onValueChange={(_val, details) => {
              if (details.reason === 'none' && cancelReset) {
                details.cancel()
              }
            }}
          >
            <Select.Trigger data-testid="pair-trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value={a}>1-2</Select.Item>
                  <Select.Item value={b}>3-4</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </form>
      ))
      flush()

      expect(new FormData(formEl!).get('pair')).toBe('1,2')

      // Select [3, 4]
      fireEvent.click(screen.getByTestId('pair-trigger'))
      flush()
      const opt34 = screen.getByRole('option', { name: '3-4' })
      fireEvent.pointerDown(opt34)
      fireEvent.pointerUp(opt34)
      fireEvent.click(opt34)
      flush()
      expect(new FormData(formEl!).get('pair')).toBe('3,4')

      // Cancel reset -> stays 3,4
      cancelReset = true
      formEl!.reset()
      flush()
      expect(new FormData(formEl!).get('pair')).toBe('3,4')

      // Allow reset -> returns to 1,2
      cancelReset = false
      formEl!.reset()
      flush()
      expect(new FormData(formEl!).get('pair')).toBe('1,2')
    })

    it('p2 #4 & #7: Autocomplete popup input delegates form ownership to hidden input without duplicate names', () => {
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Autocomplete.Root name="city" required defaultValue="" items={['Tokyo', 'Paris']}>
            <Autocomplete.Trigger data-testid="ac-popup-trigger">Open</Autocomplete.Trigger>
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.Input data-testid="ac-popup-input" />
                  <Autocomplete.List>
                    {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        </form>
      ))
      flush()

      // While closed: hidden input owns name, required, autoComplete
      const hiddenInput = formEl!.querySelector('input[name="city"]') as HTMLInputElement
      expect(hiddenInput).toBeTruthy()
      expect(hiddenInput.required).toBe(true)
      expect(formEl!.checkValidity()).toBe(false)

      // Autofill hidden input while closed updates value
      hiddenInput.value = 'Tokyo'
      fireEvent.input(hiddenInput)
      flush()
      expect(new FormData(formEl!).getAll('city')).toEqual(['Tokyo'])
      expect(formEl!.checkValidity()).toBe(true)

      // Open popup: visible popup input must NOT also have name or required
      fireEvent.click(screen.getByTestId('ac-popup-trigger'))
      flush()
      const popupInput = screen.getByTestId('ac-popup-input') as HTMLInputElement
      expect(popupInput.hasAttribute('name')).toBe(false)
      expect(popupInput.hasAttribute('required')).toBe(false)
      expect(popupInput.value).toBe('Tokyo')
      expect(new FormData(formEl!).getAll('city')).toEqual(['Tokyo'])
    })

    it('p2 #7: Combobox autoComplete attaches to hidden submission input, while inline Autocomplete attaches to visible input', () => {
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root
            name="country"
            autoComplete="country"
            items={[
              { value: 'US', label: 'US' },
              { value: 'JP', label: 'JP' },
            ]}
          >
            <Combobox.Input data-testid="cb-ac-visible" />
          </Combobox.Root>
          <Autocomplete.Root name="street" items={['Main St']}>
            <Autocomplete.Input autocomplete="street-address" data-testid="ac-inline-visible" />
          </Autocomplete.Root>
        </form>
      ))
      flush()

      const cbVisible = screen.getByTestId('cb-ac-visible') as HTMLInputElement
      const cbHidden = formEl!.querySelector('input[name="country"]') as HTMLInputElement
      expect(cbVisible.getAttribute('autocomplete')).toBe('off')
      expect(cbHidden.getAttribute('autocomplete')).toBe('country')

      const acVisible = screen.getByTestId('ac-inline-visible') as HTMLInputElement
      expect(acVisible.getAttribute('name')).toBe('street')
      expect(acVisible.getAttribute('autocomplete')).toBe('street-address')
      expect(formEl!.querySelectorAll('input[name="street"]')).toHaveLength(1)
    })

    it('p2 #5: Select & Combobox deduplicate autofill input+change pairs and preserve FormData on controlled decline without cancel()', () => {
      const onSelectChange = vi.fn<(...args: Array<any>) => any>()
      const onComboChange = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Select.Root
            name="sel_af"
            value="US"
            items={[
              { value: 'US', label: 'US' },
              { value: 'JP', label: 'JP' },
            ]}
            onValueChange={onSelectChange}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="US">US</Select.Item>
                  <Select.Item value="JP">JP</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>

          <Combobox.Root
            name="cb_af"
            value="Alpha"
            items={['Alpha', 'Beta']}
            onValueChange={onComboChange}
          >
            <Combobox.Input data-testid="cb-af-input" />
          </Combobox.Root>
        </form>
      ))
      flush()

      const selHidden = formEl!.querySelector('input[name="sel_af"]') as HTMLInputElement
      const cbHidden = formEl!.querySelector('input[name="cb_af"]') as HTMLInputElement

      // Simulate browser autofill dispatching input followed immediately by change
      selHidden.value = 'JP'
      fireEvent.input(selHidden)
      fireEvent.change(selHidden)
      flush()

      expect(onSelectChange).toHaveBeenCalledTimes(1)
      expect(selHidden.value).toBe('US')
      expect(new FormData(formEl!).get('sel_af')).toBe('US')

      cbHidden.value = 'Beta'
      fireEvent.input(cbHidden)
      fireEvent.change(cbHidden)
      flush()

      expect(onComboChange).toHaveBeenCalledTimes(1)
      expect(cbHidden.value).toBe('Alpha')
      expect(new FormData(formEl!).get('cb_af')).toBe('Alpha')
      expect((screen.getByTestId('cb-af-input') as HTMLInputElement).value).toBe('Alpha')
    })

    it('p2 #5: Combobox autofill with popup search input updates selection without overwriting popup query', () => {
      let formEl: HTMLFormElement | undefined
      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root name="popup_af" defaultOpen items={['Alpha', 'Beta']}>
            <Combobox.Trigger>Select</Combobox.Trigger>
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.Input data-testid="cb-popup-af-input" />
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>
      ))
      flush()

      const visible = screen.getByTestId('cb-popup-af-input') as HTMLInputElement
      const hidden = formEl!.querySelector('input[name="popup_af"]') as HTMLInputElement

      hidden.value = 'Beta'
      fireEvent.input(hidden)
      flush()

      expect(new FormData(formEl!).get('popup_af')).toBe('Beta')
      expect(visible.value).toBe('')
    })

    it('p2 #6: Combobox derived single-select keeps displayed text synced when value reset is canceled', () => {
      let cancelReset = false
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root
            name="derived_cb"
            defaultValue="Alpha"
            items={['Alpha', 'Beta']}
            onValueChange={(_val, details) => {
              if (details.reason === 'none' && cancelReset) {
                details.cancel()
              }
            }}
          >
            <Combobox.Input data-testid="derived-cb-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>
      ))
      flush()

      const visible = screen.getByTestId('derived-cb-input') as HTMLInputElement
      expect(visible.value).toBe('Alpha')

      // Select Beta
      fireEvent.keyDown(visible, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Beta' }))
      flush()
      expect(visible.value).toBe('Beta')
      expect(new FormData(formEl!).get('derived_cb')).toBe('Beta')

      // Cancel reset -> both value and derived display text stay Beta
      cancelReset = true
      formEl!.reset()
      flush()
      expect(visible.value).toBe('Beta')
      expect(new FormData(formEl!).get('derived_cb')).toBe('Beta')

      // Allow reset -> both value and derived display text return to Alpha
      cancelReset = false
      formEl!.reset()
      flush()
      expect(visible.value).toBe('Alpha')
      expect(new FormData(formEl!).get('derived_cb')).toBe('Alpha')
    })

    it('p2 #8: ComboboxInput Home/End does not throw on type="email" or type="number" inputs', () => {
      render(() => (
        <>
          <Combobox.Root items={['a@b.com', 'c@d.com']}>
            <Combobox.Input type="email" defaultValue="a@b.com" data-testid="cb-email" />
          </Combobox.Root>
          <Combobox.Root items={['10', '20']}>
            <Combobox.Input type="number" defaultValue="10" data-testid="cb-number" />
          </Combobox.Root>
        </>
      ))
      flush()

      const emailInput = screen.getByTestId('cb-email') as HTMLInputElement
      const numberInput = screen.getByTestId('cb-number') as HTMLInputElement

      expect(() => {
        fireEvent.keyDown(emailInput, { key: 'Home' })
        fireEvent.keyDown(emailInput, { key: 'End' })
        fireEvent.keyDown(numberInput, { key: 'Home' })
        fireEvent.keyDown(numberInput, { key: 'End' })
      }).not.toThrow()
    })

    it('shared: IME Escape on ComboboxInput inside Dialog stops propagation and does not dismiss Dialog', () => {
      const onDialogOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Dialog.Root defaultOpen onOpenChange={onDialogOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="ime-dialog">
              <Combobox.Root items={['Alpha', 'Beta']}>
                <Combobox.Input data-testid="ime-cb-input" />
              </Combobox.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()

      const input = screen.getByTestId('ime-cb-input') as HTMLInputElement
      fireEvent.compositionStart(input)
      fireEvent.compositionEnd(input)
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()

      expect(onDialogOpenChange).not.toHaveBeenCalled()
    })

    it('shared: dynamic form prop re-binds form reset listener for Select and Combobox without remounting', () => {
      const [formId, setFormId] = createSignal('dyn-form-a')
      let formA: HTMLFormElement | undefined
      let formB: HTMLFormElement | undefined

      render(() => (
        <>
          <form
            id="dyn-form-a"
            ref={(el) => {
              formA = el
            }}
          />
          <form
            id="dyn-form-b"
            ref={(el) => {
              formB = el
            }}
          />
          <Select.Root name="dyn_sel" form={formId()} defaultValue="A">
            <Select.Trigger data-testid="dyn-sel-trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="A">A</Select.Item>
                  <Select.Item value="B">B</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <Combobox.Root
            name="dyn_cb"
            form={formId()}
            defaultValue="Alpha"
            items={['Alpha', 'Beta']}
          >
            <Combobox.Input data-testid="dyn-cb-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </>
      ))
      flush()

      // Change both values away from defaults
      fireEvent.click(screen.getByTestId('dyn-sel-trigger'))
      flush()
      const optB = screen.getByRole('option', { name: 'B' })
      fireEvent.pointerDown(optB)
      fireEvent.pointerUp(optB)
      fireEvent.click(optB)
      flush()

      const cbInput = screen.getByTestId('dyn-cb-input') as HTMLInputElement
      fireEvent.keyDown(cbInput, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Beta' }))
      flush()

      expect(new FormData(formA!).get('dyn_sel')).toBe('B')
      expect(new FormData(formA!).get('dyn_cb')).toBe('Beta')

      // Dynamically switch form prop from formA to formB
      setFormId('dyn-form-b')
      flush()

      // Resetting formA must NOT reset controls now owned by formB
      formA!.reset()
      flush()
      expect(new FormData(formB!).get('dyn_sel')).toBe('B')
      expect(new FormData(formB!).get('dyn_cb')).toBe('Beta')

      // Resetting formB MUST reset controls back to defaults
      formB!.reset()
      flush()
      expect(new FormData(formB!).get('dyn_sel')).toBe('A')
      expect(new FormData(formB!).get('dyn_cb')).toBe('Alpha')
    })

    it('follow-up P1: popup Autocomplete registers hidden input for Form + Field.Root validation when closed and open', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined

      render(() => (
        <Form
          ref={(el: HTMLFormElement) => {
            formEl = el
          }}
          onFormSubmit={onFormSubmit}
        >
          <Field.Root name="city">
            <Autocomplete.Root required defaultValue="" items={['Tokyo', 'Paris']}>
              <Autocomplete.Trigger data-testid="fup-ac-trigger">Open</Autocomplete.Trigger>
              <Autocomplete.Portal>
                <Autocomplete.Positioner>
                  <Autocomplete.Popup>
                    <Autocomplete.Input data-testid="fup-ac-input" />
                    <Autocomplete.List>
                      {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                    </Autocomplete.List>
                  </Autocomplete.Popup>
                </Autocomplete.Positioner>
              </Autocomplete.Portal>
            </Autocomplete.Root>
          </Field.Root>
          <button type="submit" data-testid="fup-ac-submit">
            Submit
          </button>
        </Form>
      ))
      flush()

      const trigger = screen.getByTestId('fup-ac-trigger')
      const hiddenInput = formEl!.querySelector('input[name="city"]') as HTMLInputElement
      expect(hiddenInput).toBeTruthy()
      expect(hiddenInput.required).toBe(true)

      // Closed + empty: Form validation blocks submission and focuses the trigger
      fireEvent.submit(formEl!)
      flush()
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(trigger)
      expect(formEl!.checkValidity()).toBe(false)

      // Open + empty: Form validation still blocks submission via hidden input
      fireEvent.click(trigger)
      flush()
      fireEvent.submit(formEl!)
      flush()
      expect(onFormSubmit).not.toHaveBeenCalled()

      // Fill via popup input: Form submission succeeds with expected value
      const popupInput = screen.getByTestId('fup-ac-input') as HTMLInputElement
      fireEvent.input(popupInput, { target: { value: 'Tokyo' } })
      flush()
      expect(formEl!.checkValidity()).toBe(true)
      fireEvent.submit(formEl!)
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit).toHaveBeenCalledWith({ city: 'Tokyo' }, expect.anything())

      // Close popup: filled value persists and still submits validly
      fireEvent.keyDown(popupInput, { key: 'Escape' })
      flush()
      expect(formEl!.checkValidity()).toBe(true)
      fireEvent.submit(formEl!)
      flush()
      expect(onFormSubmit).toHaveBeenCalledTimes(2)
      expect(onFormSubmit).toHaveBeenLastCalledWith({ city: 'Tokyo' }, expect.anything())
    })

    it('follow-up P2: controlled single-select Combobox keeps derived display label after external update and form.reset()', async () => {
      const [val, setVal] = createSignal<string | null>('Alpha')
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Combobox.Root name="ctrl_cb" value={val()} items={['Alpha', 'Beta']}>
            <Combobox.Input data-testid="ctrl-cb-input" />
          </Combobox.Root>
        </form>
      ))
      flush()

      const visible = screen.getByTestId('ctrl-cb-input') as HTMLInputElement
      expect(visible.value).toBe('Alpha')
      expect(new FormData(formEl!).get('ctrl_cb')).toBe('Alpha')

      // External controlled update to 'Beta'
      setVal('Beta')
      flush()
      expect(visible.value).toBe('Beta')
      expect(new FormData(formEl!).get('ctrl_cb')).toBe('Beta')

      // form.reset() must preserve both 'Beta' FormData and derived visible text 'Beta'
      formEl!.reset()
      flush()
      expect(visible.value).toBe('Beta')
      expect(new FormData(formEl!).get('ctrl_cb')).toBe('Beta')

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      flush()
      expect(visible.value).toBe('Beta')
      expect(new FormData(formEl!).get('ctrl_cb')).toBe('Beta')
    })

    it('follow-up P2: autofill deduplicates input -> microtask -> change pairs and unchanged values for Select and Combobox', async () => {
      const onSelectAccept = vi.fn<(...args: Array<any>) => any>()
      const onComboAccept = vi.fn<(...args: Array<any>) => any>()
      const onSelectCancel = vi.fn<(...args: Array<any>) => any>((_v, details) => details.cancel())
      const onComboCancel = vi.fn<(...args: Array<any>) => any>((_v, details) => details.cancel())
      const onSelectDecline = vi.fn<(...args: Array<any>) => any>()
      const onComboDecline = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Select.Root
            name="sel_accept"
            defaultValue="US"
            items={[
              { value: 'US', label: 'US' },
              { value: 'JP', label: 'JP' },
            ]}
            onValueChange={onSelectAccept}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
          <Combobox.Root
            name="cb_accept"
            defaultValue="Alpha"
            items={['Alpha', 'Beta']}
            onValueChange={onComboAccept}
          >
            <Combobox.Input data-testid="cb-accept-input" />
          </Combobox.Root>

          <Select.Root
            name="sel_cancel"
            defaultValue="US"
            items={[
              { value: 'US', label: 'US' },
              { value: 'JP', label: 'JP' },
            ]}
            onValueChange={onSelectCancel}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
          <Combobox.Root
            name="cb_cancel"
            defaultValue="Alpha"
            items={['Alpha', 'Beta']}
            onValueChange={onComboCancel}
          >
            <Combobox.Input data-testid="cb-cancel-input" />
          </Combobox.Root>

          <Select.Root
            name="sel_decline"
            value="US"
            items={[
              { value: 'US', label: 'US' },
              { value: 'JP', label: 'JP' },
            ]}
            onValueChange={onSelectDecline}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
          <Combobox.Root
            name="cb_decline"
            value="Alpha"
            items={['Alpha', 'Beta']}
            onValueChange={onComboDecline}
          >
            <Combobox.Input data-testid="cb-decline-input" />
          </Combobox.Root>
        </form>
      ))
      flush()

      const selAccept = formEl!.querySelector('input[name="sel_accept"]') as HTMLInputElement
      const cbAccept = formEl!.querySelector('input[name="cb_accept"]') as HTMLInputElement
      const selCancel = formEl!.querySelector('input[name="sel_cancel"]') as HTMLInputElement
      const cbCancel = formEl!.querySelector('input[name="cb_cancel"]') as HTMLInputElement
      const selDecline = formEl!.querySelector('input[name="sel_decline"]') as HTMLInputElement
      const cbDecline = formEl!.querySelector('input[name="cb_decline"]') as HTMLInputElement

      // Unchanged value autofill must not fire callbacks
      selAccept.value = 'US'
      fireEvent.input(selAccept)
      cbAccept.value = 'Alpha'
      fireEvent.input(cbAccept)
      flush()
      expect(onSelectAccept).not.toHaveBeenCalled()
      expect(onComboAccept).not.toHaveBeenCalled()

      // Accepted: input -> microtask -> change fires callback only once
      selAccept.value = 'JP'
      fireEvent.input(selAccept)
      cbAccept.value = 'Beta'
      fireEvent.input(cbAccept)
      await Promise.resolve()
      selAccept.value = 'JP'
      fireEvent.change(selAccept)
      cbAccept.value = 'Beta'
      fireEvent.change(cbAccept)
      flush()
      expect(onSelectAccept).toHaveBeenCalledTimes(1)
      expect(onComboAccept).toHaveBeenCalledTimes(1)
      expect(new FormData(formEl!).get('sel_accept')).toBe('JP')
      expect(new FormData(formEl!).get('cb_accept')).toBe('Beta')
      expect((screen.getByTestId('cb-accept-input') as HTMLInputElement).value).toBe('Beta')

      // Canceled: input -> microtask -> change fires callback only once and preserves FormData immediately
      selCancel.value = 'JP'
      fireEvent.input(selCancel)
      cbCancel.value = 'Beta'
      fireEvent.input(cbCancel)
      expect(new FormData(formEl!).get('sel_cancel')).toBe('US')
      expect(new FormData(formEl!).get('cb_cancel')).toBe('Alpha')
      await Promise.resolve()
      selCancel.value = 'JP'
      fireEvent.change(selCancel)
      cbCancel.value = 'Beta'
      fireEvent.change(cbCancel)
      flush()
      expect(onSelectCancel).toHaveBeenCalledTimes(1)
      expect(onComboCancel).toHaveBeenCalledTimes(1)
      expect(new FormData(formEl!).get('sel_cancel')).toBe('US')
      expect(new FormData(formEl!).get('cb_cancel')).toBe('Alpha')

      // Controlled decline (no cancel()): input -> microtask -> change fires callback only once
      selDecline.value = 'JP'
      fireEvent.input(selDecline)
      cbDecline.value = 'Beta'
      fireEvent.input(cbDecline)
      expect(new FormData(formEl!).get('sel_decline')).toBe('US')
      expect(new FormData(formEl!).get('cb_decline')).toBe('Alpha')
      await Promise.resolve()
      selDecline.value = 'JP'
      fireEvent.change(selDecline)
      cbDecline.value = 'Beta'
      fireEvent.change(cbDecline)
      flush()
      expect(onSelectDecline).toHaveBeenCalledTimes(1)
      expect(onComboDecline).toHaveBeenCalledTimes(1)
      expect(new FormData(formEl!).get('sel_decline')).toBe('US')
      expect(new FormData(formEl!).get('cb_decline')).toBe('Alpha')
      expect((screen.getByTestId('cb-decline-input') as HTMLInputElement).value).toBe('Alpha')

      // Subsequent independent autofill after macrotask still fires normally
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      selDecline.value = 'JP'
      fireEvent.change(selDecline)
      cbDecline.value = 'Beta'
      fireEvent.change(cbDecline)
      flush()
      expect(onSelectDecline).toHaveBeenCalledTimes(2)
      expect(onComboDecline).toHaveBeenCalledTimes(2)
      expect(new FormData(formEl!).get('sel_decline')).toBe('US')
      expect(new FormData(formEl!).get('cb_decline')).toBe('Alpha')
    })

    it('follow-up P2: single-select Combobox with tuple values preserves reference identity, FormData, label, and dirty state across reset (default Object.is)', async () => {
      const tupleA: [string, number] = ['alpha', 1]
      const tupleAClone: [string, number] = ['alpha', 1]
      const tupleB: [string, number] = ['beta', 2]
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Field.Root name="pair" data-testid="tuple-field">
            <Combobox.Root<[string, number]>
              defaultValue={tupleA}
              items={[tupleA, tupleAClone, tupleB]}
              itemToStringLabel={(v) => `${v[0]}#${v[1]}`}
              itemToStringValue={(v) => `${v[0]}:${v[1]}`}
              onValueChange={onValueChange}
            >
              <Combobox.Input data-testid="tuple-cb-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      {(item: [string, number]) => (
                        <Combobox.Item
                          value={item}
                          data-testid={
                            item === tupleA
                              ? 'tuple-opt-a'
                              : item === tupleAClone
                                ? 'tuple-opt-a-clone'
                                : 'tuple-opt-b'
                          }
                        >
                          {`${item[0]}#${item[1]}`}
                        </Combobox.Item>
                      )}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </Field.Root>
        </form>
      ))
      flush()

      const field = screen.getByTestId('tuple-field')
      const input = screen.getByTestId('tuple-cb-input') as HTMLInputElement
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('alpha#1')
      expect(new FormData(formEl!).get('pair')).toBe('alpha:1')

      // Select distinct array reference with identical elements -> dirty under default Object.is
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByTestId('tuple-opt-a-clone'))
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(tupleAClone)
      expect(field.hasAttribute('data-dirty')).toBe(true)

      // form.reset() must restore the exact original tupleA reference and clear dirty state
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toBe(tupleA)
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('alpha#1')
      expect(new FormData(formEl!).get('pair')).toBe('alpha:1')

      // Select tupleB, then reset back to tupleA
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByTestId('tuple-opt-b'))
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(3)
      expect(onValueChange.mock.calls[2]?.[0]).toBe(tupleB)
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(input.value).toBe('beta#2')
      expect(new FormData(formEl!).get('pair')).toBe('beta:2')

      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(4)
      expect(onValueChange.mock.calls[3]?.[0]).toBe(tupleA)
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('alpha#1')
      expect(new FormData(formEl!).get('pair')).toBe('alpha:1')

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('alpha#1')
      expect(new FormData(formEl!).get('pair')).toBe('alpha:1')
    })

    it('follow-up P2: single-select Combobox with array values passes whole values to custom isItemEqualToValue and honors reset cancellation', async () => {
      const arrA = ['alpha', 'one']
      const arrAClone = ['alpha', 'one']
      const arrB = ['beta', 'two']
      let cancelNextReset = false
      const eqCalls: Array<[unknown, unknown]> = []
      const customEq = (a: Array<string>, b: Array<string>) => {
        eqCalls.push([a, b])
        return Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1]
      }
      const onValueChange = vi.fn<(...args: Array<any>) => any>((_val, details) => {
        if (cancelNextReset && details.reason === 'none') {
          details.cancel()
        }
      })
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Field.Root name="arr_val" data-testid="arr-field">
            <Combobox.Root<Array<string>>
              defaultValue={arrA}
              items={[arrA, arrAClone, arrB]}
              isItemEqualToValue={customEq}
              onValueChange={onValueChange}
            >
              <Combobox.Input data-testid="arr-cb-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      {(item: Array<string>) => (
                        <Combobox.Item
                          value={item}
                          data-testid={
                            item === arrA
                              ? 'arr-opt-a'
                              : item === arrAClone
                                ? 'arr-opt-a-clone'
                                : 'arr-opt-b'
                          }
                        >
                          {JSON.stringify(item)}
                        </Combobox.Item>
                      )}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </Field.Root>
        </form>
      ))
      flush()

      const field = screen.getByTestId('arr-field')
      const input = screen.getByTestId('arr-cb-input') as HTMLInputElement
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('["alpha","one"]')
      expect(new FormData(formEl!).get('arr_val')).toBe('["alpha","one"]')

      // Select arrB -> dirty, updated display text and FormData
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByTestId('arr-opt-b'))
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(input.value).toBe('["beta","two"]')
      expect(new FormData(formEl!).get('arr_val')).toBe('["beta","two"]')

      // Cancel reset -> stays arrB, stays dirty, keeps display text and FormData
      cancelNextReset = true
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toBe(arrA)
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(input.value).toBe('["beta","two"]')
      expect(new FormData(formEl!).get('arr_val')).toBe('["beta","two"]')

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(input.value).toBe('["beta","two"]')
      expect(new FormData(formEl!).get('arr_val')).toBe('["beta","two"]')

      // Allow reset -> restores exact arrA reference, clears dirty, restores display text and FormData
      cancelNextReset = false
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(3)
      expect(onValueChange.mock.calls[2]?.[0]).toBe(arrA)
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(input.value).toBe('["alpha","one"]')
      expect(new FormData(formEl!).get('arr_val')).toBe('["alpha","one"]')

      // Select arrAClone (equal by customEq) -> not dirty and reset is a no-op
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByTestId('arr-opt-a-clone'))
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(4)
      expect(field.hasAttribute('data-dirty')).toBe(false)
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(4)

      // Every equality call must have received whole array values, never individual string elements
      expect(eqCalls.length).toBeGreaterThan(0)
      for (const [lhs, rhs] of eqCalls) {
        expect(Array.isArray(lhs)).toBe(true)
        expect(Array.isArray(rhs)).toBe(true)
      }
    })

    it('follow-up P2: multiple-select Combobox preserves element-wise equality, dirty state, FormData, and reset cancellation', () => {
      interface Tag {
        id: number
        label: string
      }
      const tag1: Tag = { id: 1, label: 'One' }
      const tag2: Tag = { id: 2, label: 'Two' }
      const defaultTags: Array<Tag> = [tag1]
      let cancelNextReset = false
      const onValueChange = vi.fn<(...args: Array<any>) => any>((_val, details) => {
        if (cancelNextReset && details.reason === 'none') {
          details.cancel()
        }
      })
      let formEl: HTMLFormElement | undefined

      render(() => (
        <form
          ref={(el) => {
            formEl = el
          }}
        >
          <Field.Root name="tags" data-testid="multi-field">
            <Combobox.Root
              multiple
              defaultValue={defaultTags}
              items={[tag1, tag2]}
              isItemEqualToValue={(a, b) => a.id === b.id}
              itemToStringLabel={(v) => v.label}
              itemToStringValue={(v) => String(v.id)}
              onValueChange={onValueChange}
            >
              <Combobox.Input data-testid="multi-cb-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      {(item: Tag) => (
                        <Combobox.Item value={item} data-testid={`multi-opt-${item.id}`}>
                          {item.label}
                        </Combobox.Item>
                      )}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </Field.Root>
        </form>
      ))
      flush()

      const field = screen.getByTestId('multi-field')
      const input = screen.getByTestId('multi-cb-input') as HTMLInputElement
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(new FormData(formEl!).getAll('tags')).toEqual(['1'])

      // Add tag2 -> dirty, FormData has both entries
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.click(screen.getByTestId('multi-opt-2'))
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(new FormData(formEl!).getAll('tags')).toEqual(['1', '2'])

      // Cancel reset -> retains ['1', '2'] and dirty state
      cancelNextReset = true
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(new FormData(formEl!).getAll('tags')).toEqual(['1', '2'])

      // Allow reset -> restores [tag1] as a shallow-copied array and clears dirty state
      cancelNextReset = false
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(3)
      const resetVal = onValueChange.mock.calls[2]?.[0] as Array<Tag>
      expect(resetVal).toEqual([tag1])
      expect(resetVal).not.toBe(defaultTags)
      expect(field.hasAttribute('data-dirty')).toBe(false)
      expect(new FormData(formEl!).getAll('tags')).toEqual(['1'])

      // Subsequent reset with element-wise equal selection is a no-op
      formEl!.reset()
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(3)
    })
  })
})
