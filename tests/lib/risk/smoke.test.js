import { describe, expect, it } from 'vitest'
import { RISK_META } from '../../../src/lib/constants.js'
import { evaluateSmoke } from '../../../src/lib/risk/smoke.js'

const location = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }

function withAir(pm25, usAqi) {
  return { air: { pm25, usAqi, pm10: null, source: 'Open-Meteo Air Quality', fetchedAt: 1 } }
}

describe('evaluateSmoke — limites exatos de PM2.5 e AQI', () => {
  it('classifica PM2.5 nos limites 24/25/54/55/149/150 com AQI neutro', () => {
    const cases = [
      [24, 'baixo'],
      [25, 'moderado'],
      [54, 'moderado'],
      [55, 'alto'],
      [149, 'alto'],
      [150, 'critico']
    ]
    cases.forEach(([pm25, level]) => {
      const result = evaluateSmoke({}, [], location, withAir(pm25, 0))
      expect(result.level).toBe(level)
      expect(result.inputs.pm25).toBe(pm25)
      expect(result.inputs.usAqi).toBe(0)
    })
  })

  it('classifica AQI nos limites 99/100/149/150/199/200 com PM2.5 neutro', () => {
    const cases = [
      [99, 'baixo'],
      [100, 'moderado'],
      [149, 'moderado'],
      [150, 'alto'],
      [199, 'alto'],
      [200, 'critico']
    ]
    cases.forEach(([usAqi, level]) => {
      const result = evaluateSmoke({}, [], location, withAir(0, usAqi))
      expect(result.level).toBe(level)
      expect(result.inputs.usAqi).toBe(usAqi)
    })
  })

  it('adota o pior nível quando PM2.5 e AQI indicam faixas diferentes', () => {
    expect(evaluateSmoke({}, [], location, withAir(150, 100)).level).toBe('critico')
    expect(evaluateSmoke({}, [], location, withAir(25, 200)).level).toBe('critico')
    expect(evaluateSmoke({}, [], location, withAir(55, 100)).level).toBe('alto')
  })

  it('expõe critérios booleanos coerentes com o nível atingido', () => {
    expect(evaluateSmoke({}, [], location, withAir(150, 0)).criteria).toEqual({ pm25: true, aqi: false })
    expect(evaluateSmoke({}, [], location, withAir(0, 150)).criteria).toEqual({ pm25: false, aqi: true })
    expect(evaluateSmoke({}, [], location, withAir(25, 100)).criteria).toEqual({ pm25: true, aqi: true })
    expect(evaluateSmoke({}, [], location, withAir(24, 99)).criteria).toEqual({ pm25: false, aqi: false })
  })
})

describe('evaluateSmoke — score, metadados e ações', () => {
  it('mantém o score dentro da banda de cada nível', () => {
    const cases = [
      [24, 99, 'baixo', 0, 38],
      [25, 100, 'moderado', 39, 64],
      [55, 150, 'alto', 65, 89],
      [150, 200, 'critico', 90, 100]
    ]
    cases.forEach(([pm25, usAqi, level, min, max]) => {
      const result = evaluateSmoke({}, [], location, withAir(pm25, usAqi))
      expect(result.level).toBe(level)
      expect(result.score).toBeGreaterThanOrEqual(min)
      expect(result.score).toBeLessThanOrEqual(max)
      expect(result.meta).toBe(RISK_META[level])
    })
  })

  it('aplica a fórmula ponderada e limita o resultado a 0–100', () => {
    expect(evaluateSmoke({}, [], location, withAir(24, 99)).score).toBeCloseTo(18.96)
    expect(evaluateSmoke({}, [], location, withAir(0, 0)).score).toBe(0)
    expect(evaluateSmoke({}, [], location, withAir(1000, 1000)).score).toBe(100)
    expect(evaluateSmoke({}, [], location, withAir(150, 200)).score).toBe(90)
  })

  it('entrega o contrato RiskResult com ações em pt-BR para os quatro níveis', () => {
    const levels = [[24, 99], [25, 100], [55, 150], [150, 200]]
    levels.forEach(([pm25, usAqi]) => {
      const result = evaluateSmoke({}, [], location, withAir(pm25, usAqi))
      expect(result.id).toBe('smoke')
      expect(result.label).toBe('Fumaça / Qualidade do ar')
      expect(result.peak).toBeNull()
      expect(typeof result.inputs).toBe('object')
      expect(Array.isArray(result.narrative)).toBe(true)
      expect(result.narrative.length).toBeGreaterThan(0)
      expect(result.actions.length).toBeGreaterThanOrEqual(4)
      result.actions.forEach((action) => expect(typeof action).toBe('string'))
    })

    const text = levels.map(([pm25, usAqi]) =>
      evaluateSmoke({}, [], location, withAir(pm25, usAqi)).actions.join(' ')).join(' ')
    expect(text).toMatch(/respiratória|máscara|EPI/i)
    expect(text).toMatch(/hidratação|água/i)
    expect(text).toMatch(/suspender|interromper|evitar/i)
    expect(text).toMatch(/população|comunidade|comunicar/i)
  })
})

