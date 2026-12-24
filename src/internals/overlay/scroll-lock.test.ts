import { afterEach, describe, expect, it } from 'vitest'

import { acquireBodyScrollLock } from './scroll-lock'

function mockWidth(el: HTMLElement, get: () => number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, get })
}

describe('acquireBodyScrollLock', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style')
    document.body.removeAttribute('style')
    document.body.innerHTML = ''
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined })
  })

  it('compensates for the removed scrollbar and restores styles', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    document.body.style.paddingRight = '4px'
    mockWidth(document.documentElement, () =>
      document.body.style.overflow.startsWith('hidden') ? 1015 : 1000,
    )

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.body.style.paddingRight).toBe('19px')

    release()
    expect(document.documentElement.style.overflow).toBe('')
    expect(document.body.style.paddingRight).toBe('4px')
  })

  it('re-measures when the window resizes', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    let scrollbar = 15
    mockWidth(document.documentElement, () =>
      document.body.style.overflow.startsWith('hidden') ? 1000 + scrollbar : 1000,
    )

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.paddingRight).toBe('15px')

    scrollbar = 0
    const innerWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: innerWidth + 15 })
    window.dispatchEvent(new Event('resize'))
    expect(document.body.style.paddingRight).toBe('')

    release()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: innerWidth })
  })

  it('does not relock on resizes that keep the window width (mobile URL bar)', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    let scrollbar = 15
    mockWidth(document.documentElement, () =>
      document.body.style.overflow.startsWith('hidden') ? 1000 + scrollbar : 1000,
    )

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.paddingRight).toBe('15px')

    scrollbar = 0
    window.dispatchEvent(new Event('resize'))
    expect(document.body.style.paddingRight).toBe('15px')

    release()
  })

  it('skips scrollbar compensation on iOS', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    const originalPlatform = navigator.platform
    Object.defineProperty(navigator, 'platform', { configurable: true, value: 'iPhone' })
    mockWidth(document.documentElement, () =>
      document.body.style.overflow.startsWith('hidden') ? 1015 : 1000,
    )

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.body.style.paddingRight).toBe('')

    release()
    Object.defineProperty(navigator, 'platform', { configurable: true, value: originalPlatform })
  })

  it('keeps the scroll offset changed while locked on release', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    let top = 20
    Object.defineProperty(document.body, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value
      },
    })

    const release = acquireBodyScrollLock(ref)
    top = 80
    release()
    expect(top).toBe(80)
    delete (document.body as { scrollTop?: number }).scrollTop
  })

  it('restores the original offset when the lock reset it', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    let top = 20
    Object.defineProperty(document.body, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value
      },
    })

    const release = acquireBodyScrollLock(ref)
    release()
    expect(top).toBe(20)
    delete (document.body as { scrollTop?: number }).scrollTop
  })

  it('waits for an existing page lock to clear before taking over', async () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    document.body.style.overflow = 'hidden'

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.getPropertyPriority('overflow')).toBe('')

    document.body.style.overflow = ''
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.body.style.getPropertyPriority('overflow')).toBe('important')

    release()
    expect(document.body.style.overflow).toBe('')
  })

  it('identifies the scroll element again when taking over from an external lock', async () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    document.documentElement.style.overflow = 'hidden'

    const release = acquireBodyScrollLock(ref)

    document.documentElement.style.overflow = 'auto'
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.documentElement.style.getPropertyPriority('overflow')).toBe('important')
    expect(document.body.style.overflow).toBe('')

    release()
    expect(document.documentElement.style.overflow).toBe('auto')
  })

  it('waits for an external overflow:clip lock on html before taking over', async () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    document.documentElement.style.overflow = 'clip'

    const release = acquireBodyScrollLock(ref)
    expect(document.documentElement.style.getPropertyPriority('overflow')).toBe('')

    document.documentElement.style.overflow = ''
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.body.style.getPropertyPriority('overflow')).toBe('important')
    release()
  })

  it('does not restore a foreign lock when released before taking over', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    document.body.style.overflow = 'hidden'

    const release = acquireBodyScrollLock(ref)
    release()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('does not lock the page while WebKit is pinch-zoomed', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    const originalUA = navigator.userAgent
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
    })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: { scale: 2 } })

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.overflow).toBe('')
    release()
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: originalUA })
  })

  it('still locks the page when pinch-zoomed outside WebKit', () => {
    const ref = document.createElement('div')
    document.body.append(ref)
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: { scale: 2 } })

    const release = acquireBodyScrollLock(ref)
    expect(document.body.style.overflow).toBe('hidden')
    release()
  })
})
