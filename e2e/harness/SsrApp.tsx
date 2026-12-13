import type { JSX } from '@solidjs/web'

import { Combobox } from '../../src/combobox'
import { CSPProvider } from '../../src/csp-provider'
import { Dialog } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { Input } from '../../src/input'
import { NumberField } from '../../src/number-field'
import { OTPField } from '../../src/otp-field'
import { Popover } from '../../src/popover'
import { ScrollArea } from '../../src/scroll-area'
import { Select } from '../../src/select'
import { Slider } from '../../src/slider'
import { Switch } from '../../src/switch'
import { Textarea } from '../../src/textarea'

const SELECT_ITEMS = [
  { label: 'Alpha', value: 'a' },
  { label: 'Beta', value: 'b' },
]

export function SsrApp(): JSX.Element {
  return (
    <CSPProvider nonce="e2e-nonce">
      <DirectionProvider direction="rtl">
        <main data-testid="ssr-main">
          <form data-testid="ssr-form">
            <Input name="u-input" defaultValue="server-input" data-testid="ssr-u-input" />
            <Textarea
              name="u-textarea"
              defaultValue="server-textarea"
              data-testid="ssr-u-textarea"
            />
            <OTPField.Root length={3} defaultValue="456">
              <OTPField.Input aria-label="Digit 1" />
              <OTPField.Input aria-label="Digit 2" />
              <OTPField.Input aria-label="Digit 3" />
            </OTPField.Root>
            <NumberField.Root defaultValue={5} min={0} max={10} locale="en-US">
              <NumberField.Group>
                <NumberField.Decrement>-</NumberField.Decrement>
                <NumberField.Input aria-label="SSR Quantity" />
                <NumberField.Increment>+</NumberField.Increment>
              </NumberField.Group>
            </NumberField.Root>
            <Slider.Root name="ssr-slider" defaultValue={40} min={0} max={100} locale="en-US">
              <Slider.Control>
                <Slider.Track>
                  <Slider.Indicator />
                  <Slider.Thumb aria-label="SSR Slider" />
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
            <Switch.Root
              defaultChecked
              data-testid="ssr-switch"
              aria-label="SSR Switch"
              style={{ display: 'inline-block', width: '32px', height: '18px' }}
            >
              <Switch.Thumb />
            </Switch.Root>
          </form>

          <Select.Root items={SELECT_ITEMS} defaultValue="a">
            <Select.Label>SSR Choice</Select.Label>
            <Select.Trigger data-testid="ssr-select-trigger">
              <Select.Value placeholder="Choose" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="ssr-select-popup">
                  <Select.Item value="a">
                    <Select.ItemText>Alpha</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="b">
                    <Select.ItemText>Beta</Select.ItemText>
                  </Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>

          <Combobox.Root items={['Alpha', 'Beta']} defaultValue="Alpha">
            <Combobox.Label>SSR Combo</Combobox.Label>
            <Combobox.Input data-testid="ssr-combo-input" />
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

          <Popover.Root>
            <Popover.Trigger data-testid="ssr-popover-trigger">SSR Popover</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="ssr-popover-popup">
                  <Popover.Title>SSR Popover Title</Popover.Title>
                  <Popover.Close>Close</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          <Dialog.Root>
            <Dialog.Trigger data-testid="ssr-dialog-trigger">SSR Dialog</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid="ssr-dialog-popup">
                <Dialog.Title>SSR Dialog Title</Dialog.Title>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>

          <div dir="rtl">
            <ScrollArea.Root style={{ width: '160px', height: '80px' }}>
              <ScrollArea.Viewport style={{ width: '160px', height: '80px' }}>
                <ScrollArea.Content style={{ width: '320px', height: '160px' }}>
                  SSR Scroll Content
                </ScrollArea.Content>
              </ScrollArea.Viewport>
              <ScrollArea.Scrollbar orientation="vertical">
                <ScrollArea.Thumb />
              </ScrollArea.Scrollbar>
            </ScrollArea.Root>
          </div>
        </main>
      </DirectionProvider>
    </CSPProvider>
  )
}
