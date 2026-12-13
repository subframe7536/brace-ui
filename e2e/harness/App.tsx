import type { JSX } from '@solidjs/web'
import { For, Match, Switch as SolidSwitch, createSignal } from 'solid-js'

import { Autocomplete } from '../../src/autocomplete'
import { Combobox } from '../../src/combobox'
import { Dialog } from '../../src/dialog'
import { DirectionProvider } from '../../src/direction-provider'
import { Field } from '../../src/field'
import { NumberField } from '../../src/number-field'
import { Popover } from '../../src/popover'
import { PreviewCard } from '../../src/preview-card'
import { ScrollArea } from '../../src/scroll-area'
import { Select } from '../../src/select'
import { Slider } from '../../src/slider'
import { Switch } from '../../src/switch'

function ImeScenario(): JSX.Element {
  const [cbSubmits, setCbSubmits] = createSignal(0)
  const [cbValue, setCbValue] = createSignal<string | null>(null)
  const [acSubmits, setAcSubmits] = createSignal(0)
  const [acSelects, setAcSelects] = createSignal(0)
  const [multiValue, setMultiValue] = createSignal<Array<string>>(['Alpha'])

  return (
    <main data-testid="scenario-ime" style={{ padding: '24px' }}>
      <form
        data-testid="cb-form"
        onSubmit={(e) => {
          e.preventDefault()
          setCbSubmits((n) => n + 1)
        }}
      >
        <div data-testid="cb-submits">{cbSubmits()}</div>
        <div data-testid="cb-selected">{cbValue() ?? 'none'}</div>
        <Combobox.Root
          items={['Alpha', 'Beta', '东京', '大阪']}
          value={cbValue()}
          onValueChange={(next) => setCbValue(next)}
        >
          <Combobox.Label>City</Combobox.Label>
          <Combobox.Input data-testid="cb-input" />
          <Combobox.Trigger data-testid="cb-trigger">Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="cb-popup">
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item value={item} data-testid={`cb-item-${item}`}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </form>

      <Combobox.Root
        items={['Alpha', 'Beta', 'Gamma']}
        multiple
        value={multiValue()}
        onValueChange={(next) => setMultiValue(next)}
      >
        <Combobox.Chips data-testid="cb-chips">
          <For each={multiValue()}>
            {(val) => (
              <Combobox.Chip data-testid={`cb-chip-${val}`}>
                {val}
                <Combobox.ChipRemove aria-label={`Remove ${val}`}>×</Combobox.ChipRemove>
              </Combobox.Chip>
            )}
          </For>
          <Combobox.Input data-testid="cb-multi-input" aria-label="Multi" />
        </Combobox.Chips>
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

      <form
        data-testid="ac-form"
        onSubmit={(e) => {
          e.preventDefault()
          setAcSubmits((n) => n + 1)
        }}
      >
        <div data-testid="ac-submits">{acSubmits()}</div>
        <div data-testid="ac-selects">{acSelects()}</div>
        <Autocomplete.Root
          items={['Apple', 'Banana', '樱桃']}
          openOnInputClick
          onValueChange={(_val, details) => {
            if (details.reason === 'item-press') {
              setAcSelects((n) => n + 1)
            }
          }}
        >
          <Autocomplete.Input data-testid="ac-input" aria-label="Fruit" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup data-testid="ac-popup">
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item value={item} data-testid={`ac-item-${item}`}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </form>
    </main>
  )
}

