import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Accordion, AccordionHeaderDataAttributes, AccordionItemDataAttributes } from '../index'

describe('<Accordion.Item />', () => {
  it('assigns sequential data-index values and reflects open/closed state', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item data-testid="item-0">
          <Accordion.Header data-testid="header-0">
            <Accordion.Trigger>First</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Content 1</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item data-testid="item-1">
          <Accordion.Header data-testid="header-1">
            <Accordion.Trigger>Second</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Content 2</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const item0 = screen.getByTestId('item-0')
    const item1 = screen.getByTestId('item-1')
    const header0 = screen.getByTestId('header-0')

    expect(item0.getAttribute(AccordionItemDataAttributes.index)).toBe('0')
    expect(item1.getAttribute(AccordionItemDataAttributes.index)).toBe('1')
    expect(header0.getAttribute(AccordionHeaderDataAttributes.index)).toBe('0')
    expect(item0.hasAttribute('data-closed')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'First' }))

    expect(item0.hasAttribute(AccordionItemDataAttributes.open)).toBe(true)
    expect(header0.hasAttribute(AccordionHeaderDataAttributes.open)).toBe(true)
  })

  it('calls item onOpenChange and supports canceling open transition', () => {
    const onItemOpenChange = vi.fn<(...args: Array<any>) => any>()
    const onRootValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Accordion.Root onValueChange={onRootValueChange}>
        <Accordion.Item
          value="a"
          onOpenChange={(nextOpen, details) => {
            onItemOpenChange(nextOpen, details)
            details.cancel()
          }}
        >
          <Accordion.Header>
            <Accordion.Trigger>Toggle A</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Content A</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Toggle A' }))

    expect(onItemOpenChange).toHaveBeenCalledTimes(1)
    expect(onItemOpenChange.mock.calls[0]?.[0]).toBe(true)
    expect(onRootValueChange).not.toHaveBeenCalled()
    expect(screen.queryByText('Content A')).toBeNull()
  })

  it('supports reactive render prop on item', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item
          value="a"
          render={(props, state) => (
            <section {...props} data-testid="custom-item" data-is-open={String(state.open)} />
          )}
        >
          <Accordion.Header>
            <Accordion.Trigger>Toggle A</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Content A</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const item = screen.getByTestId('custom-item')
    expect(item.tagName).toBe('SECTION')
    expect(item.getAttribute('data-is-open')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle A' }))
    expect(item.getAttribute('data-is-open')).toBe('true')
  })

  it('throws when rendered outside Accordion.Root', () => {
    expect(() => render(() => <Accordion.Item />)).toThrow(
      /brace-ui: AccordionRootContext is missing/,
    )
  })
})
