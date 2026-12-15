import { describe, expect, it } from 'vitest'

import { getFilter, useFilter } from './filter'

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

  it('matches locale-aware substrings without accent sensitivity', () => {
    const { contains } = getFilter({ locale: 'en-US' })

    expect(contains('Résumé', 'resume')).toBe(true)
  })

  it('supports startsWith, endsWith, empty queries, and custom itemToString', () => {
    const filter = getFilter({ locale: 'en-US' })
    const item = { id: 1, name: 'Café Latte' }
    const itemToString = (entry: typeof item) => entry.name

    expect(filter).toBe(useFilter({ locale: 'en-US' }))

    expect(filter.contains(item, '', itemToString)).toBe(true)
    expect(filter.startsWith(item, '', itemToString)).toBe(true)
    expect(filter.endsWith(item, '', itemToString)).toBe(true)

    expect(filter.contains(item, 'latte', itemToString)).toBe(true)
    expect(filter.contains(item, 'mocha', itemToString)).toBe(false)

    expect(filter.startsWith(item, 'cafe', itemToString)).toBe(true)
    expect(filter.startsWith(item, 'latte', itemToString)).toBe(false)

    expect(filter.endsWith(item, 'latte', itemToString)).toBe(true)
    expect(filter.endsWith(item, 'cafe', itemToString)).toBe(false)
    expect(filter.endsWith('ab', 'abc')).toBe(false)
  })

  it('handles ASCII fast path and falls back to Intl.Collator for numeric, case-sensitive, and locale-specific rules', () => {
    const baseFilter = getFilter({ locale: 'en-US' })
    expect(baseFilter.contains('United States Option 199', 'option 199')).toBe(true)
    expect(baseFilter.startsWith('United States', 'united')).toBe(true)
    expect(baseFilter.endsWith('United States', 'states')).toBe(true)
    expect(baseFilter.contains('United States', 'canada')).toBe(false)

    const numericFilter = getFilter({ locale: 'en-US', numeric: true })
    expect(numericFilter.contains('Item 02', '2')).toBe(true)

    const caseSensitiveFilter = getFilter({ locale: 'en-US', sensitivity: 'case' })
    expect(caseSensitiveFilter.contains('Apple', 'apple')).toBe(false)
    expect(caseSensitiveFilter.contains('Apple', 'Apple')).toBe(true)

    const trFilter = getFilter({ locale: 'tr-TR' })
    const trCollator = new Intl.Collator('tr-TR', {
      usage: 'search',
      sensitivity: 'base',
      ignorePunctuation: true,
    })
    expect(trFilter.contains('I', 'i')).toBe(trCollator.compare('I', 'i') === 0)
  })
})
