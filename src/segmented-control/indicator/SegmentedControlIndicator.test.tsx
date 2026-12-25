import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { SegmentedControl } from '../index'

function mockRect(
  el: HTMLElement,
  rect: { left: number; top: number; width: number; height: number },
) {
  el.getBoundingClientRect = () => ({
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  })
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: rect.width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: rect.height })
}

describe('segmentedControl.Indicator', () => {
  it('sets CSS variables, data-visible, and activation direction when value changes', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list">
        <SegmentedControl.Indicator data-testid="indicator" />
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const group = screen.getByRole('radiogroup', { name: 'View' })
    const indicator = screen.getByTestId('indicator')
    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })

    mockRect(group, { left: 0, top: 0, width: 200, height: 40 })
    mockRect(list, { left: 4, top: 4, width: 96, height: 32 })
    mockRect(grid, { left: 100, top: 4, width: 96, height: 32 })

    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.getAttribute('data-orientation')).toBe('horizontal')
    expect(indicator.getAttribute('data-activation-direction')).toBe('none')
    expect(indicator.hasAttribute('data-visible')).toBe(true)

    fireEvent.click(grid)
    expect(indicator.getAttribute('data-activation-direction')).toBe('right')
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-left')).toBe('100px')
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-width')).toBe('96px')
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-height')).toBe('32px')

    fireEvent.click(list)
    expect(indicator.getAttribute('data-activation-direction')).toBe('left')
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-left')).toBe('4px')
  })

  it('hides indicator when nothing is checked', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View">
        <SegmentedControl.Indicator data-testid="indicator" />
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    expect(indicator.hasAttribute('data-visible')).toBe(false)
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-width')).toBe('')
  })

  it('follows hovered enabled items when followHover is true and returns on pointer leave', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list">
        <SegmentedControl.Indicator data-testid="indicator" followHover />
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board" disabled>
          Board
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const group = screen.getByRole('radiogroup', { name: 'View' })
    const indicator = screen.getByTestId('indicator')
    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })
    const board = screen.getByRole('radio', { name: 'Board' })

    mockRect(group, { left: 0, top: 0, width: 300, height: 40 })
    mockRect(list, { left: 0, top: 0, width: 100, height: 40 })
    mockRect(grid, { left: 100, top: 0, width: 100, height: 40 })
    mockRect(board, { left: 200, top: 0, width: 100, height: 40 })

    fireEvent.pointerOver(grid, { pointerType: 'mouse' })
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-left')).toBe('100px')

    // Disabled item is skipped
    fireEvent.pointerOver(board, { pointerType: 'mouse' })
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-left')).toBe('100px')

    // Leaving returns to checked item
    fireEvent.pointerLeave(group)
    expect(indicator.style.getPropertyValue('--segmented-control-indicator-left')).toBe('0px')
  })
})
