import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Combobox } from '../../combobox'
import { Drawer } from '../../drawer'
import { Menu } from '../../menu'
import { Popover } from '../../popover'
import { Select } from '../../select'
import { Dialog } from '../index'

function createSameOriginIframe(): {
  iframe: HTMLIFrameElement
  doc: Document
  bg: HTMLDivElement
} {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const doc = iframe.contentDocument!
  const bg = doc.createElement('div')
  bg.setAttribute('data-testid', 'iframe-bg')
  bg.textContent = 'iframe background'
  doc.body.append(bg)
  return { iframe, doc, bg }
}

function isAriaHiddenInAncestry(node: Element, boundary: Element): boolean {
  let current: Element | null = node
  while (current && current !== boundary) {
    if (current.getAttribute('aria-hidden') === 'true') {
      return true
    }
    current = current.parentElement
  }
  return false
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

describe('nested modal & cross-document ARIA isolation', () => {
  afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
  })

  it('releases iframe A and isolates iframe B on reactive Dialog.Portal container A -> B -> A and restores on close/unmount', async () => {
    const frameA = createSameOriginIframe()
    const frameB = createSameOriginIframe()
    const [target, setTarget] = createSignal<HTMLElement>(frameA.doc.body)
    const [open, setOpen] = createSignal(true)

    const { unmount } = render(() => (
      <Dialog.Root open={open()} onOpenChange={setOpen}>
        <Dialog.Portal container={target()}>
          <Dialog.Popup data-testid="cross-doc-dialog">
            <Dialog.Title>Cross-doc Dialog</Dialog.Title>
            <button type="button">Action</button>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()

    let popup = frameA.doc.querySelector('[data-testid="cross-doc-dialog"]')!
    expect(popup).toBeTruthy()
    expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(isAriaHiddenInAncestry(popup, frameA.doc.body)).toBe(false)

    // Switch A -> B
    setTarget(frameB.doc.body)
    flush()
    await flushMicrotasks()

    popup = frameB.doc.querySelector('[data-testid="cross-doc-dialog"]')!
    expect(popup).toBeTruthy()
    expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(frameB.bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(popup, frameB.doc.body)).toBe(false)

    // Switch B -> A
    setTarget(frameA.doc.body)
    flush()
    await flushMicrotasks()

    popup = frameA.doc.querySelector('[data-testid="cross-doc-dialog"]')!
    expect(popup).toBeTruthy()
    expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(isAriaHiddenInAncestry(popup, frameA.doc.body)).toBe(false)

    // Close restores A
    setOpen(false)
    flush()
    await flushMicrotasks()
    expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)

    // Reopen in B and unmount directly while open
    setTarget(frameB.doc.body)
    setOpen(true)
    flush()
    await flushMicrotasks()
    expect(frameB.bg.getAttribute('aria-hidden')).toBe('true')

    unmount()
    flush()
    await flushMicrotasks()
    expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('exposes non-modal Drawer and its trigger after Escape closes top modal Dialog in Dialog -> Drawer(modal=false) -> Dialog', async () => {
    const bg = document.createElement('main')
    bg.textContent = 'Page content'
    document.body.append(bg)

    const mountOuter = document.createElement('div')
    const mountDrawer = document.createElement('div')
    const mountInner = document.createElement('div')
    document.body.append(mountOuter, mountDrawer, mountInner)

    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={mountOuter}>
          <Dialog.Popup data-testid="outer-dialog">
            <Dialog.Title>Outer Dialog</Dialog.Title>
            <Drawer.Root modal={false}>
              <Drawer.Trigger>Open Drawer</Drawer.Trigger>
              <Drawer.Portal container={mountDrawer}>
                <Drawer.Popup data-testid="middle-drawer">
                  <Drawer.Title>Middle Non-Modal Drawer</Drawer.Title>
                  <Dialog.Root>
                    <Dialog.Trigger>Open Top Dialog</Dialog.Trigger>
                    <Dialog.Portal container={mountInner}>
                      <Dialog.Popup data-testid="top-dialog">
                        <Dialog.Title>Top Modal Dialog</Dialog.Title>
                        <button type="button">Top Action</button>
                      </Dialog.Popup>
                    </Dialog.Portal>
                  </Dialog.Root>
                </Drawer.Popup>
              </Drawer.Portal>
            </Drawer.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()

    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('outer-dialog'), document.body)).toBe(false)

    // Open non-modal Drawer
    fireEvent.click(screen.getByRole('button', { name: 'Open Drawer' }))
    flush()
    await flushMicrotasks()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('outer-dialog'), document.body)).toBe(false)
    expect(isAriaHiddenInAncestry(screen.getByTestId('middle-drawer'), document.body)).toBe(false)

    // Open top modal Dialog from inside non-modal Drawer
    const topTrigger = screen.getByRole('button', { name: 'Open Top Dialog' })
    fireEvent.click(topTrigger)
    flush()
    await flushMicrotasks()

    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('outer-dialog'), document.body)).toBe(true)
    expect(isAriaHiddenInAncestry(screen.getByTestId('middle-drawer'), document.body)).toBe(true)
    expect(isAriaHiddenInAncestry(screen.getByTestId('top-dialog'), document.body)).toBe(false)

    // Escape closes top Dialog -> synchronously exposes Drawer trigger before focus lands
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    expect(screen.queryByTestId('top-dialog')).toBeNull()
    expect(document.activeElement).toBe(topTrigger)
    expect(isAriaHiddenInAncestry(topTrigger, document.body)).toBe(false)
    expect(isAriaHiddenInAncestry(screen.getByTestId('middle-drawer'), document.body)).toBe(false)
    expect(isAriaHiddenInAncestry(screen.getByTestId('outer-dialog'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')

    // Escape closes Drawer -> outer Dialog stays exposed, background stays hidden
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('middle-drawer')).toBeNull()
    expect(isAriaHiddenInAncestry(screen.getByTestId('outer-dialog'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')

    // Escape closes outer Dialog -> background restored
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(screen.queryByTestId('outer-dialog')).toBeNull()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('exposes only the top modal in a 3-modal stack with explicit outer/middle and inferred top container', async () => {
    const hostBg = document.createElement('main')
    hostBg.textContent = 'Host page'
    document.body.append(hostBg)

    const frame = createSameOriginIframe()

    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={frame.doc.body}>
          <Dialog.Popup data-testid="modal-1">
            <Dialog.Title>Modal 1</Dialog.Title>
            <Dialog.Root defaultOpen>
              <Dialog.Portal container={frame.doc.body}>
                <Dialog.Popup data-testid="modal-2">
                  <Dialog.Title>Modal 2</Dialog.Title>
                  <Dialog.Root>
                    <Dialog.Trigger>Open Modal 3</Dialog.Trigger>
                    <Dialog.Portal>
                      <Dialog.Popup data-testid="modal-3">
                        <Dialog.Title>Modal 3</Dialog.Title>
                      </Dialog.Popup>
                    </Dialog.Portal>
                  </Dialog.Root>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()

    const openModal3 = frame.doc.querySelector('button')!
    expect(openModal3.textContent).toBe('Open Modal 3')
    fireEvent.click(openModal3)
    flush()
    await flushMicrotasks()

    const m1 = frame.doc.querySelector('[data-testid="modal-1"]')!
    const m2 = frame.doc.querySelector('[data-testid="modal-2"]')!
    const m3 = frame.doc.querySelector('[data-testid="modal-3"]')!
    expect(m1).toBeTruthy()
    expect(m2).toBeTruthy()
    expect(m3).toBeTruthy()

    // Host document must not be stuck aria-hidden
    expect(hostBg.hasAttribute('aria-hidden')).toBe(false)
    // Only Modal 3 exposed in iframe
    expect(frame.bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(m1, frame.doc.body)).toBe(true)
    expect(isAriaHiddenInAncestry(m2, frame.doc.body)).toBe(true)
    expect(isAriaHiddenInAncestry(m3, frame.doc.body)).toBe(false)

    // Escape closes Modal 3 -> only Modal 2 exposed
    fireEvent.keyDown(frame.doc, { key: 'Escape' })
    flush()
    expect(frame.doc.querySelector('[data-testid="modal-3"]')).toBeNull()
    expect(frame.bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(m1, frame.doc.body)).toBe(true)
    expect(isAriaHiddenInAncestry(m2, frame.doc.body)).toBe(false)

    // Escape closes Modal 2 -> only Modal 1 exposed
    fireEvent.keyDown(frame.doc, { key: 'Escape' })
    flush()
    expect(frame.doc.querySelector('[data-testid="modal-2"]')).toBeNull()
    expect(frame.bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(m1, frame.doc.body)).toBe(false)

    // Escape closes Modal 1 -> iframe background restored
    fireEvent.keyDown(frame.doc, { key: 'Escape' })
    flush()
    expect(frame.doc.querySelector('[data-testid="modal-1"]')).toBeNull()
    expect(frame.bg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('preserves user pre-existing aria-hidden attributes and live-region/top-layer exceptions with Dialog', () => {
    const keepTrue = document.createElement('div')
    keepTrue.setAttribute('aria-hidden', 'true')
    const restoreFalse = document.createElement('div')
    restoreFalse.setAttribute('aria-hidden', 'false')
    const restoreEmpty = document.createElement('div')
    restoreEmpty.setAttribute('aria-hidden', '')
    const livePolite = document.createElement('div')
    livePolite.setAttribute('aria-live', 'polite')
    const topLayer = document.createElement('div')
    topLayer.setAttribute('data-react-aria-top-layer', 'true')
    document.body.append(keepTrue, restoreFalse, restoreEmpty, livePolite, topLayer)

    const [open, setOpen] = createSignal(true)
    render(() => (
      <Dialog.Root open={open()} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Popup data-testid="aria-dialog">
            <Dialog.Title>ARIA Dialog</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    expect(keepTrue.getAttribute('aria-hidden')).toBe('true')
    expect(restoreFalse.getAttribute('aria-hidden')).toBe('true')
    expect(restoreEmpty.getAttribute('aria-hidden')).toBe('true')
    expect(livePolite.hasAttribute('aria-hidden')).toBe(false)
    expect(topLayer.hasAttribute('aria-hidden')).toBe(false)

    setOpen(false)
    flush()

    expect(keepTrue.getAttribute('aria-hidden')).toBe('true')
    expect(restoreFalse.getAttribute('aria-hidden')).toBe('false')
    expect(restoreEmpty.getAttribute('aria-hidden')).toBe('')
    expect(livePolite.hasAttribute('aria-hidden')).toBe(false)
    expect(topLayer.hasAttribute('aria-hidden')).toBe(false)
  })

  it('handles parallel sibling modal Dialogs closing out of order', () => {
    const bg = document.createElement('main')
    document.body.append(bg)

    const [openA, setOpenA] = createSignal(true)
    const [openB, setOpenB] = createSignal(false)

    render(() => (
      <>
        <Dialog.Root open={openA()} onOpenChange={setOpenA}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parallel-a">
              <Dialog.Title>Parallel A</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root open={openB()} onOpenChange={setOpenB}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parallel-b">
              <Dialog.Title>Parallel B</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    flush()

    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('parallel-a'), document.body)).toBe(false)

    setOpenB(true)
    flush()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('parallel-a'), document.body)).toBe(true)
    expect(isAriaHiddenInAncestry(screen.getByTestId('parallel-b'), document.body)).toBe(false)

    // Close A while B remains open
    setOpenA(false)
    flush()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('parallel-b'), document.body)).toBe(false)

    // Close B -> background restored
    setOpenB(false)
    flush()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('respects modal={false}, modal="trap-focus", and triggerless Dialog', () => {
    const bg = document.createElement('main')
    document.body.append(bg)

    const [mode, setMode] = createSignal<boolean | 'trap-focus'>(false)
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Dialog.Root open={open()} onOpenChange={setOpen} modal={mode()}>
        <Dialog.Portal>
          <Dialog.Popup data-testid="mode-dialog">
            <Dialog.Title>Triggerless Dialog</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    expect(bg.hasAttribute('aria-hidden')).toBe(false)

    setMode('trap-focus')
    flush()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)

    setMode(true)
    flush()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(screen.getByTestId('mode-dialog'), document.body)).toBe(false)

    setOpen(false)
    flush()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('keeps Popover, Menu, Select, and Combobox popups accessible when nested inside a modal Dialog', () => {
    const bg = document.createElement('main')
    document.body.append(bg)

    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="host-dialog">
            <Dialog.Title>Host Dialog</Dialog.Title>
            <Popover.Root>
              <Popover.Trigger>Open Popover</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="nested-popover">
                    <button type="button">Popover Action</button>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>

            <Menu.Root>
              <Menu.Trigger>Open Menu</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup data-testid="nested-menu">
                    <Menu.Item>Menu Action</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>

            <Select.Root
              items={[
                { label: 'Alpha', value: 'Alpha' },
                { label: 'Beta', value: 'Beta' },
              ]}
            >
              <Select.Trigger aria-label="Open Select">Open Select</Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup data-testid="nested-select">
                    <Select.Item value="Alpha">Alpha</Select.Item>
                    <Select.Item value="Beta">Beta</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>

            <Combobox.Root items={['One', 'Two']}>
              <Combobox.Input aria-label="Search" />
              <Combobox.Trigger>Open Combobox</Combobox.Trigger>
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup data-testid="nested-combobox">
                    <Combobox.List>
                      {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    expect(bg.getAttribute('aria-hidden')).toBe('true')

    // Popover
    fireEvent.click(screen.getByRole('button', { name: 'Open Popover' }))
    flush()
    expect(isAriaHiddenInAncestry(screen.getByTestId('nested-popover'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    // Menu
    fireEvent.click(screen.getByRole('button', { name: 'Open Menu' }))
    flush()
    expect(isAriaHiddenInAncestry(screen.getByTestId('nested-menu'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    // Select
    fireEvent.click(screen.getByRole('combobox', { name: 'Open Select' }))
    flush()
    expect(isAriaHiddenInAncestry(screen.getByTestId('nested-select'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    // Combobox
    fireEvent.click(screen.getByRole('button', { name: 'Open Combobox' }))
    flush()
    expect(isAriaHiddenInAncestry(screen.getByTestId('nested-combobox'), document.body)).toBe(false)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
  })
})
