import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Stepper, StepperNextDataAttributes, StepperPreviousDataAttributes } from '../index'
import type { StepperRootChangeEventDetails, StepperValue } from '../index'

describe('<Stepper.Previous /> & <Stepper.Next />', () => {
  it('navigates between steps, auto-disables at boundaries, and skips disabled steps', () => {
    render(() => (
      <Stepper.Root defaultValue={0}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger>Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} disabled>
            <Stepper.Trigger>Step 2 (Disabled)</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger>Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Panel 2</Stepper.Content>
        <Stepper.Previous data-testid="prev">Back</Stepper.Previous>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    const prev = screen.getByTestId<HTMLButtonElement>('prev')
    const next = screen.getByTestId<HTMLButtonElement>('next')

    expect(prev.disabled).toBe(true)
    expect(prev.hasAttribute(StepperPreviousDataAttributes.disabled)).toBe(true)
    expect(next.disabled).toBe(false)

    // Skips disabled step 1 and lands on step 2
    fireEvent.click(next)
    expect(screen.getByText('Panel 2')).toBeTruthy()
    expect(prev.disabled).toBe(false)
    expect(next.disabled).toBe(true)
    expect(next.hasAttribute(StepperNextDataAttributes.disabled)).toBe(true)

    // Going back skips disabled step 1 and returns to step 0
    fireEvent.click(prev)
    expect(screen.getByText('Panel 0')).toBeTruthy()
    expect(prev.disabled).toBe(true)
    expect(next.disabled).toBe(false)
  })

  it('disables both buttons when Stepper.Root is disabled', () => {
    render(() => (
      <Stepper.Root defaultValue={1} disabled>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger>Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger>Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger>Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Previous data-testid="prev">Back</Stepper.Previous>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    expect(screen.getByTestId<HTMLButtonElement>('prev').disabled).toBe(true)
    expect(screen.getByTestId<HTMLButtonElement>('next').disabled).toBe(true)
  })

  it('respects eventDetails.cancel() and event.preventBaseUIHandler()', () => {
    const onValueChange = vi.fn<
      (value: StepperValue, details: StepperRootChangeEventDetails) => void
    >((_value, details) => {
      details.cancel()
    })

    render(() => (
      <Stepper.Root defaultValue={0} onValueChange={onValueChange}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger>Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger>Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
        <Stepper.Next
          data-testid="next-prevented"
          onClick={(event) => {
            event.preventBaseUIHandler()
          }}
        >
          Next Prevented
        </Stepper.Next>
      </Stepper.Root>
    ))

    fireEvent.click(screen.getByTestId('next-prevented'))
    expect(onValueChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('next'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
    expect(screen.getByText('Panel 0')).toBeTruthy()
  })
})
