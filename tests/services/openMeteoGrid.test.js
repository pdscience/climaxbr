import { afterEach, describe, expect, it, vi } from 'vitest'
import { GRID_TTL_MS, buildGrid, fetchOpenMeteoGrid } from '../../src/services/openMeteoGrid.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('grade Open-Meteo', () => {
  it('usa TTL de 10 minutos', () => {
    expect(GRID_TTL_MS).toBe(600000)
  })

  it('gera 49 pontos ordenados de norte para sul e oeste para leste', () => {
    const grid = buildGrid(-22.22111, -54.80556)
    expect(grid.points).toHaveLength(49)
    expect(grid.rows).toBe(7)
    expect(grid.cols).toBe(7)
    expect(grid.points[0].lat).toBeGreaterThan(grid.points[48].lat)
    expect(grid.points[0].lon).toBeLessThan(grid.points[6].lon)
    expect(grid.bounds).toEqual([
      [grid.points[48].lat, grid.points[0].lon],
      [grid.points[0].lat, grid.points[6].lon]
    ])
  })

  it('multilocalização em uma única requisição', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => [
        { current: { temperature_2m: 30, wind_speed_10m: 12 } },
        { current: { temperature_2m: 31, wind_speed_10m: 14 } }
      ]
    }))
    vi.stubGlobal('fetch', fetchMock)

    const points = [{ lat: -22.2, lon: -54.8 }, { lat: -22.3, lon: -54.9 }]
    const result = await fetchOpenMeteoGrid(points)

    expect(result).toHaveLength(2)
    expect(result[0].temp).toBe(30)
    expect(result[1].wind).toBe(14)
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.searchParams.get('latitude')).toBe('-22.20000,-22.30000')
    expect(url.searchParams.get('longitude')).toBe('-54.80000,-54.90000')
  })

  it('rejeita grade sem coordenadas válidas', async () => {
    await expect(fetchOpenMeteoGrid([])).rejects.toThrow(/válidas/)
  })
})
