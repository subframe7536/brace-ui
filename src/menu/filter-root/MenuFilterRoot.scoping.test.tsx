import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Errored, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.FilterProvider /> scoping', () => {
  it('scopes Menu.FilterProvider only to its direct Menu.Root and not nested non-filterable submenus', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Root Alpha</Menu.Item>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More Options</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="sub-popup">
                          <Menu.Item>Sub One</Menu.Item>
                          <Menu.Item>Sub Two</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Root search' }), {
      target: { value: 'more' },
    })
    expect(screen.queryByRole('menuitem', { name: 'Root Alpha' })).toBeNull()

    fireEvent.click(screen.getByRole('menuitem', { name: 'More Options' }))
    expect(screen.getByTestId('sub-popup').getAttribute('role')).toBe('menu')
    expect(screen.getByRole('menuitem', { name: 'Sub One' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Sub Two' })).toBeTruthy()
  })

  it('does not allow Menu.Input inside an un-wrapped submenu even when root is filterable', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Illegal sub search" />
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      </Errored>
    ))
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toMatch(/Menu\.FilterProvider/)
  })

  it('does not allow Menu.Clear inside an un-wrapped submenu when root is filterable', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Clear>Clear</Menu.Clear>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      </Errored>
    ))
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toMatch(/Menu\.FilterProvider/)
  })

  it('does not allow Menu.Empty inside an un-wrapped submenu when root is filterable', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Empty>Empty</Menu.Empty>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      </Errored>
    ))
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toMatch(/Menu\.FilterProvider/)
  })

  it('isolates query state between two sibling filterable menus', () => {
    render(() => (
      <div>
        <Menu.FilterProvider>
          <Menu.Root defaultOpen modal={false}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search A" />
                  <Menu.List>
                    <Menu.Item>Alpha A</Menu.Item>
                    <Menu.Item>Beta A</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
        <Menu.FilterProvider>
          <Menu.Root defaultOpen modal={false}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search B" />
                  <Menu.List>
                    <Menu.Item>Alpha B</Menu.Item>
                    <Menu.Item>Beta B</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      </div>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Search A' }), {
      target: { value: 'beta' },
    })
    expect(screen.queryByRole('menuitem', { name: 'Alpha A' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Beta A' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Alpha B' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Beta B' })).toBeTruthy()
  })

  it('isolates query state between root filterable menu and nested filterable submenu', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Root One</Menu.Item>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Sub Menu</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Sub Apple</Menu.Item>
                              <Menu.Item>Sub Berry</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Root search' }), {
      target: { value: 'sub' },
    })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sub Menu' }))

    const subInput = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Sub search' })
    expect(subInput.value).toBe('')
    expect(screen.getByRole('menuitem', { name: 'Sub Apple' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Sub Berry' })).toBeTruthy()

    fireEvent.input(subInput, { target: { value: 'berry' } })
    expect(screen.queryByRole('menuitem', { name: 'Sub Apple' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Sub Berry' })).toBeTruthy()
  })

  it('filters SubmenuTrigger using the parent menu FilterProvider even when submenu has its own FilterProvider', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Other</Menu.Item>
                  <Menu.FilterProvider defaultValue="xyz">
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger data-testid="sub-trig">Export</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>PDF</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    // SubmenuTrigger must NOT be hidden by the submenu's own defaultValue="xyz"
    expect(screen.getByTestId('sub-trig').hasAttribute('hidden')).toBe(false)

    // SubmenuTrigger MUST be hidden when parent query doesn't match "Export"
    fireEvent.input(screen.getByRole('searchbox', { name: 'Root search' }), {
      target: { value: 'other' },
    })
    expect(screen.getByTestId('sub-trig').hasAttribute('hidden')).toBe(true)
  })

  it('isolates Menu.Empty state between parent filterable menu and nested filterable submenu', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.Empty data-testid="root-empty">Root empty</Menu.Empty>
                <Menu.List>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.Empty data-testid="sub-empty">Sub empty</Menu.Empty>
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'nope' },
    })
    expect(screen.getByTestId('sub-empty')).toBeTruthy()
    expect(screen.queryByTestId('root-empty')).toBeNull()
  })

  it('isolates Menu.Clear visibility and action between parent and submenu', () => {
    render(() => (
      <Menu.FilterProvider defaultValue="sub">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.Clear data-testid="root-clear">Clear root</Menu.Clear>
                <Menu.List>
                  <Menu.FilterProvider defaultValue="leaf">
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.Clear data-testid="sub-clear">Clear sub</Menu.Clear>
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.click(screen.getByTestId('sub-clear'))
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Sub search' }).value).toBe('')
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Root search' }).value).toBe(
      'sub',
    )
  })

  it('isolates custom filter functions between root and submenu FilterProviders', () => {
    render(() => (
      <Menu.FilterProvider filter={(text, q) => text.startsWith(q)}>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider filter={null}>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Tools</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Hammer</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'zzz' },
    })
    expect(screen.getByRole('menuitem', { name: 'Hammer' })).toBeTruthy()
  })

  it('isolates autoHighlight settings between root and submenu FilterProviders', () => {
    render(() => (
      <Menu.FilterProvider autoHighlight={false}>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Root A</Menu.Item>
                  <Menu.FilterProvider autoHighlight="always">
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Sub A</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    expect(screen.getByRole('menuitem', { name: 'Root A' }).hasAttribute('data-highlighted')).toBe(
      false,
    )
    expect(screen.getByRole('menuitem', { name: 'Sub A' }).getAttribute('data-highlighted')).toBe(
      '',
    )
  })

  it('keeps non-filterable submenu typeahead working inside a filterable parent menu', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.SubmenuRoot defaultOpen>
                    <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="sub-popup">
                          <Menu.Item>Alpha</Menu.Item>
                          <Menu.Item>Zebra</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.keyDown(screen.getByTestId('sub-popup'), { key: 'z' })
    expect(screen.getByRole('menuitem', { name: 'Zebra' }).getAttribute('data-highlighted')).toBe(
      '',
    )
  })

  it('keeps non-filterable submenu items DOM-focusable when parent is filterable', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.SubmenuRoot defaultOpen>
                    <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="sub-popup">
                          <Menu.Item>Sub Item</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.keyDown(screen.getByTestId('sub-popup'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Sub Item' }))
  })

  it('keeps root Menu.Input aria-controls bound to root Menu.List id, not submenu list id', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List id="root-list-id">
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List id="sub-list-id">
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    expect(
      screen.getByRole('searchbox', { name: 'Root search' }).getAttribute('aria-controls'),
    ).toBe('root-list-id')
    expect(
      screen.getByRole('searchbox', { name: 'Sub search' }).getAttribute('aria-controls'),
    ).toBe('sub-list-id')
  })

  it('keeps aria-activedescendant scoped to each menu own highlighted item', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item id="root-item-1">Root 1</Menu.Item>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item id="sub-item-1">Sub 1</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const rootInput = screen.getByRole('searchbox', { name: 'Root search' })
    const subInput = screen.getByRole('searchbox', { name: 'Sub search' })

    fireEvent.keyDown(rootInput, { key: 'ArrowDown' })
    expect(rootInput.getAttribute('aria-activedescendant')).toBe('root-item-1')
    expect(subInput.hasAttribute('aria-activedescendant')).toBe(false)

    fireEvent.keyDown(subInput, { key: 'ArrowDown' })
    expect(subInput.getAttribute('aria-activedescendant')).toBe('sub-item-1')
    expect(rootInput.getAttribute('aria-activedescendant')).toBe('root-item-1')
  })

  it('isolates group visibility between root and submenu filter contexts', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Group data-testid="root-group">
                    <Menu.Item>Root Apple</Menu.Item>
                  </Menu.Group>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Group data-testid="sub-group">
                                <Menu.Item>Sub Apple</Menu.Item>
                              </Menu.Group>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'zzz' },
    })
    expect(screen.getByTestId('sub-group').hasAttribute('hidden')).toBe(true)
    expect(screen.getByTestId('root-group').hasAttribute('hidden')).toBe(false)
  })

  it('supports controlled values independently on parent and submenu FilterProviders', () => {
    const [rootVal, setRootVal] = createSignal('')
    const [subVal, setSubVal] = createSignal('')

    render(() => (
      <Menu.FilterProvider value={rootVal()} onValueChange={setRootVal}>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Root One</Menu.Item>
                  <Menu.FilterProvider value={subVal()} onValueChange={setSubVal}>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Sub One</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    setSubVal('sub')
    flush()
    expect(rootVal()).toBe('')
    expect(subVal()).toBe('sub')
    expect(screen.getByRole('menuitem', { name: 'Root One' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Sub One' })).toBeTruthy()
  })

  it('does not leak Menu.FilterProvider into a sibling Menu.Root outside it', () => {
    render(() => (
      <div>
        <Menu.FilterProvider>
          <Menu.Root defaultOpen modal={false}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="filtered-popup">
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>Filtered</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
        <Menu.Root defaultOpen modal={false}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="plain-popup">
                <Menu.Item>Plain</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ))

    expect(screen.getByTestId('filtered-popup').getAttribute('role')).toBe('dialog')
    expect(screen.getByTestId('plain-popup').getAttribute('role')).toBe('menu')
  })

  it('closes filterable submenu without clearing parent filterable menu query', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Sub Menu</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const rootInput = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Root search' })
    fireEvent.input(rootInput, { target: { value: 'sub' } })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sub Menu' }))

    const subInput = screen.getByRole('searchbox', { name: 'Sub search' })
    fireEvent.input(subInput, { target: { value: 'lea' } })
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(rootInput.value).toBe('sub')
  })

  it('resets both root and submenu filter queries when entire tree closes via leaf item click', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    fireEvent.input(screen.getByRole('searchbox', { name: 'Root search' }), {
      target: { value: 'sub' },
    })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sub' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Leaf' }))
    expect(screen.queryByRole('searchbox', { name: 'Root search' })).toBeNull()

    fireEvent.click(trigger)
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Root search' }).value).toBe('')
  })

  it('supports 3-level nesting where only middle submenu is filterable', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="l1-popup">
              <Menu.FilterProvider>
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>L1</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="l2-popup">
                        <Menu.Input aria-label="L2 search" />
                        <Menu.List>
                          <Menu.SubmenuRoot defaultOpen>
                            <Menu.SubmenuTrigger>L2</Menu.SubmenuTrigger>
                            <Menu.Portal>
                              <Menu.Positioner>
                                <Menu.Popup data-testid="l3-popup">
                                  <Menu.Item>L3 Leaf</Menu.Item>
                                </Menu.Popup>
                              </Menu.Positioner>
                            </Menu.Portal>
                          </Menu.SubmenuRoot>
                        </Menu.List>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.FilterProvider>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByTestId('l1-popup').getAttribute('role')).toBe('menu')
    expect(screen.getByTestId('l2-popup').getAttribute('role')).toBe('dialog')
    expect(screen.getByTestId('l3-popup').getAttribute('role')).toBe('menu')
  })

  it('propagates parent disabled state to filterable submenu input and clear button', () => {
    render(() => (
      <Menu.Root defaultOpen disabled>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider defaultValue="abc">
                <Menu.SubmenuRoot defaultOpen>
                  <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.Clear data-testid="sub-clear">Clear</Menu.Clear>
                        <Menu.List>
                          <Menu.Item>abc</Menu.Item>
                        </Menu.List>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.FilterProvider>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))

    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Sub search' }).disabled).toBe(
      true,
    )
    expect(screen.getByTestId<HTMLButtonElement>('sub-clear').disabled).toBe(true)
  })

  it('supports Menu.CheckboxItem inside both parent and filterable submenu independently', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.CheckboxItem>Root Check</Menu.CheckboxItem>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.CheckboxItem>Sub Check</Menu.CheckboxItem>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Sub Check' }))
    expect(
      screen.getByRole('menuitemcheckbox', { name: 'Sub Check' }).getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen.getByRole('menuitemcheckbox', { name: 'Root Check' }).getAttribute('aria-checked'),
    ).toBe('false')
  })

  it('supports Menu.RadioGroup inside both parent and filterable submenu independently', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.RadioGroup defaultValue="r1">
                    <Menu.RadioItem value="r1">Root R1</Menu.RadioItem>
                  </Menu.RadioGroup>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.RadioGroup defaultValue="s1">
                                <Menu.RadioItem value="s1">Sub S1</Menu.RadioItem>
                                <Menu.RadioItem value="s2">Sub S2</Menu.RadioItem>
                              </Menu.RadioGroup>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Sub S2' }))
    expect(screen.getByRole('menuitemradio', { name: 'Sub S2' }).getAttribute('aria-checked')).toBe(
      'true',
    )
    expect(
      screen.getByRole('menuitemradio', { name: 'Root R1' }).getAttribute('aria-checked'),
    ).toBe('true')
  })

  it('keeps filterable submenu onValueChange separate from root onValueChange', () => {
    const rootChange = vi.fn<(...args: Array<any>) => any>()
    const subChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Menu.FilterProvider onValueChange={rootChange}>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider onValueChange={subChange}>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'lea' },
    })
    expect(subChange).toHaveBeenCalledTimes(1)
    expect(rootChange).not.toHaveBeenCalled()
  })

  it('handles keyboard ArrowDown in root input without affecting submenu highlight', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item>Root One</Menu.Item>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Sub One</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Root search' }), {
      key: 'ArrowDown',
    })
    expect(
      screen.getByRole('menuitem', { name: 'Root One' }).getAttribute('data-highlighted'),
    ).toBe('')
    expect(screen.getByRole('menuitem', { name: 'Sub One' }).hasAttribute('data-highlighted')).toBe(
      false,
    )
  })

  it('handles Enter in submenu input without activating root menu items', () => {
    const rootClick = vi.fn<(...args: Array<any>) => any>()
    const subClick = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Menu.FilterProvider autoHighlight="always">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Item onClick={rootClick}>Root One</Menu.Item>
                  <Menu.FilterProvider autoHighlight="always">
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item onClick={subClick}>Sub One</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Sub search' }), { key: 'Enter' })
    expect(subClick).toHaveBeenCalledTimes(1)
    expect(rootClick).not.toHaveBeenCalled()
  })

  it('supports locale prop independently on root and submenu FilterProviders', () => {
    render(() => (
      <Menu.FilterProvider locale="en-US">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider locale="tr-TR">
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>İstanbul</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    expect(screen.getByRole('menuitem', { name: 'İstanbul' })).toBeTruthy()
  })

  it('maintains separate focus owners for root and submenu filter inputs', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Leaf</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const rootInput = screen.getByRole('searchbox', { name: 'Root search' })
    expect(document.activeElement).toBe(rootInput)

    fireEvent.click(screen.getByRole('menuitem', { name: 'Sub' }))
    const subInput = screen.getByRole('searchbox', { name: 'Sub search' })
    expect(document.activeElement).toBe(subInput)
  })

  it('hides parent Menu.Group only when all items including SubmenuTriggers in that group fail parent filter', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Root search" />
                <Menu.List>
                  <Menu.Group data-testid="grp">
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Export</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Item>PDF</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.Group>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const input = screen.getByRole('searchbox', { name: 'Root search' })
    fireEvent.input(input, { target: { value: 'exp' } })
    expect(screen.getByTestId('grp').hasAttribute('hidden')).toBe(false)

    fireEvent.input(input, { target: { value: 'zzz' } })
    expect(screen.getByTestId('grp').hasAttribute('hidden')).toBe(true)
  })

  describe('prop: onItemHighlighted', () => {
    it('fires root onItemHighlighted only for root items and not submenu items', () => {
      const rootHl = vi.fn<(...args: Array<any>) => any>()
      const subHl = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen onItemHighlighted={rootHl}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.Item>Root A</Menu.Item>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot defaultOpen onItemHighlighted={subHl}>
                        <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Sub search" />
                              <Menu.List>
                                <Menu.Item>Sub A</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Sub search' }), {
        key: 'ArrowDown',
      })
      expect(subHl).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Sub A' }),
        expect.objectContaining({ reason: 'keyboard' }),
      )
      expect(rootHl).not.toHaveBeenCalled()
    })

    it('fires root onItemHighlighted when hovering a root item in a filterable menu', () => {
      const rootHl = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen onItemHighlighted={rootHl}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.Item>Root A</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const rootA = screen.getByRole('menuitem', { name: 'Root A' })
      fireEvent.pointerMove(rootA, { pointerType: 'mouse' })
      expect(rootHl).toHaveBeenCalledWith(rootA, expect.objectContaining({ reason: 'pointer' }))
    })

    it('fires submenu onItemHighlighted when autoHighlight="always" highlights first submenu item', () => {
      const subHl = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider autoHighlight="always">
                  <Menu.SubmenuRoot defaultOpen onItemHighlighted={subHl}>
                    <Menu.SubmenuTrigger>Sub</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Sub First</Menu.Item>
                          </Menu.List>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </Menu.FilterProvider>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))

      expect(subHl).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Sub First' }),
        expect.anything(),
      )
    })

    it('clears onItemHighlighted with undefined when filtered query hides the highlighted item', () => {
      const onHl = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen onItemHighlighted={onHl}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item>Banana</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Root search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(onHl).toHaveBeenLastCalledWith(
        screen.getByRole('menuitem', { name: 'Apple' }),
        expect.anything(),
      )

      fireEvent.input(input, { target: { value: 'ban' } })
      expect(onHl).toHaveBeenLastCalledWith(undefined, expect.anything())
    })

    it('fires onItemHighlighted with label metadata when highlighting a SubmenuTrigger', () => {
      const rootHl = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen onItemHighlighted={rootHl}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Root search" />
                  <Menu.List>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger label="Export Label">Export</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Item>PDF</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Root search' }), {
        key: 'ArrowDown',
      })
      expect(rootHl).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Export' }),
        expect.objectContaining({ label: 'Export Label' }),
      )
    })
  })
})
