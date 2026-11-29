import { describe, expect, it } from 'vitest'
import { RISK_META } from '../../../src/lib/constants.js'
import { evaluateFire } from '../../../src/lib/risk/fire.js'
import { RISK_MODULES, evaluateAll, evaluateRisk } from '../../../src/lib/risk/registry.js'

const location = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }

function weatherWith(temp, humidity, wind, gust, time = '2026-11-28T12:00') {
  return {
    current: { time, temp, humidity, wind, gust, windDir: 270 },
    hourly: [{ time, temp, humidity, wind, gust, windDir: 270 }],
    daily: []
  }
}

describe('evaluateFire — regra 30-30-30 portada do legado', () => {
  it('classifica como crítico e pontua 97 com os três critérios atendidos', () => {
    const result = evaluateFire(weatherWith(41, 12, 43, 67), [], location)

    expect(result.level).toBe('critico')
    expect(result.score).toBe(97)
    expect(result.criteria).toEqual({ temp: true, humidity: true, wind: true })
    expect(result.extremeCount).toBe(3)
    expect(result.effectiveWind).toBe(67)
    expect(result.meta).toBe(RISK_META.critico)
    expect(result.inputs).toEqual({ temp: 41, humidity: 12, wind: 43, gust: 67, effectiveWind: 67 })
  })

  it('fixa o score em 72 quando dois critérios são atendidos', () => {
    const result = evaluateFire(weatherWith(33, 20, 10, 12), [], location)

    expect(result.level).toBe('alto')
    expect(result.score).toBe(72)
    expect(result.criteria).toEqual({ temp: true, humidity: true, wind: false })
    expect(result.extremeCount).toBe(2)
    expect(result.meta).toBe(RISK_META.alto)
  })

  it('aplica a banda de atenção quando nenhum critério extremo é atendido', () => {
    const result = evaluateFire(weatherWith(29, 50, 10, 12), [], location)

    expect(result.level).toBe('moderado')
    expect(result.score).toBe(39)
    expect(result.criteria).toEqual({ temp: false, humidity: false, wind: false })
    expect(result.extremeCount).toBe(0)
  })

  it('mantém baixo quando não há critérios nem atenção', () => {
    const result = evaluateFire(weatherWith(20, 60, 5, 8), [], location)

    expect(result.level).toBe('baixo')
    expect(result.score).toBe(14)
    expect(result.criteria).toEqual({ temp: false, humidity: false, wind: false })
    expect(result.meta).toBe(RISK_META.baixo)
  })

  it('usa o maior valor entre vento sustentado e rajada', () => {
    const result = evaluateFire(weatherWith(25, 50, 12, 43), [], location)

    expect(result.effectiveWind).toBe(43)
    expect(result.criteria).toEqual({ temp: false, humidity: false, wind: true })
    expect(result.level).toBe('moderado')
    expect(result.score).toBe(41)
  })

  it('aceita os nomes alternativos temperature e relativeHumidity do legado', () => {
    const result = evaluateFire({ current: { temperature: 41, relativeHumidity: 12, wind: 43, gust: 67 } }, [], location)

    expect(result.level).toBe('critico')
    expect(result.score).toBe(97)
    expect(result.inputs).toEqual({ temp: 41, humidity: 12, wind: 43, gust: 67, effectiveWind: 67 })
  })

  it('aplica os fallbacks numéricos do legado para leituras ausentes', () => {
    const result = evaluateFire({ current: {} }, [], location)

    expect(result.level).toBe('baixo')
    expect(result.score).toBe(0)
    expect(result.inputs).toEqual({ temp: 0, humidity: 100, wind: 0, gust: 0, effectiveWind: 0 })
  })

  it('devolve leitura inválida como fallbacks, sem lançar', () => {
    const result = evaluateFire(weatherWith(Number.NaN, Number.NaN, 'x', 'y'), [], location)

    expect(result.inputs).toEqual({ temp: 0, humidity: 100, wind: 0, gust: 0, effectiveWind: 0 })
    expect(result.level).toBe('baixo')
  })

  it('marca como pico o horário de maior risco, ignorando horas passadas', () => {
    const weather = {
      current: { time: '2026-11-28T12:00' },
      hourly: [
        { time: '2026-11-28T10:00', temp: 40, humidity: 10, wind: 5, gust: 8 },
        { time: '2026-11-28T12:00', temp: 31, humidity: 40, wind: 12, gust: 20 },
        { time: '2026-11-28T13:00', temp: 38, humidity: 25, wind: 30, gust: 40 },
        { time: '2026-11-28T14:00', temp: 36, humidity: 22, wind: 28, gust: 45 }
      ]
    }

    const result = evaluateFire(weather, [], location)

    expect(result.peak).toBe('2026-11-28T13:00')
  })

  it('aceita uma leitura horária isolada como riskFn, sem peak', () => {
    const result = evaluateFire(weatherWith(41, 12, 43, 67).hourly[0], [], location)

    expect(result.level).toBe('critico')
    expect(result.score).toBe(97)
    expect(result.peak).toBe(null)
  })

  it('expõe identificação, narrativa e ações operacionais em pt-BR', () => {
    const result = evaluateFire(weatherWith(41, 12, 43, 67), [], location)

    expect(result.id).toBe('fire')
    expect(result.label).toBe('Queimadas')
    expect(Array.isArray(result.narrative)).toBe(true)
    expect(result.narrative.length).toBeGreaterThanOrEqual(2)
    expect(result.narrative.join(' ')).toContain('41,0 °C')
    expect(result.narrative.join(' ')).toContain('12%')
    expect(result.narrative.join(' ')).toContain('67 km/h')
    expect(result.narrative.join(' ')).toContain('Os três critérios da regra 30-30-30')
    expect(Array.isArray(result.actions)).toBe(true)
    expect(result.actions.length).toBeGreaterThanOrEqual(4)
    expect(result.actions[0]).toContain('prontidão do GBM')
  })
})

