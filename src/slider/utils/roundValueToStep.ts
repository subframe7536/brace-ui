import { getDecimalPrecision } from '../../internals/decimal'
export { getDecimalPrecision }
export function roundValueToStep(value: number, step: number, min: number): number {
  const nearest = Math.round((value - min) / step) * step + min
  return Number(nearest.toFixed(Math.max(getDecimalPrecision(step), getDecimalPrecision(min))))
}
