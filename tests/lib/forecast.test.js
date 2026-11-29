import { describe, expect, it, vi } from 'vitest'
import { buildForecastTimeline, buildWindowSummary, getUpcomingHours } from '../../src/lib/forecast.js'

const weather = {
  current: { time: '2026-11-28T12:00' },
  hourly: [
    { time: '2026-11-28T10:00', temp: 30, humidity: 40, wind: 10, gust: 18 },
    { time: '2026-11-28T11:00', temp: 31, humidity: 35, wind: 12, gust: 20 },
    { time: '2026-11-28T12:00', temp: 36, humidity: 22, wind: 20, gust: 30 },
    { time: '2026-11-28T13:00', temp: 39, humidity: 18, wind: 35, gust: 50 },
    { time: '2026-11-28T14:00', temp: 37, humidity: 20, wind: 30, gust: 45 }
  ],
  daily: [
    { date: '2026-11-28', tempMax: 39, tempMin: 21, humidityMin: 18, windMax: 35, gustMax: 50, precipSum: 0, windDir: 270, uvMax: 11 },
    { date: '2026-11-29', tempMax: 35, tempMin: 20, humidityMin: 25, windMax: 28, gustMax: 42, precipSum: 1.2, windDir: 180, uvMax: 9 }
  ]
}

function fakeRisk(hour) {
  if (hour.time === '2026-11-28T12:00') return { level: 'alto', score: 50 }
  if (hour.time === '2026-11-28T13:00') return { level: 'critico', score: 78 }
  return { level: 'alto', score: 62 }
}

describe('getUpcomingHours', () => {
  it('ignora horas passadas e devolve exatamente o limite pedido', () => {
    expect(getUpcomingHours(weather, 3).map((hour) => hour.time)).toEqual([
      '2026-11-28T12:00',
      '2026-11-28T13:00',
      '2026-11-28T14:00'
    ])
    expect(getUpcomingHours(weather, 3)).toHaveLength(3)
  })

  it('usa 72 como limite padrão quando limit é omitido', () => {
    expect(getUpcomingHours(weather).map((hour) => hour.time)).toEqual([
      '2026-11-28T12:00',
      '2026-11-28T13:00',
      '2026-11-28T14:00'
    ])
  })

  it('devolve lista vazia quando weather não tem hourly', () => {
    expect(getUpcomingHours(null, 3)).toEqual([])
    expect(getUpcomingHours({ current: { time: '2026-11-28T12:00' } }, 3)).toEqual([])
  })
})

describe('buildWindowSummary', () => {
  it('agrega as horas futuras usando o riskFn injetado e marca o pico', () => {
    const riskFn = vi.fn(fakeRisk)

    expect(buildWindowSummary(weather, riskFn)).toEqual({
      maxTemp: 39,
      minHumidity: 18,
      maxGust: 50,
      maxWind: 35,
      peakTime: '2026-11-28T13:00',
      criticalCount: 1,
      peakRisk: { level: 'critico', score: 78 }
    })
    expect(riskFn).toHaveBeenCalledTimes(3)
    expect(riskFn.mock.calls.map(([hour]) => hour.time)).toEqual([
      '2026-11-28T12:00',
      '2026-11-28T13:00',
      '2026-11-28T14:00'
    ])
  })

  it('devolve nulos e contagem zero quando não há horas futuras', () => {
    const pastWeather = {
      current: { time: '2026-11-28T15:00' },
      hourly: []
    }

    expect(buildWindowSummary(pastWeather, vi.fn(fakeRisk))).toEqual({
      maxTemp: null,
      minHumidity: null,
      maxGust: null,
      maxWind: null,
      peakTime: null,
      criticalCount: 0,
      peakRisk: null
    })
  })
})

describe('buildForecastTimeline', () => {
  it('devolve os dias com o formato diário esperado', () => {
    expect(buildForecastTimeline(weather)).toEqual([
      { date: '2026-11-28', tempMax: 39, tempMin: 21, humidityMin: 18, windMax: 35, gustMax: 50, precipSum: 0, windDir: 270, uvMax: 11 },
      { date: '2026-11-29', tempMax: 35, tempMin: 20, humidityMin: 25, windMax: 28, gustMax: 42, precipSum: 1.2, windDir: 180, uvMax: 9 }
    ])
  })

  it('devolve lista vazia quando weather não tem daily', () => {
    expect(buildForecastTimeline({ hourly: weather.hourly })).toEqual([])
  })
})
