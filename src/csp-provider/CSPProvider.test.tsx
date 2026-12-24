import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { useCSPContext } from '../internals/csp-context'
import { PasswordField } from '../password-field'
import { ScrollArea } from '../scroll-area'
import { Select } from '../select'

import { CSPProvider } from './index'

function CSPProbe(props: { testId?: string }) {
  const csp = useCSPContext()
  return (
    <span
      data-testid={props.testId ?? 'csp'}
      data-nonce={csp.nonce() ?? ''}
      data-disable-style-elements={String(csp.disableStyleElements())}
    />
  )
}

function queryDisableScrollbarStyle() {
  const styles = Array.from(document.querySelectorAll('style'))
  return (
    styles.find((element) => element.textContent?.includes('.base-ui-disable-scrollbar')) ?? null
  )
}

function queryHideNativeRevealStyle() {
  const styles = Array.from(document.querySelectorAll('style'))
  return (
    styles.find((element) => element.textContent?.includes('.base-ui-hide-native-reveal')) ?? null
  )
}

describe('<CSPProvider />', () => {
  it('provides default values outside a provider', () => {
    render(() => <CSPProbe />)

    const probe = screen.getByTestId('csp')
    expect(probe.getAttribute('data-nonce')).toBe('')
    expect(probe.getAttribute('data-disable-style-elements')).toBe('false')
  })

  it('provides reactive nonce and disableStyleElements values to descendants', () => {
    const [nonce, setNonce] = createSignal<string | undefined>('test-nonce')
    const [disabled, setDisabled] = createSignal(false)

    render(() => (
      <CSPProvider nonce={nonce()} disableStyleElements={disabled()}>
        <CSPProbe />
      </CSPProvider>
    ))

    const probe = screen.getByTestId('csp')
    expect(probe.getAttribute('data-nonce')).toBe('test-nonce')
    expect(probe.getAttribute('data-disable-style-elements')).toBe('false')

    setNonce('next-nonce')
    setDisabled(true)
    flush()

    expect(probe.getAttribute('data-nonce')).toBe('next-nonce')
    expect(probe.getAttribute('data-disable-style-elements')).toBe('true')
  })

  it('supports nested CSPProvider overrides', () => {
    render(() => (
      <CSPProvider nonce="outer-nonce">
        <CSPProbe testId="outer" />
        <CSPProvider nonce="inner-nonce" disableStyleElements>
          <CSPProbe testId="inner" />
        </CSPProvider>
      </CSPProvider>
    ))

    expect(screen.getByTestId('outer').getAttribute('data-nonce')).toBe('outer-nonce')
    expect(screen.getByTestId('outer').getAttribute('data-disable-style-elements')).toBe('false')
    expect(screen.getByTestId('inner').getAttribute('data-nonce')).toBe('inner-nonce')
    expect(screen.getByTestId('inner').getAttribute('data-disable-style-elements')).toBe('true')
  })

  it('omits ScrollArea inline style tags when disableStyleElements is true and renders them when false', () => {
    const enabled = render(() => (
      <CSPProvider disableStyleElements={false}>
        <ScrollArea.Root>
          <ScrollArea.Viewport />
        </ScrollArea.Root>
      </CSPProvider>
    ))

    expect(queryDisableScrollbarStyle()).not.toBeNull()
    enabled.unmount()
    expect(queryDisableScrollbarStyle()).toBeNull()

    render(() => (
      <CSPProvider disableStyleElements>
        <ScrollArea.Root>
          <ScrollArea.Viewport />
        </ScrollArea.Root>
      </CSPProvider>
    ))

    expect(queryDisableScrollbarStyle()).toBeNull()
  })

  it('does not render PasswordField inline style tags when disableStyleElements is true', () => {
    render(() => (
      <CSPProvider disableStyleElements>
        <PasswordField.Root>
          <PasswordField.Input />
        </PasswordField.Root>
      </CSPProvider>
    ))

    expect(document.querySelector('input')?.classList.contains('base-ui-hide-native-reveal')).toBe(
      true,
    )
    expect(queryHideNativeRevealStyle()).toBeNull()
  })

  it('applies nonce to the PasswordField inline style tag', () => {
    render(() => (
      <CSPProvider nonce="test-nonce">
        <PasswordField.Root>
          <PasswordField.Input />
        </PasswordField.Root>
      </CSPProvider>
    ))

    const style = queryHideNativeRevealStyle()
    expect(style).not.toBeNull()
    expect(style?.getAttribute('nonce')).toBe('test-nonce')
  })

  it('applies nonce to ScrollArea inline style tags', () => {
    render(() => (
      <CSPProvider nonce="scroll-nonce">
        <ScrollArea.Root>
          <ScrollArea.Viewport />
        </ScrollArea.Root>
      </CSPProvider>
    ))

    const style = queryDisableScrollbarStyle()
    expect(style).not.toBeNull()
    expect(style?.getAttribute('nonce')).toBe('scroll-nonce')
  })

  const renderSelect = (csp: { nonce?: string; disableStyleElements?: boolean }) =>
    render(() => (
      <CSPProvider {...csp}>
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </CSPProvider>
    ))

  it('does not render Select inline style tags when disableStyleElements is true', async () => {
    renderSelect({ disableStyleElements: true })
    await Promise.resolve()
    expect(queryDisableScrollbarStyle()).toBeNull()
  })

  it('applies nonce to Select inline style tags', async () => {
    renderSelect({ nonce: 'select-nonce' })
    await Promise.resolve()
    const style = queryDisableScrollbarStyle()
    expect(style).not.toBeNull()
    expect(style?.getAttribute('nonce')).toBe('select-nonce')
  })
})
