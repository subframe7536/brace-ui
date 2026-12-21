import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.List />', () => {
  it('renders role="listbox", tabindex="-1", orientation, and disabled attributes', () => {
    render(() => (
      <Listbox.Root disabled orientation="horizontal">
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const list = screen.getByRole('listbox')
    expect(list.getAttribute('tabindex')).toBe('-1')
    expect(list.getAttribute('aria-orientation')).toBe('horizontal')
    expect(list.getAttribute('data-orientation')).toBe('horizontal')
    expect(list.getAttribute('aria-disabled')).toBe('true')
    expect(list.getAttribute('data-disabled')).toBe('')
  })

  it('forwards focus from the list container to the tab-stop item', () => {
    render(() => (
      <Listbox.Root defaultValue="b">
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const list = screen.getByRole('listbox')
    const options = screen.getAllByRole('option')

    fireEvent.focusIn(list)
    expect(document.activeElement).toBe(options[1])
  })
})

describe('list semantics and focus ownership', () => {
  it('defaults to vertical orientation', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List />
      </Listbox.Root>
    ))
    expect(screen.getByRole('listbox').getAttribute('aria-orientation')).toBe('vertical')
  })
  it('omits aria-multiselectable for single selection', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List />
      </Listbox.Root>
    ))
    expect(screen.getByRole('listbox').hasAttribute('aria-multiselectable')).toBe(false)
  })
  it('announces independent multiple selection', () => {
    render(() => (
      <Listbox.Root multiple>
        <Listbox.List />
      </Listbox.Root>
    ))
    expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true')
  })
  it('announces opt-in multiple selection', () => {
    render(() => (
      <Listbox.Root multiple="opt-in">
        <Listbox.List />
      </Listbox.Root>
    ))
    expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true')
  })
  it('updates disabled attributes when enabled', () => {
    const [disabled, setDisabled] = createSignal(true)
    render(() => (
      <Listbox.Root disabled={disabled()}>
        <Listbox.List />
      </Listbox.Root>
    ))
    const list = screen.getByRole('listbox')
    setDisabled(false)
    flush()
    expect(list.hasAttribute('aria-disabled')).toBe(false)
    expect(list.hasAttribute('data-disabled')).toBe(false)
  })
  it('routes typing from an embedded input to the matching item', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <input />
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Berry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    const input = screen.getByRole('textbox')
    input.focus()
    fireEvent.keyDown(input, { key: 'b' })
    expect(document.activeElement).toBe(screen.getByText('Berry'))
  })
  it('leaves typing in a portal to the external input', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <Portal>
            <input />
          </Portal>
          <Listbox.Item value="b">Berry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    const input = screen.getByRole('textbox')
    input.focus()
    expect(fireEvent.keyDown(input, { key: 'b' })).toBe(true)
    expect(document.activeElement).toBe(input)
  })
  function delayedList() {
    const [ready, setReady] = createSignal(false)
    render(() => (
      <Listbox.Root defaultValue="b">
        <Listbox.List>
          <Show when={ready()}>
            <Listbox.Item value="a">Apple</Listbox.Item>
            <Listbox.Item value="b">Berry</Listbox.Item>
          </Show>
        </Listbox.List>
        <button>After</button>
      </Listbox.Root>
    ))
    screen.getByRole('listbox').focus()
    return () => {
      setReady(true)
      flush()
    }
  }
  it('transfers focus from an empty list when options arrive', () => {
    const load = delayedList()
    load()
    expect(document.activeElement).toBe(screen.getByText('Berry'))
  })
  it('does not steal focus after leaving an empty list', () => {
    const load = delayedList()
    const after = screen.getByRole('button')
    after.focus()
    load()
    expect(document.activeElement).toBe(after)
  })
  it('forwards focus to the first available item on a pointer press in a gap', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Item value="a" disabled>
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">Berry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    const list = screen.getByRole('listbox')
    fireEvent.pointerDown(list)
    list.focus()
    fireEvent.pointerUp(list)
    expect(document.activeElement).toBe(screen.getByText('Berry'))
  })
})