function OverlaysScenario(): JSX.Element {
  let popFinalBtn: HTMLButtonElement | undefined
  let dlgFinalBtn: HTMLButtonElement | undefined
  let selFinalBtn: HTMLButtonElement | undefined

  const [selectValue, setSelectValue] = createSignal<string | null>(null)
  const selectItems = [
    { label: 'Alpha', value: 'a' },
    { label: 'Beta', value: 'b' },
    { label: 'Gamma', value: 'c' },
  ]

  return (
    <main data-testid="scenario-overlays" style={{ padding: '32px' }}>
      <div
        data-testid="outside-nonfocusable"
        style={{ width: '240px', height: '48px', border: '1px solid #ccc' }}
      >
        Outside Non-Focusable
      </div>
      <input data-testid="outside-input" aria-label="Outside Input" />
      <button type="button" ref={popFinalBtn} data-testid="pop-final-target">
        Pop Final Target
      </button>
      <button type="button" ref={dlgFinalBtn} data-testid="dlg-final-target">
        Dlg Final Target
      </button>
      <button type="button" ref={selFinalBtn} data-testid="sel-final-target">
        Sel Final Target
      </button>

      <section>
        <Popover.Root modal={false}>
          <Popover.Trigger data-testid="pop-trigger">Open Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup
                data-testid="pop-popup"
                style={{ padding: '12px', background: '#fff' }}
              >
                <Popover.Title>Popover Heading</Popover.Title>
                <Popover.Description>Popover details</Popover.Description>
                <button type="button" data-testid="pop-inside-btn">
                  Inside Popover
                </button>
                <Popover.Close data-testid="pop-close">Close Popover</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>

        <Popover.Root modal={false}>
          <Popover.Trigger data-testid="pop-final-trigger">Open Popover Final</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="pop-final-popup" finalFocus={() => popFinalBtn}>
                <button type="button">Inside Final Popover</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </section>

      <section>
        <Dialog.Root modal>
          <Dialog.Trigger data-testid="dlg-modal-trigger">Open Modal Dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="dlg-backdrop" />
            <Dialog.Popup
              data-testid="dlg-modal-popup"
              style={{
                position: 'fixed',
                top: '20px',
                left: '20px',
                'z-index': 10,
                padding: '16px',
                background: '#fff',
              }}
            >
              <Dialog.Title>Modal Dialog</Dialog.Title>
              <button type="button" data-testid="dlg-first">
                First
              </button>
              <button type="button" data-testid="dlg-last">
                Last
              </button>
              <Dialog.Root modal>
                <Dialog.Trigger data-testid="dlg-nested-trigger">Open Nested</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup
                    data-testid="dlg-nested-popup"
                    style={{
                      position: 'fixed',
                      top: '40px',
                      left: '40px',
                      'z-index': 20,
                      padding: '16px',
                      background: '#fff',
                    }}
                  >
                    <Dialog.Title>Nested Dialog</Dialog.Title>
                    <Dialog.Close data-testid="dlg-nested-close">Close Nested</Dialog.Close>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
              <Dialog.Close data-testid="dlg-modal-close">Close Modal</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root modal="trap-focus">
          <Dialog.Trigger data-testid="dlg-trap-trigger">Open Trap Dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dlg-trap-popup">
              <button type="button">Inside Trap</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root modal="trap-focus">
          <Dialog.Trigger data-testid="dlg-final-trigger">Open Dialog Final</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dlg-final-popup" finalFocus={() => dlgFinalBtn}>
              <button type="button">Inside Final Dialog</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </section>

      <section>
        <Select.Root
          items={selectItems}
          value={selectValue()}
          onValueChange={(next) => setSelectValue(next)}
        >
          <Select.Label>Letter</Select.Label>
          <Select.Trigger data-testid="sel-trigger">
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="sel-popup">
                <Select.Item value="a" data-testid="sel-item-a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b" data-testid="sel-item-b">
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
                <Select.Item value="c" disabled data-testid="sel-item-c">
                  <Select.ItemText>Gamma</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>

        <Select.Root items={selectItems}>
          <Select.Trigger data-testid="sel-final-trigger">
            <Select.Value placeholder="Choose Final" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="sel-final-popup" finalFocus={() => selFinalBtn}>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </section>

      <section>
        <button type="button" data-testid="pc-before-btn">
          Before PreviewCard
        </button>
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#preview" delay={0} closeDelay={50} data-testid="pc-trigger">
            Preview Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="pc-popup">Preview Card Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      </section>
    </main>
  )
}

