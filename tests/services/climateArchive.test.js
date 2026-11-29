import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchClimateAnomaly } from '../../src/services/climateArchive.js'

function mockFetch(payload, ok = true, status = 200) {
  const fetchMock = vi.fn(async () => ({ ok, status, json: async () => payload }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const temperatureMax = [
  20, 20, 20, 20, 20, 20, 20, 20, 20, 20,
  20, 20, 20, 20, 20, 20, 20, 20, 20, 20,
  20, 20, 20, 20, 20, 20, 20, 20, 20, 50
]

const precipitation = [
  0, 0, 0.5, 0, 2, 0, 0, 0.5, 1, 0,
  0, 0, 3.5, 0, 0, 0.5, 0, 0, 0, 1,
  0, 0, 0, 2.5, 0, 0, 0.5, 0, 0, 0
]

const archivePayload = {
  daily: {
    time: [
      '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05',
      '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09', '2026-11-10',
      '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15',
      '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20',
      '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25',
      '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'
    ],
    temperature_2m_max: temperatureMax,
    precipitation_sum: precipitation
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fetchClimateAnomaly', () => {
  it('calcula anomalia, precipitação acumulada e dias secos com 30 dias', async () => {
    mockFetch(archivePayload)

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-01')

    expect(anomaly).toEqual({
      tempAnomaly: 29,
      accumulatedPrecip: 12,
      dryDays: 25,
      meanTemp: 21,
      fetchedAt: expect.any(Number)
    })
  })

  it('monta URL da Archive API com 30 datas inclusivas, de date-30 a date-1', async () => {
    const fetchMock = mockFetch(archivePayload)

    await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-01')

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://archive-api.open-meteo.com/v1/archive')
    const params = Object.fromEntries(url.searchParams)
    expect(params).toEqual({
      latitude: '-22.22111',
      longitude: '-54.80556',
      start_date: '2026-11-01',
      end_date: '2026-11-30',
      daily: 'temperature_2m_max,precipitation_sum',
      timezone: 'auto'
    })
    expect(archivePayload.daily.time).toHaveLength(30)
    expect(archivePayload.daily.time[0]).toBe(params.start_date)
    expect(archivePayload.daily.time[29]).toBe(params.end_date)
  })

  it('preserva nulos quando a API omite valores diários', async () => {
    mockFetch({ daily: { time: ['2026-11-28', '2026-11-29'], temperature_2m_max: [30, null], precipitation_sum: [null, 2] } })

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-11-30')

    expect(anomaly.tempAnomaly).toBeNull()
    expect(anomaly.accumulatedPrecip).toBe(2)
    expect(anomaly.dryDays).toBe(0)
    expect(anomaly.meanTemp).toBe(30)
  })

  it('devolve anomalia nula quando a última máxima não é numérica', async () => {
    mockFetch({ daily: { time: ['2026-11-29', '2026-11-30', '2026-12-01'], temperature_2m_max: [30, 28, 'abc'], precipitation_sum: [0, 1, 0] } })

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-02')

    expect(anomaly.meanTemp).toBe(29)
    expect(anomaly.tempAnomaly).toBeNull()
  })

  it('devolve anomalia nula quando a última máxima é string vazia', async () => {
    mockFetch({ daily: { time: ['2026-11-29', '2026-11-30', '2026-12-01'], temperature_2m_max: [30, 28, ''], precipitation_sum: [0, 1, 0] } })

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-02')

    expect(anomaly.meanTemp).toBe(29)
    expect(anomaly.tempAnomaly).toBeNull()
  })

  it('devolve dryDays e accumulatedPrecip nulos quando a precipitação diária está vazia', async () => {
    mockFetch({ daily: { time: ['2026-11-29', '2026-11-30'], temperature_2m_max: [30, 31], precipitation_sum: [] } })

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-01')

    expect(anomaly.dryDays).toBeNull()
    expect(anomaly.accumulatedPrecip).toBeNull()
    expect(anomaly.meanTemp).toBe(30.5)
  })

  it('devolve dryDays e accumulatedPrecip nulos quando a precipitação traz apenas valores ausentes', async () => {
    mockFetch({ daily: { time: ['2026-11-29', '2026-11-30'], temperature_2m_max: [30, 31], precipitation_sum: [null, ''] } })

    const anomaly = await fetchClimateAnomaly(-22.22111, -54.80556, '2026-12-01')

    expect(anomaly.dryDays).toBeNull()
    expect(anomaly.accumulatedPrecip).toBeNull()
  })

  it('rejeita HTTP 500 com mensagem legível', async () => {
    mockFetch({}, false, 500)

    await expect(fetchClimateAnomaly(-22.22111, -54.80556, '2026-11-30')).rejects.toThrow(/arquivo climático.*HTTP 500/i)
  })

  it('rejeita resposta sem daily com mensagem legível', async () => {
    mockFetch({})

    await expect(fetchClimateAnomaly(-22.22111, -54.80556, '2026-11-30')).rejects.toThrow(/arquivo climático.*incompleta/i)
  })
})
