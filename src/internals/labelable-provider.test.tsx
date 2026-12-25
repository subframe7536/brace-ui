import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createEffect, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import {
  LabelableProvider,
  useAriaLabelledBy,
  useLabel,
  useLabelableContext,
  useLabelableId,
} from './labelable-provider'

describe('labelable-provider', () => {
  describe('default and explicit control IDs', () => {
    it('associates a native label and control via the provider default id', () => {
      function FieldSample() {
        const labelProps = useLabel({ native: true })
        const controlId = useLabelableId()
        const ctx = useLabelableContext()

        return (
          <>
            <label {...labelProps}>Username</label>
            <input id={controlId()} aria-labelledby={ctx.labelId()} />
          </>
        )
      }

      render(() => (
        <LabelableProvider>
          <FieldSample />
        </LabelableProvider>
      ))

      const label = screen.getByText<HTMLLabelElement>('Username')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      expect(input.id).toBeTruthy()
      expect(label.htmlFor).toBe(input.id)
      expect(label.id).toBeTruthy()
      expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    })

    it('uses an explicit control id and reacts to dynamic id updates', () => {
      const [id, setId] = createSignal<string | null | undefined>('email-input')

      function FieldSample() {
        const labelProps = useLabel({ native: true })
        const controlId = useLabelableId({ id })

        return (
          <>
            <label {...labelProps}>Email</label>
            <input id={controlId()} />
          </>
        )
      }

      render(() => (
        <LabelableProvider>
          <FieldSample />
        </LabelableProvider>
      ))

      const label = screen.getByText<HTMLLabelElement>('Email')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      expect(input.id).toBe('email-input')
      expect(label.htmlFor).toBe('email-input')

      setId('updated-email')
      flush()

      expect(input.id).toBe('updated-email')
      expect(label.htmlFor).toBe('updated-email')

      // Passing null suppresses `for` while keeping a valid string `id` on the control.
      setId(null)
      flush()

      expect(label.getAttribute('for')).toBeNull()
      expect(input.id).toBeTruthy()

      // Clearing back to undefined falls back to a synchronized generated id.
      setId(undefined)
      flush()

      expect(input.id).toBeTruthy()
      expect(label.htmlFor).toBe(input.id)
    })

    it('ignores registration when useLabelableId is disabled or outside a provider', () => {
      const [enabled, setEnabled] = createSignal(false)

      function InsideProvider() {
        const labelProps = useLabel({ native: true })
        const controlId = useLabelableId({ id: 'disabled-id', enabled })
        return (
          <>
            <label {...labelProps}>Scoped</label>
            <input id={controlId()} />
          </>
        )
      }

      render(() => (
        <LabelableProvider>
          <InsideProvider />
        </LabelableProvider>
      ))

      const label = screen.getByText<HTMLLabelElement>('Scoped')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      expect(input.id).toBe('disabled-id')
      expect(label.htmlFor).not.toBe('disabled-id')

      setEnabled(true)
      flush()

      expect(label.htmlFor).toBe('disabled-id')
    })

    it('generates a standalone id when used outside LabelableProvider', () => {
      function StandaloneControl() {
        const controlId = useLabelableId()
        return <input id={controlId()} />
      }

      render(() => <StandaloneControl />)
      const input = screen.getByRole<HTMLInputElement>('textbox')
      expect(input.id).toBeTruthy()
    })
  })

  describe('useAriaLabelledBy and message descriptions', () => {
    it('resolves explicit aria-labelledby, aria-label precedence, and wrapping/sibling label fallback', () => {
      const [explicit, setExplicit] = createSignal<string | undefined>(undefined)
      const [ariaLabel, setAriaLabel] = createSignal<string | undefined>(undefined)
      const [sourceEl, setSourceEl] = createSignal<HTMLElement | null>(null)

      function WrappingControl() {
        const labelledBy = useAriaLabelledBy(
          explicit,
          undefined,
          sourceEl,
          true,
          'custom-ctrl',
          ariaLabel,
        )

        return (
          <label data-testid="wrap-label">
            Wrapping Label
            <span
              ref={(el) => setSourceEl(el)}
              role="switch"
              aria-checked="false"
              aria-labelledby={labelledBy()}
            />
          </label>
        )
      }

      render(() => <WrappingControl />)

      const label = screen.getByTestId('wrap-label')
      const control = screen.getByRole('switch')

      expect(label.id).toBe('custom-ctrl-label')
      expect(control.getAttribute('aria-labelledby')).toBe('custom-ctrl-label')

      // Non-blank aria-label suppresses implicit/fallback aria-labelledby.
      setAriaLabel('Direct name')
      flush()
      expect(control.getAttribute('aria-labelledby')).toBeNull()

      // Explicit aria-labelledby wins even when aria-label is set.
      setExplicit('explicit-id')
      flush()
      expect(control.getAttribute('aria-labelledby')).toBe('explicit-id')
    })

    it('merges parent, local, and external aria-describedby ids without duplicates', () => {
      function InnerDescription() {
        const ctx = useLabelableContext()
        return (
          <input
            aria-describedby={ctx.getAriaDescribedBy('external-id shared-id')}
            data-testid="desc-input"
          />
        )
      }

      function ChildSetup() {
        const childCtx = useLabelableContext()
        createEffect(
          () => true,
          () => {
            childCtx.setMessageIds(['child-msg', 'shared-id'])
          },
        )
        return <InnerDescription />
      }

      function ParentSetup() {
        const parentCtx = useLabelableContext()
        createEffect(
          () => true,
          () => {
            parentCtx.setMessageIds(['parent-msg', 'shared-id'])
          },
        )

        return (
          <LabelableProvider>
            <ChildSetup />
          </LabelableProvider>
        )
      }

      render(() => (
        <LabelableProvider>
          <ParentSetup />
        </LabelableProvider>
      ))

      const input = screen.getByTestId('desc-input')
      expect(input.getAttribute('aria-describedby')).toBe(
        'external-id shared-id parent-msg child-msg',
      )
    })
  })

  describe('useLabel focus, cleanup, and multi-instance isolation', () => {
    it('focuses the target control when clicking a non-native label and supports custom focusControl', () => {
      const customFocus = vi.fn<(...args: Array<any>) => any>()

      function NonNativeSample() {
        const labelProps = useLabel({ native: false })
        const controlId = useLabelableId({ id: 'non-native-target' })
        return (
          <>
            <span {...labelProps}>Click me</span>
            <button id={controlId()} type="button">
              Target
            </button>
          </>
        )
      }

      function CustomFocusSample() {
        const labelProps = useLabel({
          native: false,
          fallbackControlId: 'fallback-ctrl',
          focusControl: customFocus,
        })
        return <span {...labelProps}>Custom</span>
      }

      render(() => (
        <>
          <LabelableProvider>
            <NonNativeSample />
          </LabelableProvider>
          <CustomFocusSample />
        </>
      ))

      const nonNativeLabel = screen.getByText('Click me')
      const targetButton = screen.getByRole('button', { name: 'Target' })
      expect(nonNativeLabel.getAttribute('for')).toBeNull()

      fireEvent.click(nonNativeLabel)
      expect(document.activeElement).toBe(targetButton)

      fireEvent.click(screen.getByText('Custom'))
      expect(customFocus).toHaveBeenCalledTimes(1)
      expect(customFocus.mock.calls[0]?.[1]).toBe('fallback-ctrl')
    })

    it('cleans up labelId on unmount without clobbering a newer mounted label', () => {
      const [showFirst, setShowFirst] = createSignal(true)
      const [showSecond, setShowSecond] = createSignal(false)

      function LabelPart(props: { id: string; text: string }) {
        const labelProps = useLabel({ id: () => props.id, native: true })
        return <label {...labelProps}>{props.text}</label>
      }

      function Control() {
        const ctx = useLabelableContext()
        return <input aria-labelledby={ctx.labelId()} />
      }

      render(() => (
        <LabelableProvider>
          <Show when={showFirst()}>
            <LabelPart id="first-label" text="First" />
          </Show>
          <Show when={showSecond()}>
            <LabelPart id="second-label" text="Second" />
          </Show>
          <Control />
        </LabelableProvider>
      ))

      const input = screen.getByRole('textbox')
      expect(input.getAttribute('aria-labelledby')).toBe('first-label')

      // Mount second label before unmounting first: unmounting first must not clear second.
      setShowSecond(true)
      flush()
      expect(input.getAttribute('aria-labelledby')).toBe('second-label')

      setShowFirst(false)
      flush()
      expect(input.getAttribute('aria-labelledby')).toBe('second-label')

      // Unmounting the active label clears aria-labelledby.
      setShowSecond(false)
      flush()
      expect(input.getAttribute('aria-labelledby')).toBeNull()
    })

    it('isolates multiple sibling LabelableProvider instances', () => {
      function Pair(props: { name: string }) {
        const labelProps = useLabel({ native: true })
        const controlId = useLabelableId()
        return (
          <>
            <label {...labelProps}>{props.name}</label>
            <input id={controlId()} data-testid={`input-${props.name}`} />
          </>
        )
      }

      render(() => (
        <>
          <LabelableProvider>
            <Pair name="A" />
          </LabelableProvider>
          <LabelableProvider>
            <Pair name="B" />
          </LabelableProvider>
        </>
      ))

      const labelA = screen.getByText<HTMLLabelElement>('A')
      const labelB = screen.getByText<HTMLLabelElement>('B')
      const inputA = screen.getByTestId<HTMLInputElement>('input-A')
      const inputB = screen.getByTestId<HTMLInputElement>('input-B')

      expect(labelA.htmlFor).toBe(inputA.id)
      expect(labelB.htmlFor).toBe(inputB.id)
      expect(inputA.id).not.toBe(inputB.id)
    })
  })
})
