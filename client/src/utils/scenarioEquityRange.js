// The scenario's equity knob: the profile's equity in the middle, the same
// distance down and up. The distance is the smaller of the equity itself
// (not below 0) and what is left to the price (not above it). With no
// equity, or equity equal to the price, there is one way to go: 0 to the price.
export function scenarioEquityRange(equity, price) {
  const base = Math.max(0, Number(equity) || 0)
  const top = Math.max(0, Number(price) || 0)
  const span = Math.min(base, top - base)
  return span > 0
    ? { min: base - span, max: base + span }
    : { min: 0, max: top }
}

// The equity the scenario uses: the profile's equity plus the change, kept in the range
export function scenarioEquityValue(equity, change, price) {
  const { min, max } = scenarioEquityRange(equity, price)
  return Math.min(max, Math.max(min, (Number(equity) || 0) + (Number(change) || 0)))
}
