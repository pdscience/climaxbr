import { describe, expect, it } from 'vitest'
import { evaluateAll, evaluateRisk, RISK_MODULES } from '../../../src/lib/risk/registry.js'

const location = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }
const weather = { daily: [{ tempMax: 38, humidityMin: 12, windMax: 45, precipSum: 0 }] }
const ids = ['fire', 'flood', 'storm', 'heat', 'wind', 'drought', 'smoke']

describe('registry com sete módulos', () => {
  it('registra os sete fenômenos na ordem fixa', () => {
    expect(RISK_MODULES.map((module) => module.id)).toEqual(ids)
    expect(Object.keys(evaluateAll(weather, [], location))).toEqual(ids)
  })

  it('informa rótulos em pt-BR e expõe uma função de avaliação para cada módulo', () => {
    const labels = {
      fire: 'Queimadas',
      flood: 'Alagamento',
      storm: 'Tempestade',
      heat: 'Onda de calor',
      wind: 'Ventos fortes',
      drought: 'Seca / FWI',
      smoke: 'Fumaça / Qualidade do ar'
    }
    RISK_MODULES.forEach((module) => {
      expect(module.label).toBe(labels[module.id])
      expect(typeof module.evaluate).toBe('function')
    })
  })

  it('avalia drought e smoke pelo id e devolve null para id desconhecido', () => {
    const context = {
      anomaly: { tempAnomaly: 2.5 },
      air: { pm25: 150, usAqi: 0 }
    }
    expect(evaluateRisk('drought', weather, [], location, context).inputs.tempAnomaly).toBe(2.5)
    const smoke = evaluateRisk('smoke', weather, [], location, context)
    expect(smoke.id).toBe('smoke')
    expect(smoke.level).toBe('critico')
    expect(evaluateRisk('desconhecido', weather, [], location, context)).toBeNull()
  })

  it('repassa o contexto a evaluateAll sem exigir o quarto argumento', () => {
    const context = {
      anomaly: { tempAnomaly: -1.5 },
      air: { pm25: 0, usAqi: 200 }
    }
    const all = evaluateAll(weather, [], location, context)

    expect(all.drought.inputs.tempAnomaly).toBe(-1.5)
    expect(all.smoke.level).toBe('critico')
    expect(Object.keys(all)).toEqual(ids)

    const withoutContext = evaluateAll(weather, [], location)
    expect(withoutContext.smoke.level).toBe('baixo')
    expect(withoutContext.smoke.narrative.join(' ')).toContain('Qualidade do ar indisponível')
  })

  it('mantém o contrato RiskResult nos sete módulos', () => {
    const all = evaluateAll(weather, [], location, { air: { pm25: 55, usAqi: 150 } })
    ids.forEach((id) => {
      const result = all[id]
      expect(result.id).toBe(id)
      expect(['baixo', 'moderado', 'alto', 'critico']).toContain(result.level)
      expect(typeof result.score).toBe('number')
      expect(typeof result.criteria).toBe('object')
      expect(typeof result.inputs).toBe('object')
      expect(Array.isArray(result.narrative)).toBe(true)
      expect(Array.isArray(result.actions)).toBe(true)
      expect(result.actions.length).toBeGreaterThanOrEqual(4)
    })
  })
})
