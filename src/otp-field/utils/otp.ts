export { isAndroidPlatform } from '../../internals/overlay/dom'

export interface OTPValidationConfig {
  slotPattern: string
  getRootPattern: (length: number) => string
  regexp: RegExp
  inputMode: 'numeric' | 'text'
}

export type OTPValidationType = 'numeric' | 'alpha' | 'alphanumeric' | 'none'

export interface OTPInvalidReasons {
  /**
   * Whether one or more characters failed `validationType` or `normalizeValue` filtering.
   */
  patternMismatch: boolean
  /**
   * Whether the normalized input exceeded the configured OTP `length`.
   */
  tooLong: boolean
}

const OTP_VALIDATION_CONFIG: Record<Exclude<OTPValidationType, 'none'>, OTPValidationConfig> = {
  numeric: {
    slotPattern: String.raw`\d{1}`,
    getRootPattern: (length) => `\\d{${length}}`,
    regexp: /[^\d]/g,
    inputMode: 'numeric',
  },
  alpha: {
    slotPattern: '[a-zA-Z]{1}',
    getRootPattern: (length) => `[a-zA-Z]{${length}}`,
    regexp: /[^a-zA-Z]/g,
    inputMode: 'text',
  },
  alphanumeric: {
    slotPattern: '[a-zA-Z0-9]{1}',
    getRootPattern: (length) => `[a-zA-Z0-9]{${length}}`,
    regexp: /[^a-zA-Z0-9]/g,
    inputMode: 'text',
  },
}

export function getOTPValidationConfig(
  validationType: OTPValidationType,
): OTPValidationConfig | null {
  if (validationType === 'none') {
    return null
  }

  return OTP_VALIDATION_CONFIG[validationType]
}

export function stripOTPWhitespace(value: string | null | undefined): string {
  return (value ?? '').replaceAll(/\s/g, '')
}

function applyOTPValidation(value: string, validation: OTPValidationConfig | null): string {
  return validation ? value.replace(validation.regexp, '') : value
}

/**
 * Normalizes user-entered OTP text by stripping whitespace, applying validation and custom
 * normalization, and clamping the final value to the configured slot count.
 */
export function normalizeOTPValueWithDetails(
  value: string | null | undefined,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
  stripWhitespace = true,
): readonly [value: string, didRejectCharacters: boolean, invalidReasons: OTPInvalidReasons] {
  const baseValue = stripWhitespace ? stripOTPWhitespace(value) : (value ?? '')
  const validation = getOTPValidationConfig(validationType)
  let normalizedValue = applyOTPValidation(baseValue, validation)
  let patternMismatch = baseValue.length > normalizedValue.length

  if (normalizeValue) {
    const customNormalizedValue = normalizeValue(normalizedValue)
    patternMismatch ||= normalizedValue.length > customNormalizedValue.length
    normalizedValue = applyOTPValidation(customNormalizedValue, validation)
    patternMismatch ||= customNormalizedValue.length > normalizedValue.length
  }

  // Slice by Unicode code points so multi-byte characters do not split across OTP slots.
  const maxLength = length < 0 ? 0 : length
  const normalizedCharacters = Array.from(normalizedValue)
  const tooLong = normalizedCharacters.length > maxLength

  return [
    normalizedCharacters.slice(0, maxLength).join(''),
    patternMismatch || tooLong,
    { patternMismatch, tooLong },
  ]
}

export function normalizeOTPValue(
  value: string | null | undefined,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
  stripWhitespace = true,
): string {
  return normalizeOTPValueWithDetails(
    value,
    length,
    validationType,
    normalizeValue,
    stripWhitespace,
  )[0]
}

/**
 * Replaces characters starting at the provided slot index, then re-normalizes the final OTP value
 * so paste and multi-character edits stay contiguous and length-bounded.
 */
export function replaceOTPValue(
  currentValue: string,
  index: number,
  nextValue: string,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
  stripWhitespace = true,
): string {
  const normalizedValue = normalizeOTPValue(
    nextValue,
    length,
    validationType,
    normalizeValue,
    stripWhitespace,
  )
  const prefix = currentValue.slice(0, index)
  const suffix = currentValue.slice(index + normalizedValue.length)

  return normalizeOTPValue(
    `${prefix}${normalizedValue}${suffix}`,
    length,
    validationType,
    normalizeValue,
    stripWhitespace,
  )
}

export function removeOTPCharacter(currentValue: string, index: number): string {
  if (index < 0 || index >= currentValue.length) {
    return currentValue
  }

  return `${currentValue.slice(0, index)}${currentValue.slice(index + 1)}`
}
