/** Estimate release speed from recent movement, excluding any initial hold. */
export function createDragSamples() {
  const points: Array<{ x: number; t: number }> = []
  function add(x: number, t: number) {
    while (points.length > 1 && points[1]!.t < t - 80) {
      points.shift()
    }
    points.push({ x, t })
  }
  return {
    start(x: number, t: number) {
      points.length = 0
      add(x, t)
    },
    add,
    velocity(t: number) {
      const last = points.at(-1)
      if (!last || t - last.t > 80) {
        return 0
      }
      const first = points.find((point) => point.t >= t - 80) ?? last
      const from = first === last ? (points.at(-2) ?? last) : first
      return (last.x - from.x) / Math.max(16, Math.min(80, t - from.t))
    },
  }
}

/** Analytic critically damped spring in milliseconds. */
export function springPosition(start: number, end: number, speed: number, ms: number) {
  const d = start - end
  const w = 0.024
  return end + (d + (speed + w * d) * ms) * Math.exp(-w * ms)
}
