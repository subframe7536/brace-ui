import { render } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetWarnOnce } from '../../internals/warn-once'
import { Resizable } from '../index'

const tick = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 5)
  })

describe('<Resizable.Handle /> accessible name warning', () => {
  let warn: ReturnType<typeof vi.spyOn>
  const names = () =>
    warn.mock.calls.filter((c: Array<unknown>) => String(c[0]).includes('Resizable.Handle'))

  beforeEach(() => {
    resetWarnOnce()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => warn.mockRestore())

  it('warns once when unnamed', async () => {
    render(() => (
      <Resizable.Root>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="c">C</Resizable.Panel>
      </Resizable.Root>
    ))
    await tick()
    expect(names()).toHaveLength(1)
  })

  it('does not warn when named via aria-label', async () => {
    render(() => (
      <Resizable.Root>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle aria-label="Resize" />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via aria-labelledby', async () => {
    render(() => (
      <>
        <span id="lbl">Resize</span>
        <Resizable.Root>
          <Resizable.Panel id="a">A</Resizable.Panel>
          <Resizable.Handle aria-labelledby="lbl" />
          <Resizable.Panel id="b">B</Resizable.Panel>
        </Resizable.Root>
      </>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })
})