function readFormSnapshot(form: HTMLFormElement): string {
  const fd = new FormData(form)
  return JSON.stringify({
    vol: fd.getAll('vol'),
    range: fd.getAll('range'),
    ctrl: fd.getAll('ctrl'),
  })
}

function ScrollSliderScenario(): JSX.Element {
  const [singleVal, setSingleVal] = createSignal(30)
  const [rangeVal, setRangeVal] = createSignal<Array<number>>([20, 80])
  const [postResetSnapshot, setPostResetSnapshot] = createSignal('')
  let formRef: HTMLFormElement | undefined

  return (
    <main data-testid="scenario-scroll-slider" style={{ padding: '24px' }}>
      <DirectionProvider direction="rtl">
        <div dir="rtl" style={{ display: 'inline-block' }}>
          <ScrollArea.Root
            data-testid="sa-root"
            style={{ position: 'relative', width: '200px', height: '120px' }}
          >
            <ScrollArea.Viewport
              data-testid="sa-viewport"
              style={{ width: '200px', height: '120px' }}
            >
              <ScrollArea.Content style={{ width: '600px', height: '400px' }}>
                RTL Scrollable Content
              </ScrollArea.Content>
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar
              orientation="horizontal"
              keepMounted
              data-testid="sa-scrollbar-x"
              style={{ width: '200px', height: '10px', position: 'relative' }}
            >
              <ScrollArea.Thumb
                data-testid="sa-thumb-x"
                style={{ width: '30px', height: '10px' }}
              />
            </ScrollArea.Scrollbar>
            <ScrollArea.Scrollbar
              orientation="vertical"
              keepMounted
              data-testid="sa-scrollbar-y"
              style={{ width: '10px', height: '120px', position: 'relative' }}
            >
              <ScrollArea.Thumb
                data-testid="sa-thumb-y"
                style={{ width: '10px', height: '30px' }}
              />
            </ScrollArea.Scrollbar>
            <ScrollArea.Corner />
          </ScrollArea.Root>
        </div>
      </DirectionProvider>

      <form
        ref={formRef}
        data-testid="slider-form"
        data-post-reset-formdata={postResetSnapshot()}
        onReset={(e) => {
          const form = e.currentTarget
          setTimeout(() => {
            setPostResetSnapshot(readFormSnapshot(form))
          }, 0)
        }}
      >
        <Slider.Root
          name="vol"
          defaultValue={30}
          min={0}
          max={100}
          locale="en-US"
          onValueChange={(v) => setSingleVal(v as number)}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb data-testid="slider-single-thumb" aria-label="Volume" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
        <div data-testid="slider-single-readout">{singleVal()}</div>

        <Slider.Root
          name="range"
          defaultValue={[20, 80]}
          min={0}
          max={100}
          locale="en-US"
          onValueChange={(v) => setRangeVal(v as Array<number>)}
        >
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb index={0} data-testid="slider-range-0" aria-label="Min Price" />
              <Slider.Thumb index={1} data-testid="slider-range-1" aria-label="Max Price" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
        <div data-testid="slider-range-readout">{rangeVal().join(',')}</div>

        <Slider.Root name="ctrl" value={65} min={0} max={100} locale="en-US">
          <Slider.Control>
            <Slider.Track>
              <Slider.Indicator />
              <Slider.Thumb data-testid="slider-ctrl-thumb" aria-label="Controlled" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>

        <button type="reset" data-testid="slider-reset-btn">
          Reset Sliders
        </button>
      </form>
    </main>
  )
}

