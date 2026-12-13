import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { REASONS } from '../../internals/reasons'
import { Stepper } from '../index'
import type { StepperRootChangeEventDetails, StepperValue } from '../index'

describe('<Stepper.List /> keyboard navigation', () => {
  it('supports horizontal roving tabindex, ArrowLeft/ArrowRight, Home/End, and looping', () => {
    render(() => (
      <Stepper.Root defaultValue={0} orientation="horizontal" loopFocus>
        <Stepper.List data-testid="list">
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const list = screen.getByTestId('list')
    const t0 = screen.getByTestId('t-0')
    const t1 = screen.getByTestId('t-1')
    const t2 = screen.getByTestId('t-2')

    expect(t0.getAttribute('tabindex')).toBe('0')
    expect(t1.getAttribute('tabindex')).toBe('-1')
    expect(t2.getAttribute('tabindex')).toBe('-1')

    t0.focus()
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t1)
    expect(t1.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(list, { key: 'End' })
    expect(document.activeElement).toBe(t2)

    // Loops from last to first
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t0)

    // Loops from first to last
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(t2)

    fireEvent.keyDown(list, { key: 'Home' })
    expect(document.activeElement).toBe(t0)
  })

  it('respects loopFocus={false} and skips disabled triggers', () => {
    render(() => (
      <Stepper.Root defaultValue={0} orientation="horizontal" loopFocus={false}>
        <Stepper.List data-testid="list">
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} disabled>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const list = screen.getByTestId('list')
    const t0 = screen.getByTestId('t-0')
    const t2 = screen.getByTestId('t-2')

    t0.focus()
    // Skips disabled step 1
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t2)

    // Does not loop past the end
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t2)
  })

  it('supports vertical orientation with ArrowUp/ArrowDown', () => {
    render(() => (
      <Stepper.Root defaultValue={0} orientation="vertical">
        <Stepper.List data-testid="list">
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const list = screen.getByTestId('list')
    const t0 = screen.getByTestId('t-0')
    const t1 = screen.getByTestId('t-1')

    expect(list.getAttribute('aria-orientation')).toBe('vertical')
    t0.focus()

    // Horizontal arrows do not move focus in vertical mode
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t0)

    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(t1)

    fireEvent.keyDown(list, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(t0)
  })

  it('mirrors horizontal arrow keys in RTL via DirectionProvider', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Stepper.Root defaultValue={0} orientation="horizontal">
          <Stepper.List data-testid="list">
            <Stepper.Item value={0}>
              <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value={1}>
              <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value={2}>
              <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
        </Stepper.Root>
      </DirectionProvider>
    ))

    const list = screen.getByTestId('list')
    const t0 = screen.getByTestId('t-0')
    const t1 = screen.getByTestId('t-1')

    t0.focus()
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(t1)

    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(t0)
  })

  it('activates steps on focus with keyboard reason when navigationMode is auto', () => {
    const onValueChange =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails) => void>()

    render(() => (
      <Stepper.Root defaultValue={0} navigationMode="auto" onValueChange={onValueChange}>
        <Stepper.List data-testid="list">
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
      </Stepper.Root>
    ))

    const list = screen.getByTestId('list')
    screen.getByTestId('t-0').focus()
    fireEvent.keyDown(list, { key: 'ArrowRight' })

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toBe(1)
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.keyboard)
    expect(screen.getByText('Panel 1')).toBeTruthy()
  })
})
