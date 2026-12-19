import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Combobox } from '../../combobox'
import { Dialog } from '../../dialog'
import { Drawer } from '../../drawer'
import { Menu } from '../../menu'
import { Popover } from '../../popover'
import { Select } from '../../select'
import { Toast } from '../../toast'

function createIframeHost(): { iframe: HTMLIFrameElement; doc: Document; host: HTMLDivElement } {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const doc = iframe.contentDocument!
  const host = doc.createElement('div')
  doc.body.append(host)
  return { iframe, doc, host }
}

describe('overlay Portal owner-document fallback', () => {
  it('mounts anchored Popover (defaultOpen and interactive) in an iframe document body and dismisses on iframe outside press', () => {
    const { iframe, doc, host } = createIframeHost()
    const outsideEl = doc.createElement('div')
    outsideEl.textContent = 'Outside iframe area'
    doc.body.append(outsideEl)

    render(
      () => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Iframe Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="iframe-popup">
                <button type="button">Iframe Action</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ),
      { container: host },
    )
    flush()

    const popup = doc.body.querySelector('[data-testid="iframe-popup"]')
    expect(popup).not.toBeNull()
    expect(popup?.ownerDocument).toBe(doc)
    expect(document.body.querySelector('[data-testid="iframe-popup"]')).toBeNull()

    fireEvent.pointerDown(outsideEl, { button: 0, pointerType: 'mouse' })
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-popup"]')).toBeNull()
    iframe.remove()
  })

  it('mounts anchored Dialog, Select, and Combobox portals in an iframe document body with keepMounted support', () => {
    const { iframe, doc, host } = createIframeHost()

    render(
      () => (
        <div>
          <Dialog.Root>
            <Dialog.Trigger data-testid="dialog-trigger">Open Dialog</Dialog.Trigger>
            <Dialog.Portal keepMounted>
              <Dialog.Popup data-testid="iframe-dialog">Dialog Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>

          <Select.Root defaultOpen>
            <Select.Trigger data-testid="select-trigger">Choose</Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="iframe-select">
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>

          <Combobox.Root defaultOpen items={['one', 'two']}>
            <Combobox.Input data-testid="combobox-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup data-testid="iframe-combobox">
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </div>
      ),
      { container: host },
    )
    flush()

    expect(doc.body.querySelector('[data-testid="iframe-dialog"]')?.ownerDocument).toBe(doc)
    expect(doc.body.querySelector('[data-testid="iframe-select"]')?.ownerDocument).toBe(doc)
    expect(doc.body.querySelector('[data-testid="iframe-combobox"]')?.ownerDocument).toBe(doc)
    expect(document.body.querySelector('[data-testid="iframe-dialog"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="iframe-select"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="iframe-combobox"]')).toBeNull()

    iframe.remove()
  })

  it('gives explicit container precedence over owner-document fallback, including ShadowRoot and ToastPortal', () => {
    const { iframe, doc, host } = createIframeHost()
    const explicitIframeContainer = doc.createElement('section')
    doc.body.append(explicitIframeContainer)

    const shadowHost = document.createElement('div')
    document.body.append(shadowHost)
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' })

    const [container, setContainer] = createSignal<Element | ShadowRoot | undefined>(
      explicitIframeContainer,
    )

    render(
      () => (
        <div>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal container={container()}>
              <Popover.Positioner>
                <Popover.Popup data-testid="explicit-popover">Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          <Toast.Provider>
            <Toast.Portal container={shadowRoot}>
              <Toast.Viewport data-testid="shadow-toast-viewport" />
            </Toast.Portal>
          </Toast.Provider>
        </div>
      ),
      { container: host },
    )
    flush()

    expect(explicitIframeContainer.querySelector('[data-testid="explicit-popover"]')).not.toBeNull()
    expect(shadowRoot.querySelector('[data-testid="shadow-toast-viewport"]')).not.toBeNull()

    setContainer(shadowRoot)
    flush()
    expect(shadowRoot.querySelector('[data-testid="explicit-popover"]')).not.toBeNull()
    expect(explicitIframeContainer.querySelector('[data-testid="explicit-popover"]')).toBeNull()

    setContainer(undefined)
    flush()
    expect(doc.body.querySelector('[data-testid="explicit-popover"]')).not.toBeNull()

    shadowHost.remove()
    iframe.remove()
  })

  it('handles Menu opening, outside press, Escape focus restoration, and document isolation inside an iframe', () => {
    const { iframe, doc, host } = createIframeHost()
    const outsideIframeEl = doc.createElement('div')
    outsideIframeEl.textContent = 'Outside iframe'
    doc.body.append(outsideIframeEl)

    const mainOutsideEl = document.createElement('div')
    mainOutsideEl.textContent = 'Outside main'
    document.body.append(mainOutsideEl)

    const [mainOpen, setMainOpen] = createSignal(true)
    render(() => (
      <Popover.Root open={mainOpen()} onOpenChange={(next) => setMainOpen(next)}>
        <Popover.Trigger data-testid="main-popover-trigger">Main Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="main-popover-popup">Main Popup</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    render(
      () => (
        <Menu.Root modal>
          <Menu.Trigger data-testid="iframe-menu-trigger">Open Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="iframe-menu-popup">
                <Menu.Item data-testid="iframe-menu-item">Item 1</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ),
      { container: host },
    )
    flush()

    const iframeTrigger = doc.querySelector<HTMLButtonElement>(
      '[data-testid="iframe-menu-trigger"]',
    )!
    expect(iframeTrigger).not.toBeNull()

    // Open Menu inside iframe
    fireEvent.click(iframeTrigger)
    flush()

    const iframePopup = doc.body.querySelector('[data-testid="iframe-menu-popup"]')
    expect(iframePopup).not.toBeNull()
    expect(iframePopup?.ownerDocument).toBe(doc)
    expect(document.body.querySelector('[data-testid="iframe-menu-popup"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="main-popover-popup"]')).not.toBeNull()

    // Main-document Escape dismisses only the main-document overlay, not the iframe Menu
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(document.body.querySelector('[data-testid="main-popover-popup"]')).toBeNull()
    expect(doc.body.querySelector('[data-testid="iframe-menu-popup"]')).not.toBeNull()

    // Main-document outside press does not dismiss the iframe Menu
    fireEvent.pointerDown(mainOutsideEl, { button: 0, pointerType: 'mouse' })
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-menu-popup"]')).not.toBeNull()

    // Iframe outside press dismisses the iframe Menu
    fireEvent.pointerDown(outsideIframeEl, { button: 0, pointerType: 'mouse' })
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-menu-popup"]')).toBeNull()

    // Re-open Menu inside iframe and verify Escape closes it and restores focus to iframe trigger
    setMainOpen(true)
    flush()
    fireEvent.click(iframeTrigger)
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-menu-popup"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="main-popover-popup"]')).not.toBeNull()

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-menu-popup"]')).toBeNull()
    expect(doc.activeElement).toBe(iframeTrigger)
    // Main-document overlay remains open (isolated overlay stacks)
    expect(document.body.querySelector('[data-testid="main-popover-popup"]')).not.toBeNull()

    mainOutsideEl.remove()
    iframe.remove()
  })

  it('rebinds Combobox overlay stack and dismissal listeners when explicit Portal container switches documents while open', () => {
    const { iframe, doc, host } = createIframeHost()
    const iframeOutsideEl = doc.createElement('div')
    iframeOutsideEl.textContent = 'Outside iframe'
    doc.body.append(iframeOutsideEl)

    const mainOutsideEl = document.createElement('div')
    mainOutsideEl.textContent = 'Outside main'
    document.body.append(mainOutsideEl)

    const [open, setOpen] = createSignal(true)
    const [container, setContainer] = createSignal<Element | undefined>(undefined)

    render(() => (
      <Combobox.Root open={open()} onOpenChange={(next) => setOpen(next)} items={['alpha', 'beta']}>
        <Combobox.Input data-testid="combo-input" />
        <Combobox.Portal container={container()}>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="combo-popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(document.body.querySelector('[data-testid="combo-popup"]')).not.toBeNull()

    // Move open Combobox popup into the iframe container
    setContainer(host)
    flush()
    expect(host.querySelector('[data-testid="combo-popup"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="combo-popup"]')).toBeNull()

    // Old main-document listeners must be cleaned up
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.pointerDown(mainOutsideEl, { button: 0, pointerType: 'mouse' })
    flush()
    expect(open()).toBe(true)
    expect(host.querySelector('[data-testid="combo-popup"]')).not.toBeNull()

    // Escape inside the iframe dismisses the moved Combobox
    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(open()).toBe(false)
    expect(host.querySelector('[data-testid="combo-popup"]')).toBeNull()

    // Re-open in iframe container and verify outside press inside iframe dismisses it
    setOpen(true)
    flush()
    expect(host.querySelector('[data-testid="combo-popup"]')).not.toBeNull()
    fireEvent.pointerDown(iframeOutsideEl, { button: 0, pointerType: 'mouse' })
    flush()
    expect(open()).toBe(false)

    // Re-open in iframe container, move back to main document while open, and verify rebinding
    setOpen(true)
    flush()
    expect(host.querySelector('[data-testid="combo-popup"]')).not.toBeNull()

    setContainer(undefined)
    flush()
    expect(document.body.querySelector('[data-testid="combo-popup"]')).not.toBeNull()
    expect(host.querySelector('[data-testid="combo-popup"]')).toBeNull()

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(open()).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(false)

    mainOutsideEl.remove()
    iframe.remove()
  })

  it('does not push a covering overlay layer when an open Dialog or Popover has no mounted popup', () => {
    const [baseOpen, setBaseOpen] = createSignal(true)
    render(() => (
      <div>
        <Dialog.Root open={baseOpen()} onOpenChange={(next) => setBaseOpen(next)}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="base-dialog">Base Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Headless Dialog</Dialog.Trigger>
        </Dialog.Root>
        <Popover.Root defaultOpen>
          <Popover.Trigger>Headless Popover</Popover.Trigger>
        </Popover.Root>
      </div>
    ))
    flush()

    expect(document.body.querySelector('[data-testid="base-dialog"]')).not.toBeNull()
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(baseOpen()).toBe(false)
    expect(document.body.querySelector('[data-testid="base-dialog"]')).toBeNull()
  })

  it('dismisses iframe defaultOpen Dialog and Drawer on iframe outside press and Escape, and focuses iframe Dialog content', async () => {
    const { iframe, doc, host } = createIframeHost()
    const outsideEl = doc.createElement('div')
    outsideEl.textContent = 'Outside iframe'
    doc.body.append(outsideEl)

    render(
      () => (
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Open Iframe Dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="iframe-default-dialog">
              <button type="button" data-testid="iframe-dialog-btn">
                Inside Iframe Dialog
              </button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()

    const dialogBtn = doc.body.querySelector('[data-testid="iframe-dialog-btn"]')
    expect(dialogBtn).not.toBeNull()
    expect(doc.activeElement).toBe(dialogBtn)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-default-dialog"]')).toBeNull()

    render(
      () => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open Iframe Drawer</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup data-testid="iframe-default-drawer">
                <button type="button">Inside Drawer</button>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()

    expect(doc.body.querySelector('[data-testid="iframe-default-drawer"]')).not.toBeNull()
    fireEvent.pointerDown(outsideEl, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(outsideEl, { button: 0, pointerType: 'mouse' })
    fireEvent.click(outsideEl)
    flush()
    expect(doc.body.querySelector('[data-testid="iframe-default-drawer"]')).toBeNull()

    iframe.remove()
  })

  it('invokes Dialog/Drawer initialFocus once and focuses Popover/Select inside same-origin iframe when implicitly defaultOpen', async () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const doc = iframe.contentDocument!
    const host = doc.createElement('div')
    doc.body.append(host)

    let dialogInitCalls = 0
    const dRes = render(
      () => (
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Open Dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              initialFocus={() => {
                dialogInitCalls += 1
                return true
              }}
            >
              <button type="button" data-testid="iframe-dlg-inner">
                Inside Dialog
              </button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()
    expect(dialogInitCalls).toBe(1)
    expect(doc.activeElement).toBe(doc.body.querySelector('[data-testid="iframe-dlg-inner"]'))
    dRes.unmount()

    let drawerInitCalls = 0
    const drRes = render(
      () => (
        <Drawer.Root defaultOpen>
          <Drawer.Trigger>Open Drawer</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup
                data-testid="iframe-dr-popup"
                initialFocus={() => {
                  drawerInitCalls += 1
                  return true
                }}
              >
                <button type="button">Inside Drawer</button>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()
    expect(drawerInitCalls).toBe(1)
    expect(doc.activeElement).toBe(doc.body.querySelector('[data-testid="iframe-dr-popup"]'))
    drRes.unmount()

    const pRes = render(
      () => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button type="button" data-testid="iframe-pop-inner">
                  Inside Popover
                </button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()
    expect(doc.activeElement).toBe(doc.body.querySelector('[data-testid="iframe-pop-inner"]'))
    pRes.unmount()

    const sRes = render(
      () => (
        <Select.Root defaultOpen defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" data-testid="iframe-sel-item-a">
                  Apple
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()
    expect(doc.activeElement).toBe(doc.body.querySelector('[data-testid="iframe-sel-item-a"]'))
    sRes.unmount()

    iframe.remove()
  })

  it('keeps initially-open nested iframe Dialog and Drawer open on child click, closes only top layer per Escape, and cleans up old-document listeners and stack entries', async () => {
    const { iframe, doc, host } = createIframeHost()
    const [parentOpen, setParentOpen] = createSignal(true)
    const [childOpen, setChildOpen] = createSignal(true)
    let childClicks = 0

    // Track keydown listeners added/removed on the main document to verify old-document cleanup.
    const mainKeydownListeners = new Set<EventListenerOrEventListenerObject>()
    const origAdd = document.addEventListener.bind(document)
    const origRemove = document.removeEventListener.bind(document)
    document.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (type === 'keydown' && listener) {
        mainKeydownListeners.add(listener)
      }
      return origAdd(type, listener, options)
    }) as typeof document.addEventListener
    document.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => {
      if (type === 'keydown' && listener) {
        mainKeydownListeners.delete(listener)
      }
      return origRemove(type, listener, options)
    }) as typeof document.removeEventListener

    try {
      const res = render(
        () => (
          <Dialog.Root open={parentOpen()} onOpenChange={setParentOpen}>
            <Dialog.Portal container={doc.body}>
              <Dialog.Popup data-testid="nested-iframe-parent">
                <div>Parent Dialog</div>
                <Drawer.Root open={childOpen()} onOpenChange={setChildOpen}>
                  <Drawer.Trigger>Open Child Drawer</Drawer.Trigger>
                  <Drawer.Portal>
                    <Drawer.Viewport>
                      <Drawer.Popup data-testid="nested-iframe-child">
                        <button
                          type="button"
                          data-testid="nested-iframe-child-btn"
                          onClick={() => {
                            childClicks += 1
                          }}
                        >
                          Child Action
                        </button>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ),
        { container: host },
      )
      flush()
      await Promise.resolve()
      flush()

      const parentPopup = doc.body.querySelector('[data-testid="nested-iframe-parent"]')
      const childPopup = doc.body.querySelector('[data-testid="nested-iframe-child"]')
      const childBtn = doc.body.querySelector('[data-testid="nested-iframe-child-btn"]')
      expect(parentPopup).not.toBeNull()
      expect(childPopup).not.toBeNull()
      expect(childBtn).not.toBeNull()
      expect(parentPopup?.ownerDocument).toBe(doc)
      expect(childPopup?.ownerDocument).toBe(doc)

      // Old main-document listeners must be cleaned up once child connects into iframe document.
      expect(mainKeydownListeners.size).toBe(0)

      // Main-document Escape must not dismiss either iframe layer.
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(parentOpen()).toBe(true)
      expect(childOpen()).toBe(true)

      // Opening a separate main-document Dialog verifies the child Drawer did not leak onto document's overlay stack.
      const [mainOpen, setMainOpen] = createSignal(true)
      const mainRes = render(() => (
        <Dialog.Root open={mainOpen()} onOpenChange={setMainOpen}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="main-doc-isolation-dialog">Main Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()
      expect(
        document.body.querySelector('[data-testid="main-doc-isolation-dialog"]'),
      ).not.toBeNull()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(mainOpen()).toBe(false)
      expect(document.body.querySelector('[data-testid="main-doc-isolation-dialog"]')).toBeNull()
      expect(parentOpen()).toBe(true)
      expect(childOpen()).toBe(true)
      mainRes.unmount()

      // Clicking inside child Drawer must invoke callback and keep BOTH layers open.
      fireEvent.pointerDown(childBtn!, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(childBtn!, { button: 0, pointerType: 'mouse' })
      fireEvent.click(childBtn!)
      flush()
      expect(childClicks).toBe(1)
      expect(childOpen()).toBe(true)
      expect(parentOpen()).toBe(true)
      expect(doc.body.querySelector('[data-testid="nested-iframe-child"]')).not.toBeNull()
      expect(doc.body.querySelector('[data-testid="nested-iframe-parent"]')).not.toBeNull()

      // First Escape closes only the top child Drawer.
      fireEvent.keyDown(doc, { key: 'Escape' })
      flush()
      expect(childOpen()).toBe(false)
      expect(parentOpen()).toBe(true)
      expect(doc.body.querySelector('[data-testid="nested-iframe-child"]')).toBeNull()
      expect(doc.body.querySelector('[data-testid="nested-iframe-parent"]')).not.toBeNull()

      // Second Escape closes the parent Dialog.
      fireEvent.keyDown(doc, { key: 'Escape' })
      flush()
      expect(parentOpen()).toBe(false)
      expect(doc.body.querySelector('[data-testid="nested-iframe-parent"]')).toBeNull()

      res.unmount()
      expect(mainKeydownListeners.size).toBe(0)
    } finally {
      document.addEventListener = origAdd
      document.removeEventListener = origRemove
      iframe.remove()
    }
  })

  it('matches same-document and explicit iframe child-container controls for initially-open nested Dialog and Drawer', async () => {
    // Control 1: same-document
    const [sameParentOpen, setSameParentOpen] = createSignal(true)
    const [sameChildOpen, setSameChildOpen] = createSignal(true)
    let sameClicks = 0
    const sameRes = render(() => (
      <Dialog.Root open={sameParentOpen()} onOpenChange={setSameParentOpen}>
        <Dialog.Portal>
          <Dialog.Popup data-testid="same-doc-parent">
            <Drawer.Root open={sameChildOpen()} onOpenChange={setSameChildOpen}>
              <Drawer.Trigger>Open</Drawer.Trigger>
              <Drawer.Portal>
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="same-doc-child">
                    <button
                      type="button"
                      data-testid="same-doc-child-btn"
                      onClick={() => {
                        sameClicks += 1
                      }}
                    >
                      Action
                    </button>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()
    await Promise.resolve()
    flush()

    const sameBtn = document.body.querySelector('[data-testid="same-doc-child-btn"]')
    expect(sameBtn).not.toBeNull()
    fireEvent.pointerDown(sameBtn!, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(sameBtn!, { button: 0, pointerType: 'mouse' })
    fireEvent.click(sameBtn!)
    flush()
    expect(sameClicks).toBe(1)
    expect(sameParentOpen()).toBe(true)
    expect(sameChildOpen()).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(sameChildOpen()).toBe(false)
    expect(sameParentOpen()).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(sameParentOpen()).toBe(false)
    sameRes.unmount()

    // Control 2: explicit iframe container on both parent and child
    const { iframe, doc, host } = createIframeHost()
    const [expParentOpen, setExpParentOpen] = createSignal(true)
    const [expChildOpen, setExpChildOpen] = createSignal(true)
    let expClicks = 0
    const expRes = render(
      () => (
        <Dialog.Root open={expParentOpen()} onOpenChange={setExpParentOpen}>
          <Dialog.Portal container={doc.body}>
            <Dialog.Popup data-testid="explicit-iframe-parent">
              <Drawer.Root open={expChildOpen()} onOpenChange={setExpChildOpen}>
                <Drawer.Trigger>Open</Drawer.Trigger>
                <Drawer.Portal container={doc.body}>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="explicit-iframe-child">
                      <button
                        type="button"
                        data-testid="explicit-iframe-child-btn"
                        onClick={() => {
                          expClicks += 1
                        }}
                      >
                        Action
                      </button>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ),
      { container: host },
    )
    flush()
    await Promise.resolve()
    flush()

    const expBtn = doc.body.querySelector('[data-testid="explicit-iframe-child-btn"]')
    expect(expBtn).not.toBeNull()
    fireEvent.pointerDown(expBtn!, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(expBtn!, { button: 0, pointerType: 'mouse' })
    fireEvent.click(expBtn!)
    flush()
    expect(expClicks).toBe(1)
    expect(expParentOpen()).toBe(true)
    expect(expChildOpen()).toBe(true)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(expChildOpen()).toBe(false)
    expect(expParentOpen()).toBe(true)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(expParentOpen()).toBe(false)
    expRes.unmount()
    iframe.remove()
  })
})
