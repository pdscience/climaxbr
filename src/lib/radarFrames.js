export function isForecastFrame(index, pastCount) {
  return Number(index) >= Number(pastCount)
}

export function forecastMarkerPercent(pastCount, frameCount) {
  if (!(frameCount > pastCount)) return null
  return ((pastCount - 0.5) / frameCount) * 100
}
