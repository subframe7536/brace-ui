import { clamp } from './helpers'

/**
 * Returns a new array of slider values where attempting to move the thumb at `index`
 * beyond its neighbours "pushes" them while respecting `minStepsBetweenValues`.
 */
export function getPushedThumbValues(
  values: ReadonlyArray<number>,
  index: number,
  nextValue: number,
  min: number,
  max: number,
  step: number,
  minStepsBetweenValues: number,
  initialValues?: ReadonlyArray<number>,
): Array<number> {
  const nextValues = values.slice()
  const minValueDifference = step * minStepsBetweenValues
  const lastIndex = nextValues.length - 1
  const baseInitialValues = initialValues ?? values

  const indexMin = min + index * minValueDifference
  const indexMax = max - (lastIndex - index) * minValueDifference
  nextValues[index] = clamp(nextValue, indexMin, indexMax)

  for (let i = index + 1; i <= lastIndex; i += 1) {
    const minAllowed = nextValues[i - 1]! + minValueDifference
    const maxAllowed = max - (lastIndex - i) * minValueDifference
    const initialValue = baseInitialValues[i]!
    const candidate = initialValue < values[i]! ? initialValue : values[i]!
    nextValues[i] = clamp(candidate, minAllowed, maxAllowed)
  }

  for (let i = index - 1; i >= 0; i -= 1) {
    const maxAllowed = nextValues[i + 1]! - minValueDifference
    const minAllowed = min + i * minValueDifference
    const initialValue = baseInitialValues[i]!
    const candidate = initialValue > values[i]! ? initialValue : values[i]!
    nextValues[i] = clamp(candidate, minAllowed, maxAllowed)
  }

  for (let i = 0; i <= lastIndex; i += 1) {
    nextValues[i] = Number(nextValues[i]!.toFixed(12))
  }

  return nextValues
}
