import { describe, expect, it } from 'vitest'

import { containsComposed } from './dom'

describe('containsComposed', () => {
  it('matches native contains for light DOM nodes', () => {
    const parent = document.createElement('div')
    const child = document.createElement('span')
    parent.append(child)
    document.body.append(parent)

    expect(containsComposed(parent, parent)).toBe(true)
    expect(containsComposed(parent, child)).toBe(true)
    expect(containsComposed(child, parent)).toBe(false)
    parent.remove()
  })

  it('crosses shadow roots when the target lives inside one', () => {
    const host = document.createElement('div')
    const shadow = host.attachShadow({ mode: 'open' })
    const inner = document.createElement('button')
    shadow.append(inner)
    document.body.append(host)

    expect(containsComposed(host, inner)).toBe(true)
    expect(containsComposed(document.body, inner)).toBe(true)
    host.remove()
  })

  it('does not follow slot assignment from a light DOM target', () => {
    const host = document.createElement('div')
    const slotted = document.createElement('span')
    host.append(slotted)
    const shadow = host.attachShadow({ mode: 'open' })
    const wrapper = document.createElement('div')
    const slot = document.createElement('slot')
    wrapper.append(slot)
    shadow.append(wrapper)
    document.body.append(host)

    expect(containsComposed(wrapper, slotted)).toBe(false)
    host.remove()
  })
})
