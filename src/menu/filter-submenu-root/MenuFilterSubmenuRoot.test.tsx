import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.FilterProvider /> + <Menu.SubmenuRoot />', () => {
  it('filters items inside a filterable submenu without affecting parent menu items', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Parent Action</Menu.Item>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Languages</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Search languages" />
                        <Menu.List>
                          <Menu.Item>TypeScript</Menu.Item>
                          <Menu.Item>Rust</Menu.Item>
                          <Menu.Item>Python</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'Languages' }))
    const input = screen.getByRole('searchbox', { name: 'Search languages' })
    fireEvent.input(input, { target: { value: 'rust' } })

    expect(screen.getByRole('menuitem', { name: 'Rust' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'TypeScript' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Parent Action' })).toBeTruthy()
  })

  it('focuses the submenu filter input when the submenu opens', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>One</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Sub search' }))
  })

  it('resets submenu query when submenu closes and reopens', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Alpha</Menu.Item>
                          <Menu.Item>Beta</Menu.Item>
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

    const trigger = screen.getByRole('menuitem', { name: 'More' })
    fireEvent.click(trigger)
    const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Sub search' })
    fireEvent.input(input, { target: { value: 'alp' } })
    expect(screen.queryByRole('menuitem', { name: 'Beta' })).toBeNull()

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(trigger)
    const reopenedInput = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Sub search' })
    expect(reopenedInput.value).toBe('')
    expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeTruthy()
  })

  it('navigates filtered submenu items with ArrowDown and activates with Enter', () => {
    const onSelect = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Apple</Menu.Item>
                          <Menu.Item onClick={onSelect}>Banana</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    const input = screen.getByRole('searchbox', { name: 'Sub search' })
    fireEvent.input(input, { target: { value: 'ban' } })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Banana' }).getAttribute('data-highlighted')).toBe(
      '',
    )
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes only the filterable submenu on ArrowLeft when query is empty', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Parent</Menu.Item>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Sub item</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    const input = screen.getByRole('searchbox', { name: 'Sub search' })
    fireEvent.keyDown(input, { key: 'ArrowLeft' })

    expect(screen.queryByRole('searchbox', { name: 'Sub search' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Parent' })).toBeTruthy()
  })

  it('shows Menu.Empty inside filterable submenu when no submenu items match', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.Empty>No submenu matches</Menu.Empty>
                        <Menu.List>
                          <Menu.Item>Alpha</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'zzz' },
    })
    expect(screen.getByRole('status').textContent).toBe('No submenu matches')
  })

  it('supports Menu.Clear inside filterable submenu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.Clear data-testid="sub-clear">Clear</Menu.Clear>
                        <Menu.List>
                          <Menu.Item>Alpha</Menu.Item>
                          <Menu.Item>Beta</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    expect(screen.queryByTestId('sub-clear')).toBeNull()

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'alp' },
    })
    fireEvent.click(screen.getByTestId('sub-clear'))
    expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeTruthy()
  })

  it('supports independent filter providers on both root menu and submenu', () => {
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
                      <Menu.SubmenuTrigger>More Tools</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Sub search" />
                            <Menu.List>
                              <Menu.Item>Hammer</Menu.Item>
                              <Menu.Item>Wrench</Menu.Item>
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
      target: { value: 'more' },
    })
    expect(screen.queryByRole('menuitem', { name: 'Root One' })).toBeNull()
    fireEvent.click(screen.getByRole('menuitem', { name: 'More Tools' }))

    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'wren' },
    })
    expect(screen.getByRole('menuitem', { name: 'Wrench' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Hammer' })).toBeNull()
  })

  it('renders submenu popup with role="dialog" when wrapped in Menu.FilterProvider', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="sub-popup">
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Item</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    expect(screen.getByTestId('sub-popup').getAttribute('role')).toBe('dialog')
  })

  it('supports autoHighlight inside a filterable submenu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider autoHighlight>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Apple</Menu.Item>
                          <Menu.Item>Apricot</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
      target: { value: 'apr' },
    })
    expect(screen.getByRole('menuitem', { name: 'Apricot' }).getAttribute('data-highlighted')).toBe(
      '',
    )
  })

  it('closes both submenu and parent on Escape when closeParentOnEsc is true on filterable submenu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Parent</Menu.Item>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot closeParentOnEsc>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Sub search" />
                        <Menu.List>
                          <Menu.Item>Sub</Menu.Item>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menuitem', { name: 'Parent' })).toBeNull()
  })

  it('supports filtering CheckboxItems inside a filterable submenu', () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.FilterProvider>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Columns</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Input aria-label="Filter columns" />
                        <Menu.List>
                          <Menu.CheckboxItem>Name</Menu.CheckboxItem>
                          <Menu.CheckboxItem>Email</Menu.CheckboxItem>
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

    fireEvent.click(screen.getByRole('menuitem', { name: 'Columns' }))
    fireEvent.input(screen.getByRole('searchbox', { name: 'Filter columns' }), {
      target: { value: 'ema' },
    })
    expect(screen.getByRole('menuitemcheckbox', { name: 'Email' })).toBeTruthy()
    expect(screen.queryByRole('menuitemcheckbox', { name: 'Name' })).toBeNull()
  })

  describe('prop: filter', () => {
    it('supports a custom filter predicate function on submenu FilterProvider', () => {
      const startsWithFilter = (text: string, q: string) =>
        text.toLowerCase().startsWith(q.toLowerCase())

      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider filter={startsWithFilter}>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Apple</Menu.Item>
                            <Menu.Item>Pineapple</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
        target: { value: 'app' },
      })
      expect(screen.getByRole('menuitem', { name: 'Apple' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Pineapple' })).toBeNull()
    })

    it('disables built-in filtering when filter={null} on submenu FilterProvider', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider filter={null}>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Alpha</Menu.Item>
                            <Menu.Item>Beta</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
        target: { value: 'nomatch' },
      })
      expect(screen.getByRole('menuitem', { name: 'Alpha' })).toBeTruthy()
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeTruthy()
    })

    it('supports custom filter receiving locale-insensitive matching', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider filter={(item, q) => item.includes(q)}>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>CaseSensitive</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
        target: { value: 'casesensitive' },
      })
      expect(screen.queryByRole('menuitem', { name: 'CaseSensitive' })).toBeNull()
    })
  })

  describe('prop: value', () => {
    it('supports controlled value and onValueChange on submenu FilterProvider', () => {
      const [val, setVal] = createSignal('')
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider value={val()} onValueChange={setVal}>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Alpha</Menu.Item>
                            <Menu.Item>Beta</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      setVal('bet')
      flush()
      expect(screen.queryByRole('menuitem', { name: 'Alpha' })).toBeNull()
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeTruthy()
    })

    it('updates controlled value when user types into submenu Menu.Input', () => {
      const [val, setVal] = createSignal('')
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider value={val()} onValueChange={setVal}>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Alpha</Menu.Item>
                            <Menu.Item>Beta</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
        target: { value: 'alp' },
      })
      expect(val()).toBe('alp')
      expect(screen.getByRole('menuitem', { name: 'Alpha' })).toBeTruthy()
      expect(screen.queryByRole('menuitem', { name: 'Beta' })).toBeNull()
    })

    it('respects controlled value when onValueChange cancels the update', () => {
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.FilterProvider
                  defaultValue=""
                  onValueChange={(_, details) => {
                    details.cancel()
                  }}
                >
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Input aria-label="Sub search" />
                          <Menu.List>
                            <Menu.Item>Alpha</Menu.Item>
                            <Menu.Item>Beta</Menu.Item>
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

      fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Sub search' }), {
        target: { value: 'alp' },
      })
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeTruthy()
    })
  })
})
