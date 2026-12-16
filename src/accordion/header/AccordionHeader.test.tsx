import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Accordion, AccordionHeaderDataAttributes } from '../index'

describe('<Accordion.Header />', () => {
  it('renders an h3 element with state data attributes and forwards ref', () => {
    let capturedRef: HTMLHeadingElement | undefined

    render(() => (
      <Accordion.Root orientation="horizontal">
        <Accordion.Item value="a">
          <Accordion.Header
            data-testid="header"
            ref={(el) => {
              capturedRef = el
            }}
          >
            <Accordion.Trigger>Toggle</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Content</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const header = screen.getByTestId('header')
    expect(header.tagName).toBe('H3')
    expect(capturedRef).toBe(header)
    expect(header.hasAttribute('data-closed')).toBe(true)
    expect(header.hasAttribute(AccordionHeaderDataAttributes.open)).toBe(false)
    expect(header.hasAttribute(AccordionHeaderDataAttributes.disabled)).toBe(false)
    expect(header.getAttribute('data-orientation')).toBe('horizontal')
    expect(header.getAttribute(AccordionHeaderDataAttributes.index)).toBe('0')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(header.hasAttribute(AccordionHeaderDataAttributes.open)).toBe(true)
    expect(header.hasAttribute('data-closed')).toBe(false)
  })

  it('reflects disabled state from Accordion.Item', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item disabled>
          <Accordion.Header data-testid="header">
            <Accordion.Trigger>Disabled</Accordion.Trigger>
          </Accordion.Header>
        </Accordion.Item>
      </Accordion.Root>
    ))

    expect(screen.getByTestId('header').hasAttribute(AccordionHeaderDataAttributes.disabled)).toBe(
      true,
    )
  })

  it('supports function render prop along with functional class and style', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item value="b">
          <Accordion.Header
            class={(state) => (state.open ? 'header-open' : 'header-closed')}
            style={(state) => ({ opacity: state.open ? '1' : '0.7' })}
            render={(props, state) => (
              <h2 {...props} data-testid="fn-header" data-state-open={String(state.open)} />
            )}
          >
            <Accordion.Trigger>Second</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Body</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const fnHeader = screen.getByTestId('fn-header')
    expect(fnHeader.tagName).toBe('H2')
    expect(fnHeader.className).toBe('header-closed')
    expect(fnHeader.style.opacity).toBe('0.7')
    expect(fnHeader.getAttribute('data-state-open')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(fnHeader.className).toBe('header-open')
    expect(fnHeader.style.opacity).toBe('1')
    expect(fnHeader.getAttribute('data-state-open')).toBe('true')
  })

  it('throws when rendered outside Accordion.Item', () => {
    expect(() => render(() => <Accordion.Header />)).toThrow(
      /brace-ui: AccordionItemContext is missing/,
    )
  })
})
