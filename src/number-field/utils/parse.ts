import { shiftDecimal } from '../../internals/decimal'
import { getNumberFormatter } from '../../internals/number-format'

// Han numerals in digit order, with both zero forms first ('零' at 0, '〇' at 1), so a
// character's digit value is `max(indexOf - 1, 0)`.
const HAN_NUMERALS = '零〇一二三四五六七八九'

export const PERCENT_RE = /[%٪％﹪]/
export const PERMILLE_RE = /[‰؉]/

// Detection regexes (non-global to avoid lastIndex side effects). Arabic-Indic and Persian
// digits share one regex because both resolve to the `ar` locale heuristic.
export const ARABIC_PERSIAN_DETECT_RE = /[٠-٩۰-۹]/
export const HAN_DETECT_RE = /[零〇一二三四五六七八九]/

const ANY_NUMERAL_DETECT_RE = /[0-9٠-٩۰-۹０-９零〇一二三四五六七八九]/

// Whether the character is a digit in any numeral system the field accepts.
export function isNumeralChar(char: string) {
  return ANY_NUMERAL_DETECT_RE.test(char)
}

const SPACE_SEPARATOR_RE = /\p{Zs}/u

// Format/bidi control characters (e.g. the LRM/ALM marks RTL locales insert around exponent and
// currency signs). `parseNumber` strips these, so input validation must treat them as ignorable
// rather than rejecting the typed string. Non-global so it's safe for repeated `.test(char)`.
export const FORMAT_CONTROL_DETECT_RE = /\p{Cf}/u
const FORMAT_CONTROL_GLOBAL_RE = /\p{Cf}/gu

export const ANY_MINUS_RE = /[-−－‒–—﹣]/gu
export const ANY_PLUS_RE = /[+＋﹢]/gu
export const ANY_MINUS_DETECT_RE = /[-−－‒–—﹣]/
export const SIGN_RE = /[-−－‒–—﹣+＋﹢]/
const MINUS_SIGNS = '-−－‒–—﹣'

// The first two samples expose separators in locales that group only large numbers (ee)
// or abbreviate millions (compact de). The remaining samples cover plural labels, including
// `7 n-acra` in ga and `1,01 euro` versus `1,02 eura` in bs.

