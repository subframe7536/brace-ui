import { render } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetWarnOnce, warnOnce, warnOnceIfUnnamed } from './warn-once'

describe('warnOnce', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    resetWarnOnce()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
    vi.unstubAllEnvs()
  })

  it('warns once per message key', () => {
    warnOnce('a')
    warnOnce('a')
    warnOnce('b', 'key')
    warnOnce('c', 'key')
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledWith('brace-ui: a')
  })

  it('does not warn in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    warnOnce('a')
    expect(warn).not.toHaveBeenCalled()
  })

  it('warnOnceIfUnnamed warns after a macrotask only for unnamed elements', async () => {
    const { container } = render(() => (
      <>
        <div id="bare" />
        <div id="named" aria-label="x" />
      </>
    ))
    warnOnceIfUnnamed(container.querySelector<HTMLElement>('#named'), 'named')
    warnOnceIfUnnamed(container.querySelector<HTMLElement>('#bare'), 'bare')
    expect(warn).not.toHaveBeenCalled()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5)
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('brace-ui: bare')
  })
})