describe('evaluateSmoke — ausência de dados de ar', () => {
  it('retorna baixo com nota de indisponibilidade quando o contexto não traz ar', () => {
    const scenarios = [undefined, {}, { air: null }, { air: {} }]
    scenarios.forEach((context) => {
      const result = evaluateSmoke({}, [], location, context)
      expect(result.level).toBe('baixo')
      expect(result.score).toBe(0)
      expect(result.narrative.join(' ')).toContain('Qualidade do ar indisponível')
      expect(result.criteria).toEqual({ pm25: false, aqi: false })
      expect(result.inputs.pm25).toBeNull()
      expect(result.inputs.usAqi).toBeNull()
      expect(result.actions.length).toBeGreaterThanOrEqual(4)
    })
  })

  it('trata duas leituras inválidas como ausência total de ar', () => {
    const scenarios = [withAir(null, null), withAir('', undefined), withAir('abc', null)]
    scenarios.forEach((context) => {
      const result = evaluateSmoke({}, [], location, context)
      expect(result.level).toBe('baixo')
      expect(result.score).toBe(0)
      expect(result.narrative.join(' ')).toContain('Qualidade do ar indisponível')
    })
  })

  it('classifica PM2.5 crítica sem AQI e explicita o sinal indisponível', () => {
    const result = evaluateSmoke({}, [], location, withAir(200, null))
    expect(result.level).toBe('critico')
    expect(result.score).toBeGreaterThanOrEqual(90)
    expect(result.criteria).toEqual({ pm25: true, aqi: false })
    expect(result.inputs).toEqual({ pm25: 200, usAqi: null })
    expect(result.narrative.join(' ')).toMatch(/AQI indisponível/i)
  })

  it('classifica AQI crítico sem PM2.5 e explicita o sinal indisponível', () => {
    const result = evaluateSmoke({}, [], location, withAir(null, 250))
    expect(result.level).toBe('critico')
    expect(result.score).toBeGreaterThanOrEqual(90)
    expect(result.criteria).toEqual({ pm25: false, aqi: true })
    expect(result.inputs).toEqual({ pm25: null, usAqi: 250 })
    expect(result.narrative.join(' ')).toMatch(/PM2[.,]5 indisponível/i)
  })

  it('renormaliza o score quando apenas um sinal está disponível', () => {
    expect(evaluateSmoke({}, [], location, withAir(24, null)).score).toBeCloseTo(9.6)
    expect(evaluateSmoke({}, [], location, withAir(null, 120)).score).toBeCloseTo(40)
    expect(evaluateSmoke({}, [], location, withAir('', 0)).score).toBe(0)
    expect(evaluateSmoke({}, [], location, withAir(0, undefined)).score).toBe(0)
  })
})
