import { afterEach, describe, expect, it } from 'vitest'

import { getFocusableElements } from './focus'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('getFocusableElements', () => {
  it('orders positive tabindex values before natural tab order', () => {
    document.body.innerHTML = `<div id="c"><button id="a"></button><button id="b" tabindex="2"></button><button id="d" tabindex="1"></button></div>`
    const ids = getFocusableElements(document.getElementById('c')!).map((el) => el.id)
    expect(ids).toEqual(['d', 'b', 'a'])
  })

  it('keeps descendants that override an ancestor visibility:hidden', () => {
    document.body.innerHTML = `<div id="c" style="visibility:hidden"><button id="a"></button><span style="visibility:visible"><button id="b"></button></span></div>`
    const ids = getFocusableElements(document.getElementById('c')!).map((el) => el.id)
    expect(ids).toEqual(['b'])
  })

  it('excludes descendants of display:none ancestors', () => {
    document.body.innerHTML = `<div id="c"><div style="display:none"><button id="a"></button></div><button id="b"></button></div>`
    const ids = getFocusableElements(document.getElementById('c')!).map((el) => el.id)
    expect(ids).toEqual(['b'])
  })
})
