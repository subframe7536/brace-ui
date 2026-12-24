import { render } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { resetWarnOnce } from '../../internals/warn-once'
import { Slider } from '../index'

const tick = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 5)
  })

describe('<Slider.Thumb /> accessible name warning', () => {
  let warn: ReturnType<typeof vi.spyOn>
  const names = () =>
    warn.mock.calls.filter((c: Array<unknown>) => String(c[0]).includes('Slider.Thumb'))

  beforeEach(() => {
    resetWarnOnce()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => warn.mockRestore())

  it('warns once when unnamed', async () => {
    render(() => (
      <Slider.Root defaultValue={[20, 80]}>
        <Slider.Control>
          <Slider.Thumb index={0} />
          <Slider.Thumb index={1} />
        </Slider.Control>
      </Slider.Root>
    ))
    await tick()
    expect(names()).toHaveLength(1)
  })

  it('does not warn when named via aria-label', async () => {
    render(() => (
      <Slider.Root defaultValue={20}>
        <Slider.Control>
          <Slider.Thumb aria-label="Volume" />
        </Slider.Control>
      </Slider.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via getAriaLabel', async () => {
    render(() => (
      <Slider.Root defaultValue={[20, 80]}>
        <Slider.Control>
          <Slider.Thumb index={0} getAriaLabel={() => 'Min'} />
          <Slider.Thumb index={1} getAriaLabel={() => 'Max'} />
        </Slider.Control>
      </Slider.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via aria-labelledby', async () => {
    render(() => (
      <>
        <span id="lbl">Volume</span>
        <Slider.Root defaultValue={20}>
          <Slider.Control>
            <Slider.Thumb aria-labelledby="lbl" />
          </Slider.Control>
        </Slider.Root>
      </>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via Slider.Label', async () => {
    render(() => (
      <Slider.Root defaultValue={20}>
        <Slider.Label>Volume</Slider.Label>
        <Slider.Control>
          <Slider.Thumb />
        </Slider.Control>
      </Slider.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via Field.Label', async () => {
    render(() => (
      <Field.Root>
        <Field.Label>Volume</Field.Label>
        <Slider.Root defaultValue={20}>
          <Slider.Control>
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      </Field.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })
})
