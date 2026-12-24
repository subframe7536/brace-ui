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

describe('getFocusableElements edge cases', () => {
  it('keeps only the first summary and includes details without a summary', () => {
    document.body.innerHTML = `<div id="c"><details id="closed"><summary id="s1"></summary><button id="hidden"></button></details><details open id="open"><summary id="s2"></summary><summary id="ignored"></summary><button id="b"></button></details><details id="bare">text</details></div>`
    const ids = getFocusableElements(document.getElementById('c')!).map((el) => el.id)
    expect(ids).toEqual(['s1', 's2', 'b', 'bare'])
  })

  it('treats details, audio, video and contenteditable with tabIndex -1 as tabbable', () => {
    document.body.innerHTML = `<div id="c"><audio controls id="a"></audio><video controls id="v"></video><div contenteditable id="e"></div></div>`
    const c = document.getElementById('c')!
    for (const el of Array.from(c.children)) {
      Object.defineProperty(el, 'tabIndex', { configurable: true, value: -1 })
    }
    Object.defineProperty(c.querySelector('#e'), 'isContentEditable', {
      configurable: true,
      value: true,
    })
    const ids = getFocusableElements(c).map((el) => el.id)
    expect(ids).toEqual(['a', 'v', 'e'])
  })

  it('excludes details, audio, video and contenteditable with an explicit tabindex="-1"', () => {
    document.body.innerHTML = `<div id="c"><details id="d" tabindex="-1">text</details><audio controls id="a" tabindex="-1"></audio><video controls id="v" tabindex="-1"></video><div contenteditable id="e" tabindex="-1"></div><button id="b"></button></div>`
    const c = document.getElementById('c')!
    Object.defineProperty(c.querySelector('#e'), 'isContentEditable', {
      configurable: true,
      value: true,
    })
    const ids = getFocusableElements(c).map((el) => el.id)
    expect(ids).toEqual(['b'])
  })

  it('excludes display: contents candidates but keeps their descendants', () => {
    document.body.innerHTML = `<div id="c"><div id="w" tabindex="0" style="display:contents"><button id="b"></button></div></div>`
    const w = document.getElementById('w')!
    Object.defineProperty(w, 'checkVisibility', { configurable: true, value: undefined })
    const ids = getFocusableElements(document.getElementById('c')!).map((el) => el.id)
    expect(ids).toEqual(['b'])
  })

  it('respects checkVisibility for display: contents candidates', () => {
    document.body.innerHTML = `<div id="c"><button id="b" style="display:contents"></button></div>`
    const b = document.getElementById('b')!
    Object.defineProperty(b, 'checkVisibility', { configurable: true, value: () => true })
    expect(getFocusableElements(document.getElementById('c')!)).toEqual([b])
    Object.defineProperty(b, 'checkVisibility', { configurable: true, value: () => false })
    expect(getFocusableElements(document.getElementById('c')!)).toEqual([])
  })
})
