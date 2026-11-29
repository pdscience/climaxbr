import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAirQuality } from '../../src/services/airQuality.js'

function mockFetch(payload, ok = true, status = 200) {
  const fetchMock = vi.fn(async () => ({ ok, status, json: async () => payload }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fetchAirQuality', () => {
  it('normaliza qualidade do ar com chaves ausentes', async () => {
    mockFetch({ current: { time: '2026-11-28T23:00', pm2_5: 15.6, pm10: null, us_aqi: 61 } })

    const air = await fetchAirQuality(-22.22111, -54.80556)

    expect(air).toEqual({
      time: '2026-11-28T23:00',
      pm25: 15.6,
      pm10: null,
      usAqi: 61,
      source: expect.any(String),
      fetchedAt: expect.any(Number)
    })
  })

  it('devolve nulos quando a API omite as métricas', async () => {
    mockFetch({ current: { time: '2026-11-28T23:00' } })

    const air = await fetchAirQuality(-22.22111, -54.80556)

    expect(air.pm25).toBeNull()
    expect(air.pm10).toBeNull()
    expect(air.usAqi).toBeNull()
  })

  it('monta URL da Air Quality API com current e timezone', async () => {
    const fetchMock = mockFetch({ current: { time: '2026-11-28T23:00', pm2_5: 15.6, pm10: null, us_aqi: 61 } })

    await fetchAirQuality(-22.22111, -54.80556)

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://air-quality-api.open-meteo.com/v1/air-quality')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: '-22.22111',
      longitude: '-54.80556',
      current: 'pm2_5,pm10,us_aqi',
      timezone: 'auto'
    })
  })

  it('rejeita HTTP 500 com mensagem legível', async () => {
    mockFetch({}, false, 500)

    await expect(fetchAirQuality(-22.22111, -54.80556)).rejects.toThrow(/qualidade do ar.*HTTP 500/i)
  })

  it('rejeita resposta sem current com mensagem legível', async () => {
    mockFetch({})

    await expect(fetchAirQuality(-22.22111, -54.80556)).rejects.toThrow(/qualidade do ar.*incompleta/i)
  })
})
