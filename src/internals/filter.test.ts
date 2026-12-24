import { describe, expect, it } from 'vitest'

import { getFilter, useFilter } from './filter'

const ALLOWLISTED_FAST_PATH_LANGUAGES = [
  'en',
  'fr',
  'de',
  'es',
  'it',
  'pt',
  'nl',
  'pl',
  'ro',
  'ru',
  'uk',
  'zh',
  'ja',
  'ko',
  'ar',
  'he',
  'hi',
  'th',
  'vi',
  'id',
  'ms',
  'el',
  'und',
] as const

const ASCII_ALNUM_CHARS = Array.from(
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
)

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

  it('respects custom collator options with custom itemToString', () => {
    const filter = getFilter({ locale: 'en-US', sensitivity: 'variant' })
    const item = { id: 1, title: 'Café' }
    const itemToString = (entry: typeof item) => entry.title

    expect(filter.contains(item, 'Café', itemToString)).toBe(true)
    expect(filter.contains(item, 'cafe', itemToString)).toBe(false)
    expect(filter.startsWith(item, 'Café', itemToString)).toBe(true)
    expect(filter.startsWith(item, 'cafe', itemToString)).toBe(false)
    expect(filter.endsWith(item, 'Café', itemToString)).toBe(true)
    expect(filter.endsWith(item, 'cafe', itemToString)).toBe(false)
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

  it('matches reference Intl.Collator for locales with ASCII equivalences (lt, fy, fi)', () => {
    const cases: Array<[string, Intl.CollatorOptions, string, string]> = [
      ['lt', { usage: 'sort', sensitivity: 'base' }, 'i', 'y'],
      ['fy', { usage: 'sort', sensitivity: 'base' }, 'i', 'y'],
      ['fi', { usage: 'search', sensitivity: 'base' }, 'v', 'w'],
    ]

    for (const [locale, opts, item, query] of cases) {
      const actual = getFilter({ locale, ...opts })
      const reference = createReferenceFilter(locale, opts)
      expect(actual.contains(item, query)).toBe(reference.contains(item, query))
      expect(actual.startsWith(item, query)).toBe(reference.startsWith(item, query))
      expect(actual.endsWith(item, query)).toBe(reference.endsWith(item, query))
    }
  })

  it('matches reference Intl.Collator across every allowlisted fast-path language', () => {
    const optionSets: Array<Intl.CollatorOptions> = [
      { usage: 'search', sensitivity: 'base', ignorePunctuation: true, numeric: false },
      { usage: 'search', sensitivity: 'base', ignorePunctuation: false, numeric: false },
      { usage: 'search', sensitivity: 'accent', ignorePunctuation: true, numeric: false },
      { usage: 'sort', sensitivity: 'base', ignorePunctuation: true, numeric: false },
      { usage: 'sort', sensitivity: 'accent', ignorePunctuation: false, numeric: false },
      { usage: 'search', sensitivity: 'base', ignorePunctuation: true, numeric: true },
    ]

    const multiCharSamples = [
      '',
      ' ',
      '  ',
      ' a',
      'a ',
      ' a ',
      'a b',
      'a  b',
      ' ab',
      'ab ',
      'ab',
      'A B',
      'AB ',
      'ch',
      'll',
      'ij',
      'dz',
      'ss',
      'ae',
      'oe',
      'ue',
      '02',
      '2',
      ' 2',
      'Item 02',
      'Item 2',
      'Option 199',
      'option 199',
      'option199',
      'a-b',
      'a.b',
      'a,b',
      'café',
    ]

    for (const locale of ALLOWLISTED_FAST_PATH_LANGUAGES) {
      for (const opts of optionSets) {
        const fast = getFilter({ locale, ...opts })
        const reference = createReferenceFilter(locale, opts)

        // Verify all ASCII letters and digits (a-z, A-Z, 0-9) against each other's case/digit counterparts
        for (const ch of ASCII_ALNUM_CHARS) {
          const lower = ch.toLowerCase()
          const upper = ch.toUpperCase()
          expect(fast.contains(ch, lower)).toBe(reference.contains(ch, lower))
          expect(fast.contains(ch, upper)).toBe(reference.contains(ch, upper))
          expect(fast.startsWith(ch, lower)).toBe(reference.startsWith(ch, lower))
          expect(fast.endsWith(ch, upper)).toBe(reference.endsWith(ch, upper))
          // Check distinct neighbor to catch unexpected ASCII equivalences (e.g. i≡y, v≡w)
          const neighbor =
            ch === 'z'
              ? 'a'
              : ch === 'Z'
                ? 'A'
                : ch === '9'
                  ? '0'
                  : String.fromCodePoint((ch.codePointAt(0) ?? 0) + 1)
          expect(fast.contains(ch, neighbor)).toBe(reference.contains(ch, neighbor))
        }

        // Verify multi-character strings, leading/trailing/repeated spaces, punctuation, and numeric
        for (const item of multiCharSamples) {
          for (const query of multiCharSamples) {
            expect(fast.contains(item, query)).toBe(reference.contains(item, query))
            expect(fast.startsWith(item, query)).toBe(reference.startsWith(item, query))
            expect(fast.endsWith(item, query)).toBe(reference.endsWith(item, query))
          }
        }
      }
    }
  }, 30_000)

  it('matches reference Intl.Collator differentially across non-allowlisted locales, collations, and Unicode extensions', () => {
    const locales = [
      'en-US',
      'en-US-u-kn-true',
      'en-US-u-ka-shifted',
      'en-US-u-ks-level1',
      'en-US-u-ks-level3',
      'tr-TR',
      'de-DE',
      'de-DE-u-co-phonebk',
      'es-u-co-trad',
      'lt',
      'fy',
      'fi',
    ]
    const optionSets: Array<Intl.CollatorOptions> = [
      {},
      { ignorePunctuation: false },
      { numeric: true },
      { usage: 'sort', sensitivity: 'base' },
      { usage: 'sort', collation: 'trad' },
      { usage: 'sort', collation: 'phonebk' },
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
      'y',
      'v',
      'w',
      'ch',
      'll',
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
  }, 30_000)
})
