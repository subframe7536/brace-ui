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
    window.dispatchEvent(new Event('resize'))
    expect(document.body.style.paddingRight).toBe('')

    release()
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
})
