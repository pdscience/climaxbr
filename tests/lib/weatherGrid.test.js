import { describe, expect, it } from 'vitest'
import {
  buildGrid,
  normalizeGridResponse,
  sampleGrid,
  sampledWindPoints,
  temperatureColor,
  windColor
} from '../../src/lib/weatherGrid.js'

describe('funções da grade meteorológica', () => {
  it('normaliza resposta em array ou objeto', () => {
    const points = [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }]
    const array = normalizeGridResponse([
      { current: { temperature_2m: 30, wind_gusts_10m: 50 } },
      { current: { temperature_2m: 32 } }
    ], points)
    expect(array[0]).toMatchObject({ lat: 1, lon: 2, temp: 30, gust: 50 })
    expect(array[1].temp).toBe(32)

    const object = normalizeGridResponse({ current: { temperature_2m: 28 } }, [points[0]])
    expect(object[0].temp).toBe(28)
  })

  it('interpola bilinearmente dentro da grade', () => {
    const grid = {
      bounds: [[0, 0], [2, 2]],
      rows: 3,
      cols: 3,
      points: Array.from({ length: 9 }, (_, index) => ({
        temp: Math.floor(index / 3) * 10 + (index % 3)
      }))
    }
    expect(sampleGrid(grid, 1, 1, 'temp')).toBe(11)
    expect(sampleGrid(grid, 1, 0.5, 'temp')).toBe(10.5)
    expect(sampleGrid(grid, 3, 3, 'temp')).toBeNull()
  })

  it('mantém o buildGrid consistente com os pontos normalized', () => {
    const meta = buildGrid(-22.22111, -54.80556)
    const normalized = normalizeGridResponse(
      meta.points.map((_, index) => ({ current: { temperature_2m: 20 + index } })),
      meta.points
    )
    expect(sampleGrid({ ...meta, points: normalized }, meta.points[24].lat, meta.points[24].lon, 'temp')).toBe(44)
  })

  it('limita as cores de temperatura e vento', () => {
    expect(temperatureColor(-100)).toBe(temperatureColor(-10))
    expect(temperatureColor(100)).toBe(temperatureColor(40))
    expect(temperatureColor(20)).toBe('#fbbf24')
    expect(windColor(-10)).toBe(windColor(0))
    expect(windColor(1000)).toBe(windColor(80))
  })

  it('subamostra a grade de vento mantendo o centro', () => {
    const grid = buildGrid(-9.97, -67.81)
    expect(grid.points.length).toBe(49)
    const sampled = sampledWindPoints(grid)
    expect(sampled.length).toBe(17)
    const center = grid.points[24]
    expect(sampled).toContainEqual(center)
    sampled.forEach((point) => expect(grid.points).toContainEqual(point))
    const small = buildGrid(-9.97, -67.81, { points: 3 })
    expect(sampledWindPoints(small).length).toBe(9)
  })
})