function getLocaleDetails(
  formatter: Intl.NumberFormat,
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
) {
  const symbols: Partial<Record<Intl.NumberFormatPartTypes, string>> = {}
  const labels = new Set<string>()
  const digits: Array<string> = []
  const groups = new Set<string>()
  const decimals = new Set<string>()
  let keys = '.,．，٫٬+＋﹢'

  function readParts(source: Intl.NumberFormat, sample: number, collectDigits = false) {
    let integer = ''
    for (const { type, value } of source.formatToParts(sample)) {
      symbols[type] ??= value
      if (type === 'decimal') {
        decimals.add(value)
      } else if (type === 'group') {
        groups.add(value)
      } else if (
        type === 'currency' ||
        type === 'unit' ||
        (type === 'literal' && /\p{L}/u.test(value))
      ) {
        labels.add(value.replaceAll(FORMAT_CONTROL_GLOBAL_RE, ''))
      } else if (collectDigits && type === 'integer') {
        integer += value
      }

      if (type !== 'compact') {
        keys += type === 'group' && /['’]/.test(value) ? "'’" : value
      }
    }

    if (collectDigits) {
      digits.unshift(...Array.from(integer).reverse())
    }
  }

  SAMPLE_FORMAT_NUMBERS.forEach((sample) => readParts(formatter, sample))
  PLURAL_FORM_NUMBERS.forEach((sample) => readParts(formatter, sample))
  const displayGroup = symbols.group

  // Even an ungrouped integer display accepts a grouped fractional amount. Currency can
  // have its own separators; try its format first, then the configured and native digits.
  const digitSample = 9_876_543_210.1
  if (options?.style === 'currency') {
    const { style, currency, currencyDisplay, numberingSystem } = options
    readParts(
      getNumberFormatter(locale, {
        style,
        currency,
        currencyDisplay,
        numberingSystem,
        minimumFractionDigits: 1,
        useGrouping: true,
      }),
      digitSample,
    )
  }
  if (options?.numberingSystem) {
    readParts(
      getNumberFormatter(locale, { numberingSystem: options.numberingSystem, useGrouping: true }),
      digitSample,
      true,
    )
  }

  readParts(getNumberFormatter(locale, { useGrouping: true }), digitSample, true)

  if (SPACE_SEPARATOR_RE.test(keys)) {
    keys += ' '
  }

  const unit = options?.style === 'unit' ? options.unit : undefined
  if (options?.style === 'percent' || unit === 'percent') {
    keys += '%٪％﹪'
  }
  if (options?.style === 'percent' || unit === 'permille') {
    keys += '‰؉'
  }

  // A minus in an exponent or label makes all supported minus variants typeable.
  if (ANY_MINUS_DETECT_RE.test(keys)) {
    keys += MINUS_SIGNS
  }

  return {
    ...symbols,
    decimal: symbols.decimal ?? '.',
    group: displayGroup,
    decimals: Array.from(decimals),
    groups,
    digits,
    keys,
    signedKeys: keys + MINUS_SIGNS + (options?.currencySign === 'accounting' ? '()' : ''),
    // Strip longer labels first, so a short unit like `g` can't cut into `grame`.
    labels: Array.from(labels).sort((a, b) => b.length - a.length),
  }
}

const localeDetails = new WeakMap<Intl.NumberFormat, ReturnType<typeof getLocaleDetails>>()

export function getNumberLocaleDetails(
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
) {
  const formatter = getNumberFormatter(locale, options)
  let details = localeDetails.get(formatter)
  if (!details) {
    details = getLocaleDetails(formatter, locale, options)
    localeDetails.set(formatter, details)
  }

  return details
}

// Representative values with a grouping separator and a fractional part, so that the formatter
// emits every locale-specific part (group, decimal, currency, unit, literal, exponent, …). Shared
// so the locale-detail and allowed-character derivations enumerate the same parts. Some locales
// only group from 6 digits (`11111.1` but `123,456.7` in ee), while compact notation abbreviates
// 7 digits but can still group 5 (`1,1 Mio.` but `11.111` in de), so both sizes are needed.
const SAMPLE_FORMAT_NUMBERS = [1_111_111.1, 11_111.1]

// Labels change with the plural form (`1 foot` but `2 feet`, `1 день`, `2 дня` and `5 дней`), so
// these values cover each form, including ones for 7–10 (`7 n-acra` in ga) and for the last
// fraction digit (`1,01 euro` but `1,02 eura` in bs).
const PLURAL_FORM_NUMBERS = [0, 1, 2, 3, 5, 6, 7, 11, 21, 100, 0.02, 1.01, 1.5, 1.49, 1e6]

function formatPartsOf(
  values: Array<number>,
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Array<Intl.NumberFormatPart> {
  const formatter = getNumberFormatter(locale, options)
  return values.flatMap((value) => formatter.formatToParts(value))
}

/**
 * Returns the `Intl.NumberFormat` parts of representative numbers, which surface every
 * non-numeric symbol a given locale/format renders.
 */
export function getFormatParts(
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Array<Intl.NumberFormatPart> {
  return formatPartsOf(SAMPLE_FORMAT_NUMBERS, locale, options)
}

/**
 * Returns the parts of the representative numbers and of every plural form, so each currency and
 * unit label the format can render is included.
 */
export function getAllFormatParts(
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Array<Intl.NumberFormatPart> {
  return formatPartsOf([...SAMPLE_FORMAT_NUMBERS, ...PLURAL_FORM_NUMBERS], locale, options)
}

export function getLocaleDigits(
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Array<string> {
  return Array.from(
    getNumberFormatter(locale, {
      numberingSystem: options?.numberingSystem,
      useGrouping: false,
    }).format(9_876_543_210),
  ).reverse()
}

export function parseNumber(
  formattedNumber: string,
  locale?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
) {
  // Normalize control characters and whitespace; remove bidi/format controls
  let input = formattedNumber.replaceAll(FORMAT_CONTROL_GLOBAL_RE, '').trim()

  // Heuristic locale detection
  let computedLocale = locale
  if (computedLocale === undefined) {
    if (ARABIC_PERSIAN_DETECT_RE.test(input)) {
      computedLocale = 'ar'
    } else if (HAN_DETECT_RE.test(input)) {
      computedLocale = 'zh'
    }
  }

  const {
    groups,
    decimals,
    decimal,
    group: displayGroup,
    exponentSeparator,
    labels,
    digits,
  } = getNumberLocaleDetails(computedLocale, options)

  // Normalize unicode minus/plus to ASCII, handle leading/trailing signs
  input = input.replaceAll(ANY_MINUS_RE, '-').replaceAll(ANY_PLUS_RE, '+')

  // Remove whole labels before interpreting punctuation inside them. In pt-CV the narrow
  // dollar sign can also be the decimal separator (12$50 $); keep it between digits.
  const labeledInput = input
  for (const label of labels) {
    if (label !== decimal) {
      input = input.replaceAll(label, '')
    }
  }

  // Read percent signs after stripping labels such as celsius-per-percent. Remove the sign
  // before inspecting the digits, since it can be a prefix or a suffix.
  const percent = PERCENT_RE.test(input)
  const permille = PERMILLE_RE.test(input)
  let displayPunctuation = input !== labeledInput || percent || permille
  input = input.replaceAll(/[%٪％﹪‰؉]/g, '')

  // Numeral systems to ASCII digits
  const toAsciiDigits = (text: string, readInput = false) =>
    text.replaceAll(/[\p{Nd}零〇一二三四五六七八九]/gu, (ch) => {
      const localeDigit = digits.indexOf(ch)
      const hanDigit = HAN_NUMERALS.indexOf(ch)
      if (localeDigit !== -1) {
        // Native digits come first. A digit exclusive to the configured system identifies it.
        if (readInput && localeDigit >= 10) {
          displayPunctuation = true
        }
        return String(localeDigit % 10)
      }

      if (hanDigit !== -1) {
        return String(Math.max(hanDigit - 1, 0))
      }

      // ASCII, Arabic-Indic, Persian and fullwidth digit ranges all start on a multiple of 16.
      return isNumeralChar(ch) ? String(ch.codePointAt(0)! % 16) : ch
    })

  input = toAsciiDigits(input, true)

  // The exponent separator can contain digits (`×۱۰^` in fa-IR), typed in either numeral system
  if (exponentSeparator) {
    input = input.replaceAll(toAsciiDigits(exponentSeparator), 'e')
  }

  // The opening parenthesis is enough while the user edits an accounting amount.
  if (options?.currencySign === 'accounting') {
    input = input.replace(/^\s*\(/, '-')
  }

  // Read signs after stripping labels. A trailing hyphen in a partial label (US-) or an
  // unfinished exponent (1.3e-) belongs to the text.
  let isNegative = false
  input = input.replaceAll(/^\s*[+-]\s*|(?<![\p{L}\p{M}])[+-]\s*$/gu, (sign) => {
    isNegative ||= sign.includes('-')
    return ''
  })

  // A space-grouped paste can also use a foreign decimal mark (French 1 234,56 in a US field).
  // Translate that mark before the locale's group removal can discard it.
  input = input
    .replace(/(\d\p{Zs}+\d+)[.,](?=\d+(?![\d.,]))/u, `$1${decimal}`)
    .replaceAll(/(?<=\d)\p{Zs}+(?=\d)/gu, '')

  // Use the last decimal when the clipboard and the field have different punctuation.
  // With a retained label, the display's first group may be incomplete after deletion.
  // An ungrouped display still recognizes a complete group, e.g. 12.345 € in de-DE.
  const labeledGroup =
    displayPunctuation &&
    (displayGroup && /^\s*\d+(\D+)/u.exec(input)?.[1] === displayGroup
      ? displayGroup
      : /^\s*[1-9]\d{0,2}(\D+)\d{3}(?!\d)/u.exec(input)?.[1])
  const textWithGroups = input
  const lastDecimal = Math.max(...decimals.map((mark) => textWithGroups.lastIndexOf(mark)))

  for (const separator of groups) {
    const index = textWithGroups.indexOf(separator)
    // Unless the field displays dot groups, a lone dot after every decimal mark is the decimal
    // (1,234.56 in an ungrouped de-DE field), since a group can't follow the decimal.
    const isDecimal =
      index >= 0 &&
      index === textWithGroups.lastIndexOf(separator) &&
      (index === lastDecimal ||
        (lastDecimal < index && separator === '.' && separator !== displayGroup)) &&
      (separator === decimal || separator !== labeledGroup)
    if (isDecimal) {
      // Preserve a trailing decimal after a complete US group (100,000.).
      // After a native fraction (12,50.) the period is punctuation.
      if (lastDecimal >= 0 && index > lastDecimal) {
        input = input.replace(/(,\d{3})\.\s*$/, '$1.0')
      }
      continue
    }

    let groupPattern: string | RegExp = separator
    if (SPACE_SEPARATOR_RE.test(separator)) {
      groupPattern = /\p{Zs}/gu
    } else if (/['’]/.test(separator)) {
      groupPattern = /['’]/g
    }
    input = input.replaceAll(groupPattern, '')
  }

  for (const mark of decimals) {
    input = input.replaceAll(mark, '.')
  }

  let unformatted = input
    .replaceAll(/[．٫]/g, '.') // FULLWIDTH_DECIMAL, ARABIC DECIMAL SEPARATOR (U+066B)
    .replaceAll(/[，٬]/g, '') // FULLWIDTH_GROUP, ARABIC THOUSANDS SEPARATOR
    // Drop dots left by an edited label (21,5 st.) after removing intervening symbols.
    .replaceAll(/\.(?!\d)/g, '')
    // Remove the space a prefix label leaves behind (`R$ 13,00` → ` 13.00`), which would otherwise
    // separate the sign from the digits
    .trim()

  // Mixed-locale safety: keep only the last '.' as decimal
  unformatted = unformatted.replaceAll(/\.(?=[^.]*\.)/g, '')

  // parseFloat otherwise accepts a numeric prefix before the infinity symbol.
  if (input.includes('∞')) {
    return null
  }

  let num = Number.parseFloat((isNegative ? '-' : '') + unformatted)

  if (permille) {
    num = shiftDecimal(num, -3)
  } else if (
    (options?.style !== 'unit' || options.unit !== 'percent') &&
    (percent || options?.style === 'percent')
  ) {
    num = shiftDecimal(num, -2)
  }

  return Number.isFinite(num) ? num : null
}
