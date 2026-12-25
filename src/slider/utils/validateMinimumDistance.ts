import { getDecimalPrecision } from '../../internals/decimal'

export function validateMinimumDistance(
  values: number | ReadonlyArray<number>,
  step: number,
  minStepsBetweenValues: number,
): boolean {
  if (!Array.isArray(values)) {
    return true
  }

  const rawMinDistance = step * minStepsBetweenValues
  const stepPrecision = getDecimalPrecision(step)
  const minDistance =
    step > 0 && Number.isFinite(step)
      ? Number(rawMinDistance.toFixed(Math.min(stepPrecision, 100)))
      : rawMinDistance
  const normalizeDiff = minDistance > 0 && stepPrecision <= 12

  for (let i = 0; i < values.length - 1; i += 1) {
    const diff = Math.abs(values[i]! - values[i + 1]!)
    const distance = normalizeDiff ? Number(diff.toFixed(12)) : diff
    if (!(distance >= minDistance)) {
      return false
    }
  }
  return true
}
