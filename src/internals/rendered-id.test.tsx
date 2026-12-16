import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Accordion } from '../accordion'
import { AlertDialog } from '../alert-dialog'
import { Collapsible } from '../collapsible'
import { Combobox } from '../combobox'
import { Dialog } from '../dialog'
import { Drawer } from '../drawer'
import { Menu } from '../menu'
import { Popover } from '../popover'
import { Select } from '../select'
import { Slider } from '../slider'
import { Tabs } from '../tabs'
import { Tooltip } from '../tooltip'

describe('rendered DOM ID registration (B1 + C9)', () => {
  it('syncs Accordion trigger and panel actual rendered IDs and clears suppressed IDs', () => {
    render(() => (
      <Accordion.Root defaultValue={['a']}>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger render={(p) => <button {...p} id="actual-acc-trigger" />}>
              Toggle A
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel render={(p) => <div {...p} id="actual-acc-panel" />}>
            Panel A
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="b">
          <Accordion.Header>
            <Accordion.Trigger render={(p) => <button {...p} id={undefined} />}>
              Toggle B
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel render={(p) => <div {...p} id={undefined} />}>Panel B</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    flush()

    const triggerA = screen.getByRole('button', { name: 'Toggle A' })
    const panelA = screen.getByText('Panel A')
    expect(triggerA.getAttribute('aria-controls')).toBe('actual-acc-panel')
    expect(panelA.getAttribute('aria-labelledby')).toBe('actual-acc-trigger')

    const triggerB = screen.getByRole('button', { name: 'Toggle B' })
    fireEvent.click(triggerB)
    flush()
    const panelB = screen.getByText('Panel B')
    expect(triggerB.getAttribute('aria-controls')).toBeNull()
    expect(panelB.getAttribute('aria-labelledby')).toBeNull()
  })

  it('syncs Collapsible panel actual rendered ID and clears suppressed ID', () => {
    render(() => (
      <div>
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger>Open C1</Collapsible.Trigger>
          <Collapsible.Panel render={(p) => <div {...p} id="actual-col-panel" />}>
            Content 1
          </Collapsible.Panel>
        </Collapsible.Root>
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger>Open C2</Collapsible.Trigger>
          <Collapsible.Panel render={(p) => <div {...p} id={undefined} />}>
            Content 2
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>
    ))
    flush()

    expect(screen.getByRole('button', { name: 'Open C1' }).getAttribute('aria-controls')).toBe(
      'actual-col-panel',
    )
    expect(screen.getByRole('button', { name: 'Open C2' }).getAttribute('aria-controls')).toBeNull()
  })

  it('syncs Tabs tab and panel actual rendered IDs and clears suppressed IDs', () => {
    render(() => (
      <Tabs.Root defaultValue="t1">
        <Tabs.List>
          <Tabs.Tab value="t1" render={(p) => <button {...p} id="actual-tab-1" />}>
            Tab 1
          </Tabs.Tab>
          <Tabs.Tab value="t2" render={(p) => <button {...p} id={undefined} />}>
            Tab 2
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="t1" render={(p) => <div {...p} id="actual-tabpanel-1" />}>
          Panel 1
        </Tabs.Panel>
        <Tabs.Panel value="t2" render={(p) => <div {...p} id={undefined} />}>
          Panel 2
        </Tabs.Panel>
      </Tabs.Root>
    ))
    flush()

    const tab1 = screen.getByRole('tab', { name: 'Tab 1' })
    const panel1 = screen.getByText('Panel 1')
    expect(tab1.getAttribute('aria-controls')).toBe('actual-tabpanel-1')
    expect(panel1.getAttribute('aria-labelledby')).toBe('actual-tab-1')

    const tab2 = screen.getByRole('tab', { name: 'Tab 2' })
    fireEvent.click(tab2)
    flush()
    const panel2 = screen.getByText('Panel 2')
    expect(tab2.getAttribute('aria-controls')).toBeNull()
    expect(panel2.getAttribute('aria-labelledby')).toBeNull()
  })

  it('syncs Menu.GroupLabel, Combobox.GroupLabel, and Slider.Label actual rendered IDs', () => {
    render(() => (
      <div>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Open Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Group data-testid="menu-grp">
                  <Menu.GroupLabel render={(p) => <div {...p} id="actual-menu-gl" />}>
                    Actions
                  </Menu.GroupLabel>
                  <Menu.Item>Cut</Menu.Item>
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>

        <Combobox.Root items={['Apple']} defaultOpen>
          <Combobox.Input aria-label="Fruit" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Group data-testid="cb-grp">
                    <Combobox.GroupLabel render={(p) => <div {...p} id="actual-cb-gl" />}>
                      Fruits
                    </Combobox.GroupLabel>
                    <Combobox.Item value="Apple">Apple</Combobox.Item>
                  </Combobox.Group>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Slider.Root defaultValue={50} data-testid="slider-root">
          <Slider.Label render={(p) => <div {...p} id="actual-slider-lbl" />}>Volume</Slider.Label>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </div>
    ))
    flush()

    expect(screen.getByTestId('menu-grp').getAttribute('aria-labelledby')).toBe('actual-menu-gl')
    expect(screen.getByTestId('cb-grp').getAttribute('aria-labelledby')).toBe('actual-cb-gl')
    expect(screen.getByTestId('slider-root').getAttribute('aria-labelledby')).toBe(
      'actual-slider-lbl',
    )
    const rangeInput = screen.getByRole('slider')
    expect(rangeInput.getAttribute('aria-labelledby')).toBe('actual-slider-lbl')
  })

  it('syncs Combobox.List, Select.List, and Select.Popup actual rendered IDs', () => {
    render(() => (
      <div>
        <Combobox.Root items={['A']} defaultOpen>
          <Combobox.Input aria-label="CB Input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List render={(p) => <div {...p} id="actual-cb-list" />}>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Select.Root defaultOpen>
          <Select.Trigger data-testid="sel-trigger-1">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List render={(p) => <div {...p} id="actual-sel-list" />}>
                  <Select.Item value="x">X</Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>

        <Select.Root defaultOpen>
          <Select.Trigger data-testid="sel-trigger-2">
            <Select.Value placeholder="Pick 2" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup render={(p) => <div {...p} id="actual-sel-popup" />}>
                <Select.Item value="y">Y</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
    ))
    flush()

    expect(screen.getByLabelText('CB Input').getAttribute('aria-controls')).toBe('actual-cb-list')
    expect(screen.getByTestId('sel-trigger-1').getAttribute('aria-controls')).toBe(
      'actual-sel-list',
    )
    expect(screen.getByTestId('sel-trigger-2').getAttribute('aria-controls')).toBe(
      'actual-sel-popup',
    )
  })

  it('syncs C9 overlay popup rendered IDs across Dialog, AlertDialog, Drawer, Menu, Popover, and Tooltip', () => {
    render(() => (
      <div>
        <Dialog.Root defaultOpen>
          <Dialog.Trigger data-testid="dlg-trig">Dlg</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup render={(p) => <div {...p} id="actual-dlg-popup" />}>
              Dialog Body
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <AlertDialog.Root defaultOpen>
          <AlertDialog.Trigger data-testid="adlg-trig">ADlg</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Popup render={(p) => <div {...p} id="actual-adlg-popup" />}>
              Alert Body
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>

        <Drawer.Root defaultOpen>
          <Drawer.Trigger data-testid="drw-trig">Drw</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup render={(p) => <div {...p} id="actual-drw-popup" />}>
                Drawer Body
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>

        <Menu.Root defaultOpen>
          <Menu.Trigger data-testid="mnu-trig">Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup render={(p) => <div {...p} id="actual-mnu-popup" />}>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>

        <Popover.Root defaultOpen>
          <Popover.Trigger data-testid="pop-trig">Pop</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup render={(p) => <div {...p} id="actual-pop-popup" />}>
                Pop Body
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>

        <Tooltip.Provider>
          <Tooltip.Root defaultOpen>
            <Tooltip.Trigger data-testid="tt-trig" aria-describedby="existing-desc">
              Tip
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup render={(p) => <div {...p} id="actual-tt-popup" />}>
                  Tooltip Body
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      </div>
    ))
    flush()

    expect(screen.getByTestId('dlg-trig').getAttribute('aria-controls')).toBe('actual-dlg-popup')
    expect(screen.getByTestId('adlg-trig').getAttribute('aria-controls')).toBe('actual-adlg-popup')
    expect(screen.getByTestId('drw-trig').getAttribute('aria-controls')).toBe('actual-drw-popup')
    expect(screen.getByTestId('mnu-trig').getAttribute('aria-controls')).toBe('actual-mnu-popup')
    expect(screen.getByTestId('pop-trig').getAttribute('aria-controls')).toBe('actual-pop-popup')
    expect(screen.getByTestId('tt-trig').getAttribute('aria-describedby')).toBe(
      'existing-desc actual-tt-popup',
    )
  })

  it('updates and clears ARIA references when stable render callbacks mutate or remove element ids via own signals', async () => {
    const [tabId, setTabId] = createSignal<string | undefined>('sig-tab-1')
    const [panelId, setPanelId] = createSignal<string | undefined>('sig-panel-1')
    const [dialogId, setDialogId] = createSignal<string | undefined>('sig-dlg-1')
    const [menuId, setMenuId] = createSignal<string | undefined>('sig-mnu-1')
    const [tooltipId, setTooltipId] = createSignal<string | undefined>('sig-tt-1')

    const tabRender = (p: Record<string, unknown>) => <button {...p} id={tabId()} />
    const panelRender = (p: Record<string, unknown>) => <div {...p} id={panelId()} />
    const dialogRender = (p: Record<string, unknown>) => <div {...p} id={dialogId()} />
    const menuRender = (p: Record<string, unknown>) => <div {...p} id={menuId()} />
    const tooltipRender = (p: Record<string, unknown>) => <div {...p} id={tooltipId()} />

    render(() => (
      <div>
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a" data-testid="sig-tab" render={tabRender}>
              Tab A
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a" data-testid="sig-panel" render={panelRender}>
            Panel A
          </Tabs.Panel>
        </Tabs.Root>

        <Dialog.Root defaultOpen>
          <Dialog.Trigger data-testid="sig-dlg-trig">Dlg</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup render={dialogRender}>Dialog Body</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Menu.Root defaultOpen>
          <Menu.Trigger data-testid="sig-mnu-trig">Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup render={menuRender}>
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>

        <Tooltip.Provider>
          <Tooltip.Root defaultOpen>
            <Tooltip.Trigger data-testid="sig-tt-trig" aria-describedby="base-desc">
              Tip
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup render={tooltipRender}>Tooltip Body</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      </div>
    ))
    flush()

    expect(screen.getByTestId('sig-tab').getAttribute('aria-controls')).toBe('sig-panel-1')
    expect(screen.getByTestId('sig-panel').getAttribute('aria-labelledby')).toBe('sig-tab-1')
    expect(screen.getByTestId('sig-dlg-trig').getAttribute('aria-controls')).toBe('sig-dlg-1')
    expect(screen.getByTestId('sig-mnu-trig').getAttribute('aria-controls')).toBe('sig-mnu-1')
    expect(screen.getByTestId('sig-tt-trig').getAttribute('aria-describedby')).toBe(
      'base-desc sig-tt-1',
    )

    // Mutate IDs via own signals inside stable render callbacks
    setTabId('sig-tab-2')
    setPanelId('sig-panel-2')
    setDialogId('sig-dlg-2')
    setMenuId('sig-mnu-2')
    setTooltipId('sig-tt-2')
    flush()
    await Promise.resolve()
    flush()

    expect(screen.getByTestId('sig-tab').getAttribute('aria-controls')).toBe('sig-panel-2')
    expect(screen.getByTestId('sig-panel').getAttribute('aria-labelledby')).toBe('sig-tab-2')
    expect(screen.getByTestId('sig-dlg-trig').getAttribute('aria-controls')).toBe('sig-dlg-2')
    expect(screen.getByTestId('sig-mnu-trig').getAttribute('aria-controls')).toBe('sig-mnu-2')
    expect(screen.getByTestId('sig-tt-trig').getAttribute('aria-describedby')).toBe(
      'base-desc sig-tt-2',
    )

    // Remove IDs via own signals -> ARIA references clear instead of retaining stale IDs
    setTabId(undefined)
    setPanelId(undefined)
    setDialogId(undefined)
    setMenuId(undefined)
    setTooltipId(undefined)
    flush()
    await Promise.resolve()
    flush()

    expect(screen.getByTestId('sig-tab').getAttribute('aria-controls')).toBeNull()
    expect(screen.getByTestId('sig-panel').getAttribute('aria-labelledby')).toBeNull()
    expect(screen.getByTestId('sig-dlg-trig').getAttribute('aria-controls')).toBeNull()
    expect(screen.getByTestId('sig-mnu-trig').getAttribute('aria-controls')).toBeNull()
    expect(screen.getByTestId('sig-tt-trig').getAttribute('aria-describedby')).toBe('base-desc')
  })

  it('preserves Combobox.List explicit override id when only Root id changes and handles simultaneous updates and detach', async () => {
    const [rootId, setRootId] = createSignal('cb-root-1')
    const [overrideId, setOverrideId] = createSignal<string | undefined>('override-a')
    const [showList, setShowList] = createSignal(true)
    const listRender = (p: Record<string, unknown>) => <div {...p} id={overrideId()} />

    render(() => (
      <Combobox.Root id={rootId()} defaultOpen items={['Apple']}>
        <Combobox.Input aria-label="CB Override Input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Show when={showList()} fallback={null}>
                <Combobox.List id="override-a" render={listRender}>
                  <Combobox.Item value="Apple">Apple</Combobox.Item>
                </Combobox.List>
              </Show>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByLabelText('CB Override Input')
    expect(input.getAttribute('aria-controls')).toBe('override-a')

    // Change only Root id -> explicit fixed override-a must NOT be discarded
    setRootId('cb-root-2')
    flush()
    await Promise.resolve()
    flush()
    expect(input.getAttribute('aria-controls')).toBe('override-a')

    // Simultaneous update of Root id and render signal -> DOM override wins
    setRootId('cb-root-3')
    setOverrideId('override-b')
    flush()
    await Promise.resolve()
    flush()
    expect(input.getAttribute('aria-controls')).toBe('override-b')

    // Detach list -> falls back cleanly to current root-derived id
    setShowList(false)
    flush()
    await Promise.resolve()
    flush()
    expect(input.getAttribute('aria-controls')).toBe('cb-root-3-list')
  })
})