describe('registry do motor de risco', () => {
  const weather = weatherWith(41, 12, 43, 67)
  const ids = ['fire', 'flood', 'storm', 'heat', 'wind', 'drought', 'smoke']

  it('registra os sete fenômenos com rótulos em pt-BR', () => {
    expect(RISK_MODULES.map((module) => module.id)).toEqual(ids)
    RISK_MODULES.forEach((module) => {
      expect(typeof module.label).toBe('string')
      expect(module.label.length).toBeGreaterThan(0)
      expect(typeof module.evaluate).toBe('function')
    })
  })

  it('avalia um módulo pelo id e devolve null para id desconhecido', () => {
    const result = evaluateRisk('fire', weather, [], location)

    expect(result.id).toBe('fire')
    expect(result.score).toBe(97)
    expect(evaluateRisk('desconhecido', weather, [], location)).toBe(null)
  })

  it('avalia todos os módulos mantendo o contrato RiskResult', () => {
    const all = evaluateAll(weather, [], location)

    expect(Object.keys(all)).toEqual(ids)
    ids.forEach((id) => {
      const result = all[id]
      expect(result.id).toBe(id)
      expect(['baixo', 'moderado', 'alto', 'critico']).toContain(result.level)
      expect(result.meta).toBe(RISK_META[result.level])
      expect(typeof result.label).toBe('string')
      expect(typeof result.score).toBe('number')
      expect(typeof result.criteria).toBe('object')
      expect(typeof result.inputs).toBe('object')
      expect(Array.isArray(result.narrative)).toBe(true)
      expect(Array.isArray(result.actions)).toBe(true)
      expect(result.actions.length).toBeGreaterThanOrEqual(4)
      expect(result.peak === null || typeof result.peak === 'string').toBe(true)
    })
  })

  it('mantém campos extras de queimadas apenas no módulo fire', () => {
    const all = evaluateAll(weather, [], location)

    expect(all.fire.extremeCount).toBe(3)
    expect(all.fire.effectiveWind).toBe(67)
    expect(all.flood.extremeCount).toBeUndefined()
  })
})
