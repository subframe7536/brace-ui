import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('select.Value', () => {
  describe('prop: children', () => {
    it('accepts a function with a value parameter', () => {
      render(() => (
        <Select.Root defaultValue="sans">
          <Select.Trigger>
            <Select.Value>{(value) => `Font: ${String(value)}`}</Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Font: sans')
    })

    it('passes null to children function when no value is selected', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value>{(value) => (value === null ? 'Nothing' : String(value))}</Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Nothing')
    })

    it('passes object value to children function', () => {
      render(() => (
        <Select.Root defaultValue={{ id: 42, title: 'Answer' }}>
          <Select.Trigger>
            <Select.Value>
              {(value) => {
                const v = value as { id: number; title: string }
                return `${v.id}: ${v.title}`
              }}
            </Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('42: Answer')
    })

    it('reactively updates children function when controlled value changes', () => {
      const [val, setVal] = createSignal<string | null>('a')

      render(() => (
        <Select.Root value={val()}>
          <Select.Trigger>
            <Select.Value>{(value) => `Val=${String(value)}`}</Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Val=a')

      setVal('b')
      flush()
      expect(trigger.textContent).toBe('Val=b')

      setVal(null)
      flush()
      expect(trigger.textContent).toBe('Val=null')
    })

    it('overrides the text when children is a string', () => {
      render(() => (
        <Select.Root defaultValue="sans">
          <Select.Trigger>
            <Select.Value>Fixed Label</Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Fixed Label')
    })

    it('overrides the text when children is a JSX element', () => {
      render(() => (
        <Select.Root defaultValue="sans">
          <Select.Trigger>
            <Select.Value>
              <strong data-testid="fixed-jsx">Bold Label</strong>
            </Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('fixed-jsx').textContent).toBe('Bold Label')
    })

    it('takes precedence over items mapping and placeholder', () => {
      render(() => (
        <Select.Root defaultValue="sans" items={{ sans: 'Sans-serif' }}>
          <Select.Trigger>
            <Select.Value placeholder="Pick one">Custom Override</Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Custom Override')
    })
  })

  describe('prop: items (object format)', () => {
    it('displays label from items object for initial defaultValue', () => {
      render(() => (
        <Select.Root defaultValue="sans" items={{ sans: 'Sans-serif', serif: 'Serif' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Sans-serif')
    })

    it('updates label from items object when controlled value changes', () => {
      const [value, setValue] = createSignal<string | null>('sans')

      render(() => (
        <Select.Root value={value()} items={{ sans: 'Sans-serif', serif: 'Serif' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Sans-serif')

      setValue('serif')
      flush()
      expect(trigger.textContent).toBe('Serif')
    })

    it('renders JSX element label from items object', () => {
      render(() => (
        <Select.Root
          defaultValue="mono"
          items={{ mono: <strong data-testid="mono-node">Monospace</strong> }}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('mono-node').textContent).toBe('Monospace')
    })

    it('falls back to raw value when key is missing in items object', () => {
      render(() => (
        <Select.Root defaultValue="unknown" items={{ sans: 'Sans-serif' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('unknown')
    })

    it('looks up "null" key in items object when value is null', () => {
      render(() => (
        <Select.Root defaultValue={null} items={{ null: 'None selected', a: 'Alpha' }}>
          <Select.Trigger>
            <Select.Value placeholder="Placeholder" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('None selected')
    })

    it('updates display when items object changes reactively', () => {
      const [items, setItems] = createSignal<Record<string, string>>({ a: 'Alpha' })

      render(() => (
        <Select.Root defaultValue="a" items={items()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Alpha')

      setItems({ a: 'Alpha Updated' })
      flush()
      expect(trigger.textContent).toBe('Alpha Updated')
    })
  })

  describe('prop: items (array format)', () => {
    it('displays label from items array for initial value', () => {
      render(() => (
        <Select.Root
          defaultValue="a"
          items={[
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
          ]}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Alpha')
    })

    it('updates label from items array when controlled value changes', () => {
      const [value, setValue] = createSignal<string | null>('a')

      render(() => (
        <Select.Root
          value={value()}
          items={[
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
          ]}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Alpha')

      setValue('b')
      flush()
      expect(trigger.textContent).toBe('Beta')
    })

    it('renders JSX element label from items array', () => {
      render(() => (
        <Select.Root
          defaultValue="a"
          items={[{ value: 'a', label: <em data-testid="arr-jsx">Italic Alpha</em> }]}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('arr-jsx').textContent).toBe('Italic Alpha')
    })

    it('falls back to raw value when not found in items array', () => {
      render(() => (
        <Select.Root defaultValue="missing" items={[{ value: 'a', label: 'Alpha' }]}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('missing')
    })

    it('stays fresh when items array updates reactively', () => {
      const [items, setItems] = createSignal([
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
      ])

      render(() => (
        <Select.Root defaultValue="b" items={items()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Beta')

      setItems([
        { value: 'a', label: 'Alpha 2' },
        { value: 'b', label: 'Beta 2' },
      ])
      flush()
      expect(trigger.textContent).toBe('Beta 2')
    })

    it('matches null value item in items array', () => {
      render(() => (
        <Select.Root defaultValue={null} items={[{ value: null, label: 'All items' }]}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('All items')
    })

    it('matches object value in items array with isItemEqualToValue', () => {
      const items = [
        { value: { id: 1 }, label: 'First Object' },
        { value: { id: 2 }, label: 'Second Object' },
      ]

      render(() => (
        <Select.Root
          defaultValue={{ id: 2 }}
          items={items}
          isItemEqualToValue={(a, b) => a?.id === b?.id}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Second Object')
    })
  })

  describe('prop: itemToStringLabel', () => {
    it('uses custom itemToStringLabel for object value', () => {
      render(() => (
        <Select.Root
          defaultValue={{ id: 1, name: 'Custom' }}
          itemToStringLabel={(item) => item.name}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Custom')
    })

    it('falls back to label property on object value when itemToStringLabel is omitted', () => {
      render(() => (
        <Select.Root defaultValue={{ label: 'Object Label', value: 'v1' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Object Label')
    })

    it('falls back to value property on object when label property is absent', () => {
      render(() => (
        <Select.Root defaultValue={{ value: 'v1' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('v1')
    })

    it('uses itemToStringLabel for multiple object values', () => {
      render(() => (
        <Select.Root
          multiple
          defaultValue={[
            { id: 1, name: 'One' },
            { id: 2, name: 'Two' },
          ]}
          itemToStringLabel={(item) => (item as { id: number; name: string }).name}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('One, Two')
    })

    it('updates label when controlled object value changes', () => {
      const [val, setVal] = createSignal({ id: 1, name: 'One' })

      render(() => (
        <Select.Root value={val()} itemToStringLabel={(item) => item.name}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('One')

      setVal({ id: 2, name: 'Two' })
      flush()
      expect(trigger.textContent).toBe('Two')
    })
  })

  describe('prop: multiple', () => {
    it('displays comma-separated labels from items object', () => {
      const [val, setVal] = createSignal<Array<string>>(['a', 'b'])

      render(() => (
        <Select.Root
          multiple
          value={val()}
          items={{
            a: 'Alpha',
            b: 'Beta',
          }}
        >
          <Select.Trigger>
            <Select.Value placeholder="Pick many" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Alpha, Beta')

      setVal(['a'])
      flush()
      expect(trigger.textContent).toBe('Alpha')

      setVal([])
      flush()
      expect(trigger.textContent).toBe('Pick many')
    })

    it('displays comma-separated labels from items array', () => {
      render(() => (
        <Select.Root
          multiple
          defaultValue={['a', 'c']}
          items={[
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
            { value: 'c', label: 'Gamma' },
          ]}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Alpha, Gamma')
    })

    it('displays comma-separated JSX labels in multiple mode', () => {
      render(() => (
        <Select.Root
          multiple
          defaultValue={['a', 'b']}
          items={{
            a: <span data-testid="jsx-a">Alpha</span>,
            b: <span data-testid="jsx-b">Beta</span>,
          }}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('jsx-a').textContent).toBe('Alpha')
      expect(screen.getByTestId('jsx-b').textContent).toBe('Beta')
      expect(screen.getByRole('combobox').textContent).toBe('Alpha, Beta')
    })

    it('displays comma-separated raw values when no items mapping is provided', () => {
      render(() => (
        <Select.Root multiple defaultValue={['x', 'y']}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('x, y')
    })

    it('passes array of values to children function and defaults to empty array', () => {
      render(() => (
        <Select.Root multiple>
          <Select.Trigger>
            <Select.Value>
              {(value) => `Count: ${Array.isArray(value) ? value.length : -1}`}
            </Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Count: 0')
    })
  })

  describe('prop: placeholder', () => {
    it('displays string placeholder when no value is provided', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Select an option" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Select an option')
    })

    it('displays JSX placeholder when value is null', () => {
      render(() => (
        <Select.Root defaultValue={null}>
          <Select.Trigger>
            <Select.Value placeholder={<em data-testid="jsx-ph">Choose one</em>} />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('jsx-ph').textContent).toBe('Choose one')
    })

    it('prefers null item label in items over placeholder', () => {
      render(() => (
        <Select.Root defaultValue={null} items={[{ value: null, label: 'All items' }]}>
          <Select.Trigger>
            <Select.Value placeholder="Choose one" data-testid="val" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('val').textContent).toBe('All items')
      expect(screen.getByTestId('val').hasAttribute('data-placeholder')).toBe(false)
    })

    it('sets data-placeholder only while placeholder is active', () => {
      const [val, setVal] = createSignal<string | null>(null)

      render(() => (
        <Select.Root value={val()}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" data-testid="val" />
          </Select.Trigger>
        </Select.Root>
      ))

      const el = screen.getByTestId('val')
      expect(el.hasAttribute('data-placeholder')).toBe(true)

      setVal('a')
      flush()
      expect(el.hasAttribute('data-placeholder')).toBe(false)
    })
  })

  describe('styling and render prop', () => {
    it('passes value and placeholder state to class and style functions', () => {
      render(() => (
        <Select.Root defaultValue={null}>
          <Select.Trigger>
            <Select.Value
              placeholder="Pick"
              data-testid="val"
              class={(s) => (s.placeholder ? 'is-ph' : 'has-val')}
              style={(s) => ({ opacity: s.placeholder ? '0.5' : '1' })}
            />
          </Select.Trigger>
        </Select.Root>
      ))

      const el = screen.getByTestId('val')
      expect(el.className).toBe('is-ph')
      expect(el.style.opacity).toBe('0.5')
    })

    it('supports function render prop', () => {
      render(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger>
            <Select.Value
              data-testid="fn-val"
              render={(props, s) => <strong {...props} data-val={String(s.value)} />}
            />
          </Select.Trigger>
        </Select.Root>
      ))

      const fnVal = screen.getByTestId('fn-val')
      expect(fnVal.tagName).toBe('STRONG')
      expect(fnVal.getAttribute('data-val')).toBe('a')
    })

    it('forwards ref to the rendered span element', () => {
      let valueEl: HTMLSpanElement | undefined

      render(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger>
            <Select.Value data-testid="val" ref={(el) => (valueEl = el)} />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(valueEl).toBe(screen.getByTestId('val'))
    })
  })
})