function A11yScenario(): JSX.Element {
  const [switchSubmits, setSwitchSubmits] = createSignal(0)
  const [enterPrevented, setEnterPrevented] = createSignal<string>('unset')
  const [cbQuery, setCbQuery] = createSignal('')
  const cbItems = ['Alpha', 'Apricot', 'Beta']
  const filteredCount = () =>
    cbItems.filter((item) => item.toLowerCase().includes(cbQuery().toLowerCase())).length

  return (
    <main data-testid="scenario-a11y" style={{ padding: '24px' }}>
      <section data-testid="nf-section">
        <NumberField.Root defaultValue={10} min={0} max={10} locale="en-US">
          <NumberField.Group>
            <NumberField.Decrement data-testid="nf-dec">-</NumberField.Decrement>
            <NumberField.Input data-testid="nf-input" aria-label="Quantity" />
            <NumberField.Increment data-testid="nf-inc">+</NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>

        <NumberField.Root defaultValue={5} disabled locale="en-US">
          <NumberField.Group>
            <NumberField.Decrement data-testid="nf-disabled-dec">-</NumberField.Decrement>
            <NumberField.Input aria-label="Disabled Quantity" />
            <NumberField.Increment data-testid="nf-disabled-inc">+</NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>

        <NumberField.Root defaultValue={5} readOnly locale="en-US">
          <NumberField.Group>
            <NumberField.Decrement data-testid="nf-ro-dec">-</NumberField.Decrement>
            <NumberField.Input aria-label="Readonly Quantity" />
            <NumberField.Increment data-testid="nf-ro-inc">+</NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>
      </section>

      <form
        data-testid="switch-form"
        onSubmit={(e) => {
          e.preventDefault()
          setSwitchSubmits((n) => n + 1)
        }}
      >
        <div data-testid="switch-submits">{switchSubmits()}</div>
        <div data-testid="switch-enter-prevented">{enterPrevented()}</div>
        <Field.Root name="notifications">
          <Field.Label>Notifications</Field.Label>
          <Switch.Root
            data-testid="a11y-switch"
            style={{ display: 'inline-block', width: '32px', height: '18px' }}
            onKeyDown={(e) => {
              queueMicrotask(() => {
                if (e.key === 'Enter') {
                  setEnterPrevented(String(e.defaultPrevented))
                }
              })
            }}
          >
            <Switch.Thumb />
          </Switch.Root>
        </Field.Root>
      </form>

      <section data-testid="a11y-combobox-section">
        <Combobox.Root items={cbItems} onInputValueChange={(next) => setCbQuery(next)}>
          <Combobox.Label>Fruit Filter</Combobox.Label>
          <Combobox.Input data-testid="a11y-cb-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="a11y-cb-popup">
                <Combobox.Status data-testid="a11y-cb-status">
                  {`${filteredCount()} results available`}
                </Combobox.Status>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </section>

      <section data-testid="a11y-select-section">
        <Select.Root
          items={[
            { label: 'One', value: '1' },
            { label: 'Two', value: '2' },
            { label: 'Three', value: '3' },
          ]}
        >
          <Select.Label>Priority</Select.Label>
          <Select.Trigger data-testid="a11y-sel-trigger">
            <Select.Value placeholder="Select priority" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="a11y-sel-popup">
                <Select.Item value="1">
                  <Select.ItemText>One</Select.ItemText>
                </Select.Item>
                <Select.Item value="2" disabled>
                  <Select.ItemText>Two</Select.ItemText>
                </Select.Item>
                <Select.Item value="3">
                  <Select.ItemText>Three</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </section>

      <section data-testid="a11y-popover-section">
        <Popover.Root>
          <Popover.Trigger data-testid="a11y-pop-trigger">Details</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="a11y-pop-popup">
                <Popover.Title>Account Status</Popover.Title>
                <Popover.Description>Verified and active</Popover.Description>
                <Popover.Close>Dismiss</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </section>
    </main>
  )
}

export function App(): JSX.Element {
  const scenario = new URLSearchParams(window.location.search).get('scenario') ?? 'ime'

  return (
    <SolidSwitch fallback={<ImeScenario />}>
      <Match when={scenario === 'ime'}>
        <ImeScenario />
      </Match>
      <Match when={scenario === 'overlays'}>
        <OverlaysScenario />
      </Match>
      <Match when={scenario === 'scroll-slider'}>
        <ScrollSliderScenario />
      </Match>
      <Match when={scenario === 'a11y'}>
        <A11yScenario />
      </Match>
    </SolidSwitch>
  )
}
