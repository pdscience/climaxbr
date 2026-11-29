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

const timelineWeather = {
  current: { time: '2026-11-28T12:00' },
  hourly: [
    { time: '2026-11-28T10:00', temp: 30, humidity: 40, wind: 10, gust: 18, windDir: 260 },
    { time: '2026-11-28T11:00', temp: 31, humidity: 35, wind: 12, gust: 20, windDir: 265 },
    { time: '2026-11-28T12:00', temp: 36, humidity: 22, wind: 20, gust: 30, windDir: 270 },
    { time: '2026-11-28T13:00', temp: 39, humidity: 18, wind: 35, gust: 50, windDir: 280 },
    { time: '2026-11-28T14:00', temp: 37, humidity: 20, wind: 30, gust: 45, windDir: 290 },
    { time: '2026-11-28T15:00', temp: 35, humidity: 24, wind: 28, gust: 40, windDir: 300 },
    { time: '2026-11-28T16:00', temp: 33, humidity: 28, wind: 25, gust: 38, windDir: 310 },
    { time: '2026-11-28T17:00', temp: 31, humidity: 32, wind: 22, gust: 35, windDir: 320 },
    { time: '2026-11-28T18:00', temp: 29, humidity: 36, wind: 20, gust: 33, windDir: 330 },
    { time: '2026-11-28T19:00', temp: 28, humidity: 38, wind: 19, gust: 31, windDir: 335 },
    { time: '2026-11-28T20:00', temp: 27, humidity: 40, wind: 18, gust: 30, windDir: 332 },
    { time: '2026-11-28T21:00', temp: 26, humidity: 42, wind: 17, gust: 29, windDir: 338 },
    { time: '2026-11-28T22:00', temp: 25, humidity: 44, wind: 16, gust: 28, windDir: 336 },
    { time: '2026-11-28T23:00', temp: 25, humidity: 46, wind: 16, gust: 27, windDir: 334 },
    { time: '2026-11-29T00:00', temp: 24, humidity: 50, wind: 15, gust: 25, windDir: 340 }
  ]
}

function timelineRisk(hour) {
  if (hour.time === '2026-11-28T12:00') return { level: 'alto', score: 50, meta: { short: 'ALTO' } }
  return { level: 'critico', score: 91, meta: { short: 'CRÍTICO' } }
}

describe('buildForecastTimeline', () => {
  it('marca a cada 6 horas com weekday/dateShort pt-BR e risco do riskFn injetado', () => {
    const riskFn = vi.fn(timelineRisk)

    expect(buildForecastTimeline(timelineWeather, riskFn)).toEqual([
      { time: '2026-11-28T12:00', hour: '12:00', weekday: 'SÁB', dateShort: '28 DE NOV', temp: 36, humidity: 22, wind: 20, gust: 30, windDir: 270, risk: { level: 'alto', score: 50, meta: { short: 'ALTO' } } },
      { time: '2026-11-28T18:00', hour: '18:00', weekday: 'SÁB', dateShort: '28 DE NOV', temp: 29, humidity: 36, wind: 20, gust: 33, windDir: 330, risk: { level: 'critico', score: 91, meta: { short: 'CRÍTICO' } } },
      { time: '2026-11-29T00:00', hour: '00:00', weekday: 'DOM', dateShort: '29 DE NOV', temp: 24, humidity: 50, wind: 15, gust: 25, windDir: 340, risk: { level: 'critico', score: 91, meta: { short: 'CRÍTICO' } } }
    ])
    expect(riskFn).toHaveBeenCalledTimes(3)
    expect(riskFn.mock.calls.map(([hour]) => hour.time)).toEqual([
      '2026-11-28T12:00',
      '2026-11-28T18:00',
      '2026-11-29T00:00'
    ])
  })

  it('devolve lista vazia e não chama o riskFn quando não há horas futuras', () => {
    const riskFn = vi.fn(timelineRisk)

    expect(buildForecastTimeline({ current: { time: '2026-11-29T06:00' }, hourly: [] }, riskFn)).toEqual([])
    expect(riskFn).not.toHaveBeenCalled()
  })
})
