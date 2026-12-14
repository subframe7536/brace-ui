import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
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

  describe('f13: Dialog defaultOpen focus restore & Close trigger details', () => {
    it('restores focus to sole trigger when defaultOpen Dialog closes and passes trigger on close-press', () => {
      const onDialogOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onPopoverOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <Dialog.Root defaultOpen onOpenChange={onDialogOpenChange}>
            <Dialog.Trigger data-testid="dlg-trigger">Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup>
                <Dialog.Close data-testid="dlg-close">Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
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
        </div>
      ))
      flush()

      const dlgTrigger = screen.getByTestId('dlg-trigger')
      fireEvent.click(screen.getByTestId('dlg-close'))
      flush()
      expect(onDialogOpenChange.mock.calls[0]?.[1]?.trigger).toBe(dlgTrigger)
      expect(document.activeElement).toBe(dlgTrigger)

      const popTrigger = screen.getByTestId('pop-trigger')
      fireEvent.click(screen.getByTestId('pop-close'))
      flush()
      expect(onPopoverOpenChange.mock.calls[0]?.[1]?.trigger).toBe(popTrigger)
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
      expect(fd.getAll('sl')).toEqual(['0', '50'])
      expect(fd.get('otp')).toBe('13')
      expect(fd.get('txt')).toBe('old')
    })
  })
})
