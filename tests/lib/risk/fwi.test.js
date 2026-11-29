import { describe, expect, it } from 'vitest'
import { computeFwi } from '../../../src/lib/risk/fwi.js'

describe('computeFwi — índice canadense de risco de incêndio', () => {
  it('FWI cresce com calor, vento e ausência de chuva', () => {
    const seco = computeFwi({ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 })
    const chuvoso = computeFwi({ tempMax: 24, humidityMin: 80, windMax: 10, precipSum: 18 })

    expect(seco.fwi).toBeGreaterThan(chuvoso.fwi)
    expect(seco.fwi).toBeGreaterThan(25)
    expect(chuvoso.fwi).toBeLessThan(5)
  })

  it('FWI cresce com o aumento da temperatura', () => {
    const fwiFor = (tempMax) => computeFwi({ tempMax, humidityMin: 35, windMax: 20, precipSum: 0 }).fwi

    expect(fwiFor(20)).toBeLessThan(fwiFor(30))
    expect(fwiFor(30)).toBeLessThan(fwiFor(40))
  })

  it('FWI cresce com o aumento do vento', () => {
    const fwiFor = (windMax) => computeFwi({ tempMax: 32, humidityMin: 25, windMax, precipSum: 0 }).fwi

    expect(fwiFor(5)).toBeLessThan(fwiFor(25))
    expect(fwiFor(25)).toBeLessThan(fwiFor(45))
  })

  it('FWI diminui com o aumento da precipitação', () => {
    const fwiFor = (precipSum) => computeFwi({ tempMax: 32, humidityMin: 25, windMax: 25, precipSum }).fwi

    expect(fwiFor(0)).toBeGreaterThan(fwiFor(5))
    expect(fwiFor(5)).toBeGreaterThan(fwiFor(15))
    expect(fwiFor(15)).toBeGreaterThan(fwiFor(30))
  })

  it('devolve todos os códigos finitos para leituras ausentes ou inválidas', () => {
    const result = computeFwi({ tempMax: null, humidityMin: null, windMax: null, precipSum: null })
    const invalid = computeFwi({ tempMax: 'abc', humidityMin: 150, windMax: -5, precipSum: -2 })

    expect(['fwi', 'ffmc', 'dmc', 'dc', 'bui', 'isi'].every((key) => Number.isFinite(result[key]))).toBe(true)
    expect(['fwi', 'ffmc', 'dmc', 'dc', 'bui', 'isi'].every((key) => Number.isFinite(invalid[key]))).toBe(true)
  })

  it('usa 100% de umidade quando a leitura está ausente', () => {
    const absent = computeFwi({ tempMax: 38, humidityMin: null, windMax: 45, precipSum: 0 })
    const empty = computeFwi({ tempMax: 38, humidityMin: '', windMax: 45, precipSum: 0 })
    const saturated = computeFwi({ tempMax: 38, humidityMin: 100, windMax: 45, precipSum: 0 })

    expect(absent).toEqual(saturated)
    expect(empty).toEqual(saturated)
  })

  it('usa zero para temperatura, vento e chuva ausentes', () => {
    const absent = computeFwi({ tempMax: null, humidityMin: 40, windMax: null, precipSum: null })
    const zeros = computeFwi({ tempMax: 0, humidityMin: 40, windMax: 0, precipSum: 0 })

    expect(absent).toEqual(zeros)
  })
})
