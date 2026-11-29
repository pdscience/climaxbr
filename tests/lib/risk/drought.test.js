import { describe, expect, it } from 'vitest'
import { RISK_META } from '../../../src/lib/constants.js'
import { evaluateDrought } from '../../../src/lib/risk/drought.js'

const location = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }

function weatherWith(day) {
  return { daily: [day] }
}

describe('evaluateDrought — seca classificada pelo FWI', () => {
  it('classifica cenário seco como crítico com ações operacionais', () => {
    const result = evaluateDrought(weatherWith({ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 }), [], location)

    expect(result.id).toBe('drought')
    expect(result.label).toBe('Seca / FWI')
    expect(result.level).toBe('critico')
    expect(result.meta).toBe(RISK_META.critico)
    expect(result.inputs.fwi).toBeGreaterThan(25)
    expect(result.actions.length).toBeGreaterThanOrEqual(4)
    expect(result.peak).toBeNull()
  })

  it('mantém o score dentro da banda de cada nível', () => {
    const cases = [
      [{ tempMax: 24, humidityMin: 80, windMax: 10, precipSum: 18 }, 'baixo', 0, 38],
      [{ tempMax: 28, humidityMin: 40, windMax: 15, precipSum: 0 }, 'moderado', 39, 64],
      [{ tempMax: 32, humidityMin: 25, windMax: 25, precipSum: 0 }, 'alto', 65, 89],
      [{ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 }, 'critico', 90, 100]
    ]

    cases.forEach(([day, level, min, max]) => {
      const result = evaluateDrought(weatherWith(day), [], location)
      expect(result.level).toBe(level)
      expect(result.score).toBeGreaterThanOrEqual(min)
      expect(result.score).toBeLessThanOrEqual(max)
    })
  })

  it('retorna baixo com nota de dados insuficientes quando o dia não traz leituras', () => {
    const scenarios = [{}, { daily: [] }, { daily: [{}] }]

    scenarios.forEach((weather) => {
      const result = evaluateDrought(weather, [], location)
      expect(result.level).toBe('baixo')
      expect(result.score).toBeLessThanOrEqual(38)
      expect(result.narrative.join(' ')).toMatch(/dados insuficientes/i)
    })
  })

  it('trata leituras explicitamente nulas como dados insuficientes', () => {
    const scenarios = [
      { tempMax: null, humidityMin: null, windMax: null, precipSum: null },
      { tempMax: 38, humidityMin: null, windMax: 45, precipSum: 0 },
      { tempMax: '', humidityMin: 12, windMax: 45, precipSum: 0 }
    ]

    scenarios.forEach((day) => {
      const result = evaluateDrought(weatherWith(day), [], location)
      expect(result.level).toBe('baixo')
      expect(result.score).toBeLessThanOrEqual(38)
      expect(result.inputs.fwi).toBeNull()
      expect(result.narrative.join(' ')).toMatch(/dados insuficientes/i)
    })
  })

  it('informa a anomalia térmica no resultado quando ela é fornecida', () => {
    const anomaly = { tempAnomaly: 3.2, accumulatedPrecip: 12, dryDays: 18, meanTemp: 25, fetchedAt: 1 }
    const result = evaluateDrought(
      weatherWith({ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 }),
      [],
      location,
      { anomaly }
    )

    expect(result.inputs.tempAnomaly).toBe(3.2)
    expect(result.narrative.join(' ')).toMatch(/anomalia térmica/i)
    expect(result.narrative.join(' ')).toContain('3,2')
  })
})
