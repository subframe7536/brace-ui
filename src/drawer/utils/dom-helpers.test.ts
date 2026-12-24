import { afterEach, describe, expect, it } from 'vitest'

import { closestComposed, findScrollableAncestor, getElementAtPoint } from './swipe-dismiss'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('closestComposed', () => {
  it('returns null for a missing target', () => {
    expect(closestComposed(null, 'label')).toBeNull()
  })

  it('matches the target itself and light DOM ancestors', () => {
    document.body.innerHTML = '<label id="l"><span><b id="b"></b></span></label>'
    expect(closestComposed(document.getElementById('b'), 'label')).toBe(
      document.getElementById('l'),
    )
    expect(closestComposed(document.getElementById('l'), 'label')).toBe(
      document.getElementById('l'),
    )
  })

  it('crosses shadow roots', () => {
    const label = document.createElement('label')
    const host = document.createElement('div')
    const shadow = host.attachShadow({ mode: 'open' })
    const inner = document.createElement('span')
    shadow.append(inner)
    label.append(host)
    document.body.append(label)
    expect(closestComposed(inner, 'label')).toBe(label)
  })

  it('walks through the assigned slot before the light DOM parent', () => {
    const host = document.createElement('div')
    const slotted = document.createElement('span')
    host.append(slotted)
    const shadow = host.attachShadow({ mode: 'open' })
    const wrapper = document.createElement('section')
    const slot = document.createElement('slot')
    wrapper.append(slot)
    shadow.append(wrapper)
    document.body.append(host)

    expect(closestComposed(slotted, 'section')).toBe(wrapper)
  })
})

describe('getElementAtPoint', () => {
  it('returns null when the root cannot hit-test or is missing', () => {
    expect(getElementAtPoint(null, 0, 0)).toBeNull()
    expect(getElementAtPoint(document.createElement('div'), 0, 0)).toBeNull()
  })

  it('delegates to elementFromPoint', () => {
    const target = document.createElement('div')
    const root = { elementFromPoint: () => target } as unknown as Document
    expect(getElementAtPoint(root, 1, 2)).toBe(target)
  })
})

describe('findScrollableAncestor', () => {
  function setup(overflowY: string) {
    const boundary = document.createElement('div')
    const scroller = document.createElement('div')
    const child = document.createElement('div')
    scroller.style.overflowY = overflowY
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 300 })
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 100 })
    scroller.append(child)
    boundary.append(scroller)
    document.body.append(boundary)
    return { boundary, scroller, child }
  }

  it('accepts auto and scroll overflow like upstream', () => {
    for (const value of ['auto', 'scroll']) {
      const { boundary, scroller, child } = setup(value)
      expect(findScrollableAncestor(child, boundary, 'vertical')).toBe(scroller)
      boundary.remove()
    }
  })

  it('does not treat other overflow values as scrollable', () => {
    for (const value of ['hidden', 'visible', 'clip']) {
      const { boundary, child } = setup(value)
      expect(findScrollableAncestor(child, boundary, 'vertical')).toBeNull()
      boundary.remove()
    }
  })

  it('does not return html or body when the target is outside the boundary', () => {
    const html = document.documentElement
    for (const el of [html, document.body]) {
      el.style.overflowY = 'auto'
      Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 900 })
      Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 })
    }
    const boundary = document.createElement('div')
    const outside = document.createElement('div')
    document.body.append(boundary, outside)
    try {
      expect(findScrollableAncestor(outside, boundary, 'vertical')).toBeNull()
      expect(findScrollableAncestor(document.body, boundary, 'vertical')).toBeNull()
    } finally {
      for (const el of [html, document.body]) {
        el.style.overflowY = ''
        Reflect.deleteProperty(el, 'scrollHeight')
        Reflect.deleteProperty(el, 'clientHeight')
      }
    }
  })
})
