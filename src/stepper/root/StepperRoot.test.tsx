import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import {
  Stepper,
  StepperIndicatorDataAttributes,
  StepperItemDataAttributes,
  StepperRootCssVars,
  StepperRootDataAttributes,
  StepperSeparatorDataAttributes,
  StepperTriggerDataAttributes,
} from '../index'
import type { StepperRootChangeEventDetails, StepperValue } from '../index'

describe('<Stepper.Root />', () => {
  it('renders default structure, ARIA attributes, data attributes, CSS vars, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <Stepper.Root
        data-testid="root"
        ref={(el) => {
          capturedRef = el
        }}
      >
        <Stepper.List data-testid="list">
          <Stepper.Item value={0} data-testid="item-0">
            <Stepper.Trigger data-testid="trigger-0">
              <Stepper.Indicator data-testid="indicator-0">1</Stepper.Indicator>
              <Stepper.Title data-testid="title-0">Account</Stepper.Title>
              <Stepper.Description data-testid="desc-0">Create credentials</Stepper.Description>
            </Stepper.Trigger>
            <Stepper.Separator data-testid="sep-0" />
          </Stepper.Item>
          <Stepper.Item value={1} data-testid="item-1">
            <Stepper.Trigger data-testid="trigger-1">
              <Stepper.Indicator data-testid="indicator-1">2</Stepper.Indicator>
              <Stepper.Title>Profile</Stepper.Title>
            </Stepper.Trigger>
            <Stepper.Separator data-testid="sep-1" />
          </Stepper.Item>
          <Stepper.Item value={2} data-testid="item-2">
            <Stepper.Trigger data-testid="trigger-2">
              <Stepper.Indicator data-testid="indicator-2">3</Stepper.Indicator>
              <Stepper.Title>Review</Stepper.Title>
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Account Content</Stepper.Content>
        <Stepper.Content value={1}>Profile Content</Stepper.Content>
        <Stepper.Content value={2}>Review Content</Stepper.Content>
      </Stepper.Root>
    ))

    const root = screen.getByTestId('root')
    const item0 = screen.getByTestId('item-0')
    const item1 = screen.getByTestId('item-1')
    const trigger0 = screen.getByTestId('trigger-0')
    const trigger1 = screen.getByTestId('trigger-1')
    const indicator0 = screen.getByTestId('indicator-0')
    const sep0 = screen.getByTestId('sep-0')

    expect(root.tagName).toBe('DIV')
    expect(capturedRef).toBe(root)
    expect(root.id).toBeTruthy()
    expect(root.getAttribute(StepperRootDataAttributes.orientation)).toBe('horizontal')
    expect(root.hasAttribute(StepperRootDataAttributes.linear)).toBe(false)
    expect(root.hasAttribute(StepperRootDataAttributes.disabled)).toBe(false)

    expect(root.style.getPropertyValue(StepperRootCssVars.stepperIndex)).toBe('0')
    expect(root.style.getPropertyValue(StepperRootCssVars.stepperCount)).toBe('3')
    expect(root.style.getPropertyValue(StepperRootCssVars.stepperProgress)).toBe('0')

    expect(item0.getAttribute(StepperItemDataAttributes.status)).toBe('active')
    expect(item0.hasAttribute(StepperItemDataAttributes.active)).toBe(true)
    expect(item0.hasAttribute(StepperItemDataAttributes.completed)).toBe(false)
    expect(item1.getAttribute(StepperItemDataAttributes.status)).toBe('incomplete')

    expect(trigger0.getAttribute('aria-current')).toBe('step')
    expect(trigger1.getAttribute('aria-current')).toBeNull()
    expect(indicator0.getAttribute(StepperIndicatorDataAttributes.status)).toBe('active')
    expect(indicator0.hasAttribute(StepperIndicatorDataAttributes.active)).toBe(true)

    expect(sep0.getAttribute('aria-hidden')).toBe('true')
    expect(sep0.getAttribute(StepperSeparatorDataAttributes.orientation)).toBe('horizontal')
    expect(sep0.hasAttribute(StepperSeparatorDataAttributes.completed)).toBe(false)

    expect(screen.getByText('Account Content')).toBeTruthy()
    expect(screen.queryByText('Profile Content')).toBeNull()
  })

  it('applies custom id to Stepper.Root and derives deterministic child trigger/content ids', () => {
    render(() => (
      <Stepper.Root id="checkout" defaultValue="shipping" data-testid="root">
        <Stepper.List>
          <Stepper.Item value="shipping">
            <Stepper.Trigger data-testid="t-shipping">Shipping</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value="payment">
            <Stepper.Trigger id="custom-pay-trigger" data-testid="t-payment">
              Payment
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value="shipping" data-testid="c-shipping">
          Shipping Panel
        </Stepper.Content>
        <Stepper.Content value="payment" keepMounted data-testid="c-payment">
          Payment Panel
        </Stepper.Content>
      </Stepper.Root>
    ))

    const root = screen.getByTestId('root')
    const tShipping = screen.getByTestId('t-shipping')
    const cShipping = screen.getByTestId('c-shipping')
    const tPayment = screen.getByTestId('t-payment')
    const cPayment = screen.getByTestId('c-payment')

    expect(root.id).toBe('checkout')
    expect(tShipping.id).toBe('checkout-trigger-shipping')
    expect(cShipping.id).toBe('checkout-content-shipping')
    expect(tShipping.getAttribute('aria-controls')).toBe('checkout-content-shipping')
    expect(cShipping.getAttribute('aria-labelledby')).toBe('checkout-trigger-shipping')

    expect(tPayment.id).toBe('custom-pay-trigger')
    expect(cPayment.id).toBe('checkout-content-payment')
    expect(cPayment.getAttribute('aria-labelledby')).toBe('custom-pay-trigger')
  })

  it('supports uncontrolled number and string values and updates CSS vars and step statuses', () => {
    const onValueChange =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails) => void>()

    render(() => (
      <Stepper.Root data-testid="root" defaultValue="account" onValueChange={onValueChange}>
        <Stepper.List>
          <Stepper.Item value="account" data-testid="item-0">
            <Stepper.Trigger data-testid="trigger-0">
              <Stepper.Indicator data-testid="ind-0">1</Stepper.Indicator>
              <Stepper.Title>Account</Stepper.Title>
            </Stepper.Trigger>
            <Stepper.Separator data-testid="sep-0" />
          </Stepper.Item>
          <Stepper.Item value="profile" data-testid="item-1">
            <Stepper.Trigger data-testid="trigger-1">
              <Stepper.Indicator data-testid="ind-1">2</Stepper.Indicator>
              <Stepper.Title>Profile</Stepper.Title>
            </Stepper.Trigger>
            <Stepper.Separator data-testid="sep-1" />
          </Stepper.Item>
          <Stepper.Item value="review" data-testid="item-2">
            <Stepper.Trigger data-testid="trigger-2">
              <Stepper.Indicator data-testid="ind-2">3</Stepper.Indicator>
              <Stepper.Title>Review</Stepper.Title>
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value="account">Step 1</Stepper.Content>
        <Stepper.Content value="profile">Step 2</Stepper.Content>
        <Stepper.Content value="review">Step 3</Stepper.Content>
      </Stepper.Root>
    ))

    const root = screen.getByTestId('root')
    fireEvent.click(screen.getByTestId('trigger-1'))

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toBe('profile')
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)

    expect(root.style.getPropertyValue(StepperRootCssVars.stepperIndex)).toBe('1')
    expect(root.style.getPropertyValue(StepperRootCssVars.stepperProgress)).toBe('0.5')

    expect(screen.getByTestId('item-0').getAttribute(StepperItemDataAttributes.status)).toBe(
      'completed',
    )
    expect(screen.getByTestId('item-0').hasAttribute(StepperItemDataAttributes.completed)).toBe(
      true,
    )
    expect(screen.getByTestId('sep-0').hasAttribute(StepperSeparatorDataAttributes.completed)).toBe(
      true,
    )
    expect(screen.getByTestId('item-1').getAttribute(StepperItemDataAttributes.status)).toBe(
      'active',
    )
    expect(screen.getByTestId('item-2').getAttribute(StepperItemDataAttributes.status)).toBe(
      'incomplete',
    )
    expect(screen.getByText('Step 2')).toBeTruthy()

    fireEvent.click(screen.getByTestId('trigger-2'))
    expect(root.style.getPropertyValue(StepperRootCssVars.stepperIndex)).toBe('2')
    expect(root.style.getPropertyValue(StepperRootCssVars.stepperProgress)).toBe('1')
  })

  it('supports controlled value', () => {
    const [step, setStep] = createSignal<StepperValue>(0)

    render(() => (
      <Stepper.Root
        value={step()}
        onValueChange={(next) => {
          setStep(next)
        }}
      >
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Content 0</Stepper.Content>
        <Stepper.Content value={1}>Content 1</Stepper.Content>
      </Stepper.Root>
    ))

    expect(screen.getByText('Content 0')).toBeTruthy()
    fireEvent.click(screen.getByTestId('t-1'))
    expect(step()).toBe(1)
    expect(screen.getByText('Content 1')).toBeTruthy()

    setStep(0)
    flush()
    expect(screen.getByText('Content 0')).toBeTruthy()
  })

  it('enforces linear mode by blocking uncompleted future steps while allowing completed or previous steps', () => {
    const [step1Completed, setStep1Completed] = createSignal(false)

    render(() => (
      <Stepper.Root data-testid="root" defaultValue={0} linear>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} completed={step1Completed()}>
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Panel 2</Stepper.Content>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    const root = screen.getByTestId('root')
    const t0 = screen.getByTestId('t-0')
    const t1 = screen.getByTestId('t-1')
    const t2 = screen.getByTestId('t-2')

    expect(root.hasAttribute(StepperRootDataAttributes.linear)).toBe(true)
    expect(t0.getAttribute('aria-disabled')).toBeNull()
    // Next step (step 1) is immediately reachable from active step 0
    expect(t1.getAttribute('aria-disabled')).toBeNull()
    // Step 2 is blocked while intermediate step 1 is incomplete
    expect(t2.getAttribute('aria-disabled')).toBe('true')
    expect(t2.hasAttribute(StepperTriggerDataAttributes.disabled)).toBe(true)

    // Clicking blocked future step does nothing
    fireEvent.click(t2)
    expect(screen.getByText('Panel 0')).toBeTruthy()

    // Marking intermediate step 1 completed unblocks step 2
    setStep1Completed(true)
    flush()
    expect(t2.getAttribute('aria-disabled')).toBeNull()
    fireEvent.click(t1)
    expect(screen.getByText('Panel 1')).toBeTruthy()

    // Can still jump back to step 0
    fireEvent.click(t0)
    expect(screen.getByText('Panel 0')).toBeTruthy()

    // Next advances sequentially
    fireEvent.click(screen.getByTestId('next'))
    expect(screen.getByText('Panel 1')).toBeTruthy()
  })

  it('validates forward transitions synchronously, tracks invalid state, and fires onStepInvalid/onStepComplete', () => {
    let valid = false
    const onValueChange =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails) => void>()
    const onStepInvalid =
      vi.fn<
        (value: StepperValue, details: StepperRootChangeEventDetails, error?: unknown) => void
      >()
    const onStepComplete =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails, skip: boolean) => void>()
    const validateStep = vi.fn<(current: StepperValue, next: StepperValue) => boolean>(() => valid)

    render(() => (
      <Stepper.Root
        defaultValue={0}
        validateStep={validateStep}
        onValueChange={onValueChange}
        onStepInvalid={onStepInvalid}
        onStepComplete={onStepComplete}
      >
        <Stepper.List>
          <Stepper.Item value={0} data-testid="item-0">
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} data-testid="item-1">
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Previous data-testid="prev">Back</Stepper.Previous>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    const item0 = screen.getByTestId('item-0')
    const t0 = screen.getByTestId('t-0')

    // Forward transition fails validation
    fireEvent.click(screen.getByTestId('next'))
    expect(validateStep).toHaveBeenCalledWith(0, 1)
    expect(onStepInvalid).toHaveBeenCalledTimes(1)
    expect(onStepInvalid.mock.calls[0]?.[0]).toBe(0)
    expect(onStepInvalid.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
    expect(onStepInvalid.mock.calls[0]?.[2]).toBeUndefined()
    expect(onStepComplete).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(item0.hasAttribute(StepperItemDataAttributes.invalid)).toBe(true)
    expect(t0.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Panel 0')).toBeTruthy()

    // Forward transition succeeds once valid and clears invalid state
    valid = true
    fireEvent.click(screen.getByTestId('next'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toBe(1)
    expect(onStepComplete).toHaveBeenCalledTimes(1)
    expect(onStepComplete.mock.calls[0]?.[0]).toBe(0)
    expect(onStepComplete.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
    expect(onStepComplete.mock.calls[0]?.[2]).toBe(false)
    expect(item0.hasAttribute(StepperItemDataAttributes.invalid)).toBe(false)
    expect(t0.getAttribute('aria-invalid')).toBeNull()
    expect(screen.getByText('Panel 1')).toBeTruthy()

    // Moving backward skips validateStep and onStepComplete
    valid = false
    fireEvent.click(screen.getByTestId('prev'))
    expect(validateStep).toHaveBeenCalledTimes(2)
    expect(onStepComplete).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Panel 0')).toBeTruthy()
  })

  it('supports async validateStep, handles thrown/rejected errors, and ignores stale resolutions', async () => {
    let resolveFirst!: (val: boolean) => void
    let callCount = 0
    const onStepInvalid =
      vi.fn<
        (value: StepperValue, details: StepperRootChangeEventDetails, error?: unknown) => void
      >()

    const validateStep = vi.fn<(current: StepperValue, next: StepperValue) => Promise<boolean>>(
      () => {
        callCount += 1
        if (callCount === 1) {
          return new Promise<boolean>((resolve) => {
            resolveFirst = resolve
          })
        }
        if (callCount === 2) {
          return Promise.resolve(true)
        }
        return Promise.reject(new Error('Network error'))
      },
    )

    render(() => (
      <Stepper.Root defaultValue={0} validateStep={validateStep} onStepInvalid={onStepInvalid}>
        <Stepper.List>
          <Stepper.Item value={0} data-testid="item-0">
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} data-testid="item-1">
            <Stepper.Trigger data-testid="t-1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2} data-testid="item-2">
            <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Panel 2</Stepper.Content>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    // Start first async validation (pending), then immediately start second (resolves true)
    fireEvent.click(screen.getByTestId('next'))
    fireEvent.click(screen.getByTestId('next'))
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(screen.getByText('Panel 1')).toBeTruthy()

    // Stale first resolution returning false must be ignored
    resolveFirst(false)
    await Promise.resolve()
    await Promise.resolve()
    flush()
    expect(onStepInvalid).not.toHaveBeenCalled()
    expect(screen.getByText('Panel 1')).toBeTruthy()

    // Rejected promise marks step 1 invalid and forwards error to onStepInvalid
    fireEvent.click(screen.getByTestId('next'))
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(onStepInvalid).toHaveBeenCalledTimes(1)
    expect(onStepInvalid.mock.calls[0]?.[0]).toBe(1)
    expect(onStepInvalid.mock.calls[0]?.[2]).toBeInstanceOf(Error)
    expect(screen.getByTestId('item-1').hasAttribute(StepperItemDataAttributes.invalid)).toBe(true)
    expect(screen.getByText('Panel 1')).toBeTruthy()
  })

  it('supports canSkipStep and onStepComplete in linear mode and when validation fails on skippable steps', () => {
    const onStepComplete =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails, skip: boolean) => void>()
    const onStepInvalid =
      vi.fn<
        (value: StepperValue, details: StepperRootChangeEventDetails, error?: unknown) => void
      >()

    render(() => (
      <Stepper.Root
        defaultValue={0}
        linear
        canSkipStep={(step) => step === 1}
        validateStep={(current) => current !== 1}
        onStepComplete={onStepComplete}
        onStepInvalid={onStepInvalid}
      >
        <Stepper.List>
          <Stepper.Item value={0} data-testid="item-0">
            <Stepper.Trigger data-testid="t-0">Account</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} data-testid="item-1">
            <Stepper.Trigger data-testid="t-1">Optional Profile</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2} data-testid="item-2">
            <Stepper.Trigger data-testid="t-2">Review</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Panel 2</Stepper.Content>
        <Stepper.Next data-testid="next">Next</Stepper.Next>
      </Stepper.Root>
    ))

    const item0 = screen.getByTestId('item-0')
    const item1 = screen.getByTestId('item-1')
    const t2 = screen.getByTestId('t-2')

    expect(item0.hasAttribute(StepperItemDataAttributes.skippable)).toBe(false)
    expect(item1.hasAttribute(StepperItemDataAttributes.skippable)).toBe(true)
    // Step 2 is reachable from step 0 because intermediate step 1 is skippable
    expect(t2.getAttribute('aria-disabled')).toBeNull()

    // Advance to skippable step 1 (completes step 0 normally with skip=false)
    fireEvent.click(screen.getByTestId('next'))
    expect(screen.getByText('Panel 1')).toBeTruthy()
    expect(onStepComplete).toHaveBeenCalledTimes(1)
    expect(onStepComplete.mock.calls[0]?.[0]).toBe(0)
    expect(onStepComplete.mock.calls[0]?.[2]).toBe(false)
    // Now step 2 is unblocked in linear mode because step 1 is skippable
    expect(t2.getAttribute('aria-disabled')).toBeNull()

    // Advancing from step 1 fails validateStep(), but step 1 is skippable so onStepComplete fires with skip=true instead of onStepInvalid
    fireEvent.click(screen.getByTestId('next'))
    expect(onStepInvalid).not.toHaveBeenCalled()
    expect(onStepComplete).toHaveBeenCalledTimes(2)
    expect(onStepComplete.mock.calls[1]?.[0]).toBe(1)
    expect(onStepComplete.mock.calls[1]?.[1]?.reason).toBe(REASONS.triggerPress)
    expect(onStepComplete.mock.calls[1]?.[2]).toBe(true)
    expect(screen.getByText('Panel 2')).toBeTruthy()
  })

  it('fires onStepComplete for skipped intermediate steps and respects eventDetails.cancel()', () => {
    let cancelNext = true
    const onStepComplete =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails, skip: boolean) => void>()

    render(() => (
      <Stepper.Root
        defaultValue={0}
        canSkipStep={(step) => step === 1}
        onValueChange={(_next, details) => {
          if (cancelNext) {
            details.cancel()
          }
        }}
        onStepComplete={onStepComplete}
      >
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="t-1">Step 2 (Optional)</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="t-2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Panel 0</Stepper.Content>
        <Stepper.Content value={2}>Panel 2</Stepper.Content>
      </Stepper.Root>
    ))

    // Jumping over step 1 while onValueChange cancels must not fire onStepComplete
    fireEvent.click(screen.getByTestId('t-2'))
    expect(onStepComplete).not.toHaveBeenCalled()
    expect(screen.getByText('Panel 0')).toBeTruthy()

    // Allowing transition fires onStepComplete for step 0 (skip=false) and intermediate step 1 (skip=true)
    cancelNext = false
    fireEvent.click(screen.getByTestId('t-2'))
    expect(onStepComplete).toHaveBeenCalledTimes(2)
    expect(onStepComplete.mock.calls[0]?.[0]).toBe(0)
    expect(onStepComplete.mock.calls[0]?.[2]).toBe(false)
    expect(onStepComplete.mock.calls[1]?.[0]).toBe(1)
    expect(onStepComplete.mock.calls[1]?.[2]).toBe(true)
    expect(screen.getByText('Panel 2')).toBeTruthy()
  })

  it('supports completed and invalid overrides on Stepper.Item', () => {
    render(() => (
      <Stepper.Root defaultValue={1}>
        <Stepper.List>
          <Stepper.Item value={0} completed={false} invalid data-testid="item-0">
            <Stepper.Trigger data-testid="t-0">
              <Stepper.Indicator data-testid="ind-0">1</Stepper.Indicator>
            </Stepper.Trigger>
            <Stepper.Separator data-testid="sep-0" />
          </Stepper.Item>
          <Stepper.Item value={1} data-testid="item-1">
            <Stepper.Trigger data-testid="t-1">
              <Stepper.Indicator data-testid="ind-1">2</Stepper.Indicator>
            </Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2} completed data-testid="item-2">
            <Stepper.Trigger data-testid="t-2">
              <Stepper.Indicator data-testid="ind-2">3</Stepper.Indicator>
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const item0 = screen.getByTestId('item-0')
    const t0 = screen.getByTestId('t-0')
    const ind0 = screen.getByTestId('ind-0')
    const sep0 = screen.getByTestId('sep-0')
    const item2 = screen.getByTestId('item-2')

    expect(item0.getAttribute(StepperItemDataAttributes.status)).toBe('incomplete')
    expect(item0.hasAttribute(StepperItemDataAttributes.completed)).toBe(false)
    expect(item0.hasAttribute(StepperItemDataAttributes.invalid)).toBe(true)
    expect(t0.getAttribute('aria-invalid')).toBe('true')
    expect(ind0.hasAttribute(StepperIndicatorDataAttributes.invalid)).toBe(true)
    expect(sep0.hasAttribute(StepperSeparatorDataAttributes.completed)).toBe(false)

    expect(item2.getAttribute(StepperItemDataAttributes.status)).toBe('completed')
    expect(item2.hasAttribute(StepperItemDataAttributes.completed)).toBe(true)
  })

  it('blocks step transitions when eventDetails.cancel() is called in onValueChange', () => {
    let allowAdvance = false
    const onValueChange = vi.fn<
      (value: StepperValue, details: StepperRootChangeEventDetails) => void
    >((_value, details) => {
      if (!allowAdvance) {
        details.cancel()
      }
    })

    render(() => (
      <Stepper.Root defaultValue={0} onValueChange={onValueChange}>
        <Stepper.List>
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

    fireEvent.click(screen.getByTestId('t-1'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Panel 0')).toBeTruthy()
    expect(screen.queryByText('Panel 1')).toBeNull()

    allowAdvance = true
    fireEvent.click(screen.getByTestId('t-1'))
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Panel 1')).toBeTruthy()
  })

  it('skips internal trigger click handler when user calls event.preventBaseUIHandler()', () => {
    const onValueChange =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails) => void>()

    render(() => (
      <Stepper.Root defaultValue={0} onValueChange={onValueChange}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="t-0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger
              data-testid="t-1"
              onClick={(event) => {
                event.preventBaseUIHandler()
              }}
            >
              Step 2
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    fireEvent.click(screen.getByTestId('t-1'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('supports reactive render, functional class/style, and ref composition', () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    let customRef: HTMLElement | undefined

    render(() => (
      <Stepper.Root
        orientation={orientation()}
        class={(state) => `stepper-${state.orientation}`}
        style={(state) => ({ 'margin-top': state.orientation === 'vertical' ? '12px' : '4px' })}
        render={(props, state) => (
          <section {...props} data-testid="custom-root" data-count={state.count} />
        )}
        ref={(el) => {
          customRef = el
        }}
      >
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger>One</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger>Two</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const root = screen.getByTestId('custom-root')
    expect(root.tagName).toBe('SECTION')
    expect(customRef).toBe(root)
    expect(root.className).toBe('stepper-horizontal')
    expect(root.style.marginTop).toBe('4px')
    expect(root.getAttribute('data-count')).toBe('2')

    setOrientation('vertical')
    flush()
    expect(root.className).toBe('stepper-vertical')
    expect(root.style.marginTop).toBe('12px')
  })

  it('supports standalone Stepper.Separator with explicit completed prop', () => {
    render(() => (
      <Stepper.Root defaultValue={0} orientation="vertical">
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger>Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Separator data-testid="standalone-sep" completed />
          <Stepper.Item value={1}>
            <Stepper.Trigger>Step 2</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
      </Stepper.Root>
    ))

    const sep = screen.getByTestId('standalone-sep')
    expect(sep.getAttribute('aria-hidden')).toBe('true')
    expect(sep.hasAttribute(StepperSeparatorDataAttributes.completed)).toBe(true)
    expect(sep.getAttribute(StepperSeparatorDataAttributes.orientation)).toBe('vertical')
  })

  it('allows clicking the next step trigger in linear mode with async validation', async () => {
    const validateStep = vi.fn<() => Promise<boolean>>(async () => true)

    render(() => (
      <Stepper.Root defaultValue={0} linear validateStep={validateStep}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="lin-t0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="lin-t1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="lin-t2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Linear Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Linear Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Linear Panel 2</Stepper.Content>
      </Stepper.Root>
    ))

    const t1 = screen.getByTestId('lin-t1')
    const t2 = screen.getByTestId('lin-t2')
    expect(t1.getAttribute('aria-disabled')).toBeNull()
    expect(t2.getAttribute('aria-disabled')).toBe('true')

    fireEvent.click(t1)
    await Promise.resolve()
    flush()

    expect(validateStep).toHaveBeenCalledWith(0, 1)
    expect(screen.getByText('Linear Panel 1')).toBeTruthy()
    expect(t2.getAttribute('aria-disabled')).toBeNull()
  })

  it('falls back to an enabled step when the active step becomes disabled dynamically', () => {
    const [step1Disabled, setStep1Disabled] = createSignal(false)
    const onValueChange =
      vi.fn<(value: StepperValue, details: StepperRootChangeEventDetails) => void>()

    render(() => (
      <Stepper.Root defaultValue={0} onValueChange={onValueChange}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="dyn-t0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} disabled={step1Disabled()}>
            <Stepper.Trigger data-testid="dyn-t1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="dyn-t2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Dynamic Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Dynamic Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Dynamic Panel 2</Stepper.Content>
      </Stepper.Root>
    ))

    fireEvent.click(screen.getByTestId('dyn-t1'))
    expect(screen.getByText('Dynamic Panel 1')).toBeTruthy()

    setStep1Disabled(true)
    flush()

    expect(screen.getByText('Dynamic Panel 0')).toBeTruthy()
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe(0)
    expect(onValueChange.mock.calls.at(-1)?.[1]?.reason).toBe(REASONS.none)
  })

  it('falls back when linear mode and an earlier uncompleted step become active', () => {
    const [linear, setLinear] = createSignal(false)
    const [step1Disabled, setStep1Disabled] = createSignal(true)

    render(() => (
      <Stepper.Root defaultValue={0} linear={linear()}>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="lin-dyn-t0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1} disabled={step1Disabled()} completed={false}>
            <Stepper.Trigger data-testid="lin-dyn-t1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="lin-dyn-t2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>LinDyn Panel 0</Stepper.Content>
        <Stepper.Content value={1}>LinDyn Panel 1</Stepper.Content>
        <Stepper.Content value={2}>LinDyn Panel 2</Stepper.Content>
      </Stepper.Root>
    ))

    fireEvent.click(screen.getByTestId('lin-dyn-t2'))
    expect(screen.getByText('LinDyn Panel 2')).toBeTruthy()

    setLinear(true)
    setStep1Disabled(false)
    flush()

    expect(screen.getByText('LinDyn Panel 1')).toBeTruthy()
  })

  it('does not bounce back in uncontrolled linear mode when completed prop is omitted', () => {
    render(() => (
      <Stepper.Root defaultValue={0} linear>
        <Stepper.List>
          <Stepper.Item value={0}>
            <Stepper.Trigger data-testid="plain-lin-t0">Step 1</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={1}>
            <Stepper.Trigger data-testid="plain-lin-t1">Step 2</Stepper.Trigger>
          </Stepper.Item>
          <Stepper.Item value={2}>
            <Stepper.Trigger data-testid="plain-lin-t2">Step 3</Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>
        <Stepper.Content value={0}>Plain Panel 0</Stepper.Content>
        <Stepper.Content value={1}>Plain Panel 1</Stepper.Content>
        <Stepper.Content value={2}>Plain Panel 2</Stepper.Content>
      </Stepper.Root>
    ))

    fireEvent.click(screen.getByTestId('plain-lin-t1'))
    expect(screen.getByText('Plain Panel 1')).toBeTruthy()

    fireEvent.click(screen.getByTestId('plain-lin-t2'))
    expect(screen.getByText('Plain Panel 2')).toBeTruthy()
  })
})
