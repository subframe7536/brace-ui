import { describe, expect, it } from 'vitest'

import { getFilter, useFilter } from './filter'

function createReferenceFilter(
  locale?: Intl.LocalesArgument,
  restOptions: Intl.CollatorOptions = {},
) {
  const collator = new Intl.Collator(locale, {
    usage: 'search',
    sensitivity: 'base',
    ignorePunctuation: true,
    ...restOptions,
  })
  return {
    contains(item: string, query: string): boolean {
      if (!query) {
        return true
      }
      for (let i = 0; i <= item.length - query.length; i += 1) {
        if (collator.compare(item.slice(i, i + query.length), query) === 0) {
          return true
        }
      }
      return false
    },
    startsWith(item: string, query: string): boolean {
      if (!query) {
        return true
      }
      return collator.compare(item.slice(0, query.length), query) === 0
    },
    endsWith(item: string, query: string): boolean {
      if (!query) {
        return true
      }
      return (
        item.length >= query.length &&
        collator.compare(item.slice(item.length - query.length), query) === 0
      )
    },
  }
}

describe('getFilter', () => {
  it('caches different locales separately', () => {
    const filter1 = getFilter({ locale: new Intl.Locale('fr-FR') })
    const filter2 = getFilter({ locale: new Intl.Locale('en-US') })

    expect(filter1).not.toBe(filter2)
  })

  it('caches equivalent locale inputs', () => {
    const filter1 = getFilter({ locale: new Intl.Locale('fr-FR') })
    const filter2 = getFilter({ locale: 'fr-FR' })

    expect(filter1).toBe(filter2)
  })

  it('exports useFilter as an alias for getFilter', () => {
    expect(useFilter).toBe(getFilter)
  })

  it('matches case- and diacritic-insensitively with contains()', () => {
    const filter = getFilter({ locale: 'en-US' })
    expect(filter.contains('Café', 'cafe')).toBe(true)
    expect(filter.contains('Hello World', 'WORLD')).toBe(true)
    expect(filter.contains('Hello', '')).toBe(true)
    expect(filter.contains('Hello', 'xyz')).toBe(false)
  })

  it('supports startsWith() and endsWith() with optional itemToString', () => {
    const filter = getFilter({ locale: 'en-US' })
    const item = { label: 'Café Latte' }
    const itemToString = (entry: { label: string }) => entry.label

    expect(filter.startsWith(item, 'cafe', itemToString)).toBe(true)
    expect(filter.startsWith(item, 'latte', itemToString)).toBe(false)
    expect(filter.startsWith(item, '', itemToString)).toBe(true)

    expect(filter.endsWith(item, 'latte', itemToString)).toBe(true)
    expect(filter.endsWith(item, 'cafe', itemToString)).toBe(false)
    expect(filter.endsWith(item, '', itemToString)).toBe(true)
  })

  it('respects custom collator options', () => {
    const filter = getFilter({ locale: 'en-US', sensitivity: 'variant' })
    const item = { label: 'Café' }
    const itemToString = (entry: { label: string }) => entry.label

    expect(filter.contains(item, 'Café', itemToString)).toBe(true)
    expect(filter.contains(item, 'cafe', itemToString)).toBe(false)
    expect(filter.startsWith(item, 'cafe', itemToString)).toBe(false)
    expect(filter.endsWith(item, 'cafe', itemToString)).toBe(false)
    expect(filter.endsWith('ab', 'abc')).toBe(false)
  })

  it('preserves Intl.Collator space-ignoring and fixed-length window semantics', () => {
    const filter = getFilter({ locale: 'en-US' })
    expect(filter.contains('a b', ' ab')).toBe(true)
    expect(filter.startsWith('a b', ' ab')).toBe(true)
    expect(filter.endsWith('a b', ' ab')).toBe(true)
    expect(filter.contains('A B', 'AB ')).toBe(true)
    expect(filter.startsWith('', ' ')).toBe(true)
    expect(filter.contains('a b', 'ab')).toBe(false)
    expect(filter.contains('United States Option 199', 'option 199')).toBe(true)
    expect(filter.contains('United States', 'canada')).toBe(false)
  })

  it('matches reference Intl.Collator differentially across locales, Unicode extensions, and options', () => {
    const locales = [
      'en-US',
      'en-US-u-kn-true',
      'en-US-u-ka-shifted',
      'en-US-u-ks-level1',
      'en-US-u-ks-level3',
      'tr-TR',
      'de-DE',
      'es-u-co-trad',
    ]
    const optionSets: Array<Intl.CollatorOptions> = [
      {},
      { ignorePunctuation: false },
      { numeric: true },
      { sensitivity: 'accent' },
      { sensitivity: 'case' },
      { sensitivity: 'variant' },
    ]
    const samples = [
      '',
      ' ',
      '  ',
      'a',
      'A',
      'I',
      'i',
      'a b',
      ' ab',
      'ab ',
      'ab',
      'A B',
      'AB ',
      '02',
      ' 2',
      '2',
      'Item 02',
      'Option 199',
      'option 199',
      'option199',
      'café',
      'a-b',
    ]

    for (const locale of locales) {
      for (const opts of optionSets) {
        const fast = getFilter({ locale, ...opts })
        const reference = createReferenceFilter(locale, opts)
        for (const item of samples) {
          for (const query of samples) {
            expect(fast.contains(item, query)).toBe(reference.contains(item, query))
            expect(fast.startsWith(item, query)).toBe(reference.startsWith(item, query))
            expect(fast.endsWith(item, query)).toBe(reference.endsWith(item, query))
          }
        }
      }
    }
  })
})
