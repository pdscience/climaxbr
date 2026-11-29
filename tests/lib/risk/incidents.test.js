import { describe, expect, it } from 'vitest'
import { RISK_META } from '../../../src/lib/constants.js'
import { RISK_MODULES, evaluateAll, evaluateRisk } from '../../../src/lib/risk/registry.js'

const location = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }
const start = new Date('2026-11-28T12:00:00Z')

function makeHour(time, overrides) {
  return Object.assign({
    time,
    temp: 25,
    apparent: 28,
    cape: 0,
    precip: 0,
    probability: 0,
    code: 0,
    wind: 20,
    gust: 10,
    humidity: 60
  }, overrides)
}

function makeHours(count, builder) {
  return Array.from({ length: count }, (_, index) => {
    const time = new Date(start.getTime() + index * 3600000).toISOString().slice(0, 16)
    return makeHour(time, builder ? builder(index) : {})
  })
}

function makeWeather(hours, daily) {
  return {
    current: { time: '2026-11-28T12:00' },
    hourly: hours,
    daily: daily || [{ humidityMin: 60, uvMax: 3 }]
  }
}

const floodCritico = makeWeather(makeHours(24, (i) => (i < 5 ? { precip: 20, probability: 80 } : {})))
const floodAlto = makeWeather(makeHours(24, (i) => (i < 5 ? { precip: 20, probability: 10 } : {})))
const floodModerado = makeWeather(makeHours(24, (i) => (i < 7 ? { precip: 10, probability: 50 } : i === 7 ? { precip: 5 } : {})))
const stormCritico = makeWeather(makeHours(24, (i) => (i === 0 ? { cape: 2000, code: 95, gust: 50 } : { cape: 100 })))
const stormAlto = makeWeather(makeHours(24, (i) => (i === 0 ? { cape: 2000, gust: 50 } : { cape: 100 })))
const stormModerado = makeWeather(makeHours(24, (i) => (i === 0 ? { cape: 1500, gust: 30 } : { cape: 100 })))
const stormSemCape = makeWeather(makeHours(24, (i) => (i === 0 ? { cape: null, code: 95, gust: 60 } : { cape: null, gust: 10 })))
const heatCritico = makeWeather(makeHours(24, (i) => (i === 0 ? { apparent: 40, temp: 38 } : { apparent: 30 })), [{ humidityMin: 25, uvMax: 11 }])
const heatAlto = makeWeather(makeHours(24, (i) => (i === 0 ? { apparent: 40 } : { apparent: 30 })), [{ humidityMin: 25, uvMax: 3 }])
const heatModerado = makeWeather(makeHours(24, (i) => (i === 0 ? { apparent: 32 } : { apparent: 28 })), [{ humidityMin: 40, uvMax: 8 }])
const heatSemApparent = makeWeather(makeHours(24, (i) => ({ apparent: null, temp: i === 0 ? 41 : 30 })), [{ humidityMin: 25, uvMax: 11 }])
const windCritico = makeWeather(makeHours(24, (i) => (i === 0 ? { gust: 60, wind: 40 } : { gust: 10, wind: 20 })))
const windAlto = makeWeather(makeHours(24, (i) => (i === 0 ? { gust: 60, wind: 20 } : { gust: 10, wind: 20 })))
const windModerado = makeWeather(makeHours(24, (i) => (i === 0 ? { gust: 45, wind: 20 } : { gust: 10, wind: 20 })))
const neutro = makeWeather(makeHours(24))

function evaluate(id, weather) {
  return evaluateRisk(id, weather, [], location)
}

