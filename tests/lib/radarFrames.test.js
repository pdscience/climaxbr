import { describe, expect, it } from 'vitest'
import { forecastMarkerPercent, isForecastFrame } from '../../src/lib/radarFrames.js'

describe('fronteira radar observado / previsão', () => {
  it('classifica quadros antes e depois do último observado', () => {
    expect(isForecastFrame(11, 12)).toBe(false)
    expect(isForecastFrame(12, 12)).toBe(true)
    expect(isForecastFrame(14, 12)).toBe(true)
  })

  it('posiciona o marcador apenas quando há previsão', () => {
    expect(forecastMarkerPercent(13, 14)).toBeCloseTo(89.285)
    expect(forecastMarkerPercent(13, 13)).toBe(null)
  })
})
