import { render } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { resetWarnOnce } from '../../internals/warn-once'
import { Rating } from '../index'

const tick = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 5)
  })

function Items() {
  return (
    <>
      <Rating.Item index={0} />
      <Rating.Item index={1} />
    </>
  )
}

describe('<Rating.Control /> accessible name warning', () => {
  let warn: ReturnType<typeof vi.spyOn>
  const names = () =>
    warn.mock.calls.filter((c: Array<unknown>) => String(c[0]).includes('Rating radiogroup'))

  beforeEach(() => {
    resetWarnOnce()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => warn.mockRestore())

  it('warns once when unnamed', async () => {
    render(() => (
      <>
        <Rating.Root count={2}>
          <Rating.Control>
            <Items />
          </Rating.Control>
        </Rating.Root>
        <Rating.Root count={2}>
          <Rating.Control>
            <Items />
          </Rating.Control>
        </Rating.Root>
      </>
    ))
    await tick()
    expect(names()).toHaveLength(1)
  })

  it('does not warn when named via aria-label', async () => {
    render(() => (
      <Rating.Root count={2}>
        <Rating.Control aria-label="Rating">
          <Items />
        </Rating.Control>
      </Rating.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via aria-labelledby', async () => {
    render(() => (
      <>
        <span id="lbl">Rating</span>
        <Rating.Root count={2}>
          <Rating.Control aria-labelledby="lbl">
            <Items />
          </Rating.Control>
        </Rating.Root>
      </>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via Rating.Label', async () => {
    render(() => (
      <Rating.Root count={2}>
        <Rating.Label>Rating</Rating.Label>
        <Rating.Control>
          <Items />
        </Rating.Control>
      </Rating.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via Field.Label', async () => {
    render(() => (
      <Field.Root>
        <Field.Label>Rating</Field.Label>
        <Rating.Root count={2}>
          <Rating.Control>
            <Items />
          </Rating.Control>
        </Rating.Root>
      </Field.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })

  it('does not warn when named via Fieldset.Legend', async () => {
    render(() => (
      <Fieldset.Root>
        <Fieldset.Legend>Rating</Fieldset.Legend>
        <Rating.Root count={2}>
          <Rating.Control>
            <Items />
          </Rating.Control>
        </Rating.Root>
      </Fieldset.Root>
    ))
    await tick()
    expect(names()).toHaveLength(0)
  })
})