describe('módulos de risco para novos incidentes', () => {
  it('flood classifica como crítico com os três critérios no limite', () => {
    expect(evaluate('flood', floodCritico)).toMatchObject({
      id: 'flood',
      level: 'critico',
      score: 92,
      criteria: { rain24h: true, peakHourly: true, maxProbability: true },
      inputs: { rain24h: 100, peakHourly: 20, maxProbability: 80 }
    })
  })

  it('storm classifica como crítico com CAPE, trovoada e rajada no limite', () => {
    expect(evaluate('storm', stormCritico)).toMatchObject({
      id: 'storm',
      level: 'critico',
      score: 92,
      criteria: { cape: true, thunder: true, gust: true },
      inputs: { capeMax: 2000, hasThunder: true, gustMax: 50 }
    })
  })

  it('heat classifica como crítico com aparente, umidade e UV no limite', () => {
    expect(evaluate('heat', heatCritico)).toMatchObject({
      id: 'heat',
      level: 'critico',
      score: 92,
      criteria: { apparent: true, humidity: true, uv: true },
      inputs: { apparentMax: 40, humidityMin: 25, uvMax: 11 }
    })
  })

  it('wind classifica como crítico com rajada, vento e razão no limite', () => {
    expect(evaluate('wind', windCritico)).toMatchObject({
      id: 'wind',
      level: 'critico',
      score: 92,
      criteria: { gust: true, wind: true, gustRatio: true },
      inputs: { gustMax: 60, windMax: 40, gustRatio: 1.5 }
    })
  })

  it.each([
    ['flood', neutro],
    ['storm', neutro],
    ['heat', neutro],
    ['wind', neutro]
  ])('%s permanece baixo em cenário neutro', (id, weather) => {
    const result = evaluate(id, weather)
    expect(result.level).toBe('baixo')
    expect(Object.values(result.criteria).every((met) => met === false)).toBe(true)
    expect(result.score).toBeLessThanOrEqual(38)
  })

  it.each([
    ['flood', floodModerado, 41],
    ['storm', stormModerado, 39],
    ['heat', heatModerado, 39],
    ['wind', windModerado, 54]
  ])('%s aplica os pesos exatos na banda moderada', (id, weather, score) => {
    const result = evaluate(id, weather)
    expect(result.level).toBe('moderado')
    expect(result.score).toBe(score)
  })

  it.each([
    ['flood', floodAlto],
    ['storm', stormAlto],
    ['heat', heatAlto],
    ['wind', windAlto]
  ])('%s eleva para alto quando dois critérios são atendidos', (id, weather) => {
    const result = evaluate(id, weather)
    expect(result.level).toBe('alto')
    expect(result.score).toBeGreaterThanOrEqual(65)
    expect(result.score).toBeLessThanOrEqual(89)
    expect(Object.values(result.criteria).filter(Boolean)).toHaveLength(2)
  })

  it('storm com CAPE nulo não lança e registra a indisponibilidade', () => {
    let result = null
    expect(() => { result = evaluate('storm', stormSemCape) }).not.toThrow()
    expect(result.criteria.cape).toBe(false)
    expect(result.inputs.capeMax).toBe(null)
    expect(result.level).toBe('alto')
    expect(result.narrative.join(' ')).toContain('CAPE indisponível na resposta da API')
  })

  it('heat com apparent nulo usa a maior temperatura do ar como substituta', () => {
    const result = evaluate('heat', heatSemApparent)
    expect(result.inputs.apparentMax).toBe(41)
    expect(result.criteria.apparent).toBe(true)
    expect(result.level).toBe('critico')
    const narrative = result.narrative.join(' ')
    expect(narrative).toContain('aparente')
    expect(narrative).toContain('substituta')
    expect(narrative).toContain('41,0 °C')
  })

  it('heat prefere apparent quando disponível, mesmo com temperatura maior', () => {
    const result = evaluate('heat', makeWeather(makeHours(24, (i) => (i === 0 ? { apparent: 32, temp: 45 } : { apparent: 30 }))))
    expect(result.inputs.apparentMax).toBe(32)
    expect(result.criteria.apparent).toBe(false)
    expect(result.narrative.join(' ')).not.toContain('substituta')
  })

  it('expõe avaliadores diretos e mantém o registry ligado a eles', async () => {
    const flood = await import('../../../src/lib/risk/flood.js')
    const storm = await import('../../../src/lib/risk/storm.js')
    const heat = await import('../../../src/lib/risk/heat.js')
    const wind = await import('../../../src/lib/risk/wind.js')

    expect(typeof flood.evaluateFlood).toBe('function')
    expect(typeof storm.evaluateStorm).toBe('function')
    expect(typeof heat.evaluateHeat).toBe('function')
    expect(typeof wind.evaluateWind).toBe('function')
    expect(evaluate('flood', floodCritico)).toEqual(flood.evaluateFlood(floodCritico, [], location))
    expect(evaluate('storm', stormCritico)).toEqual(storm.evaluateStorm(stormCritico, [], location))
    expect(evaluate('heat', heatCritico)).toEqual(heat.evaluateHeat(heatCritico, [], location))
    expect(evaluate('wind', windCritico)).toEqual(wind.evaluateWind(windCritico, [], location))
  })

  it('mantém os sete módulos na ordem fire, flood, storm, heat, wind, drought, smoke', () => {
    const ids = ['fire', 'flood', 'storm', 'heat', 'wind', 'drought', 'smoke']
    expect(RISK_MODULES.map((module) => module.id)).toEqual(ids)
    expect(Object.keys(evaluateAll(floodCritico, [], location))).toEqual(ids)
  })

  it.each([
    ['flood', floodCritico, '100,0 mm'],
    ['storm', stormCritico, '2.000 J/kg'],
    ['heat', heatCritico, '40,0 °C'],
    ['wind', windCritico, '60 km/h']
  ])('%s entrega meta, pico ISO e narrativa com valores medidos', (id, weather, value) => {
    const result = evaluate(id, weather)
    expect(result.meta).toBe(RISK_META[result.level])
    expect(typeof result.meta.label).toBe('string')
    expect(result.peak).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    expect(result.narrative).toHaveLength(3)
    expect(result.narrative.join(' ')).toContain(value)
    expect(result.narrative.join(' ')).toContain('tendência')
  })

  it.each([
    ['flood', 'drenagem', floodCritico, floodAlto, floodModerado, neutro],
    ['storm', 'raios', stormCritico, stormAlto, stormModerado, neutro],
    ['heat', 'hidratação', heatCritico, heatAlto, heatModerado, neutro],
    ['wind', 'vento', windCritico, windAlto, windModerado, neutro]
  ])('%s fornece de 4 a 8 ações operacionais em cada nível', (id, keyword, critico, alto, moderado, baixo) => {
    ;[critico, alto, moderado, baixo].forEach((weather) => {
      const result = evaluate(id, weather)
      expect(result.actions.length).toBeGreaterThanOrEqual(4)
      expect(result.actions.length).toBeLessThanOrEqual(8)
      expect(result.actions.every((action) => typeof action === 'string' && action.length > 20)).toBe(true)
      expect(result.actions.join(' ')).toContain(keyword)
    })
  })
})
