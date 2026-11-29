import { describe, expect, it } from 'vitest'
import {
  criteriaRows,
  dateLabels,
  operationalReading,
  peakInfo,
  riskContext,
  sparkline,
  statusDotClass,
  statusLabel
} from '../../src/lib/dashboardView.js'

describe('sparkline', () => {
  it('mapeia valores para pontos e área no viewBox 160x38', () => {
    expect(sparkline([0, 5, 10])).toEqual({
      points: '4.0,34.0 80.0,19.0 156.0,4.0',
      area: '4.0,34.0 4.0,34.0 80.0,19.0 156.0,4.0 156.0,34.0'
    })
  })

  it('centra uma série constante para evitar divisão por zero', () => {
    expect(sparkline([5, 5, 5]).points).toBe('4.0,24.0 80.0,24.0 156.0,24.0')
  })

  it('devolve strings vazias com menos de dois valores', () => {
    expect(sparkline([1])).toEqual({ points: '', area: '' })
  })
})

describe('status dos APIs', () => {
  it('traduz os estados para pt-BR com fallback', () => {
    expect(statusLabel('online')).toBe('OPERACIONAL')
    expect(statusLabel('loading')).toBe('CONSULTANDO')
    expect(statusLabel('error')).toBe('INDISPONÍVEL')
    expect(statusLabel('empty')).toBe('SEM FOCOS')
    expect(statusLabel('cache')).toBe('CACHE LOCAL')
    expect(statusLabel('desconhecido')).toBe('AGUARDANDO')
  })

  it('monta a classe do indicador de estado', () => {
    expect(statusDotClass(undefined)).toBe('status-loading')
    expect(statusDotClass('online')).toBe('status-online')
  })
})

describe('dateLabels', () => {
  it('formata datas curtas e longa em pt-BR no fuso informado', () => {
    const labels = dateLabels(new Date('2026-11-28T15:00:00Z'), 'UTC')
    expect(labels.localDateShort).toBe('28 DE NOV')
    expect(labels.zuluDateShort).toBe('28 DE NOV')
    expect(labels.localDateLong).toMatch(/28 DE NOV DE 2026/)
    expect(labels.localDateLong).toBe(labels.localDateLong.toUpperCase())
  })
})

describe('riskContext', () => {
  const current = { apparent: 46.1 }

  it('mostra sensação térmica e vento efetivo para queimadas', () => {
    const text = riskContext('fire', { inputs: { temp: 41, effectiveWind: 67 } }, current)
    expect(text).toContain('Sensação térmica de 46,1 °C')
    expect(text).toContain('67 km/h')
  })

  it('mostra chuva acumulada e pico horário para alagamento', () => {
    const text = riskContext('flood', { inputs: { rain24h: 120.4, peakHourly: 25.3 } }, current)
    expect(text).toContain('120,4 mm em 24 h')
    expect(text).toContain('25,3 mm/h')
  })

  it('mostra CAPE e rajada para tempestade', () => {
    const text = riskContext('storm', { inputs: { capeMax: 2500, gustMax: 55 } }, current)
    expect(text).toContain('2.500 J/kg')
    expect(text).toContain('55 km/h')
  })

  it('mostra sensação térmica máxima para onda de calor', () => {
    const text = riskContext('heat', { inputs: { apparentMax: 43.7 } }, current)
    expect(text).toContain('43,7 °C')
  })

  it('mostra rajada e vento sustentado para ventos fortes', () => {
    const text = riskContext('wind', { inputs: { gustMax: 72, windMax: 45 } }, current)
    expect(text).toContain('72 km/h')
    expect(text).toContain('45 km/h')
  })

  it('não inventa contexto sem fenômeno ativo', () => {
    expect(riskContext('flood', null, current)).toBe('')
    expect(riskContext('desconhecido', { inputs: {} }, current)).toBe('')
  })
})

describe('criteriaRows', () => {
  it('descreve os critérios de queimadas com valores de inputs', () => {
    const rows = criteriaRows({
      id: 'fire',
      criteria: { temp: true, humidity: false, wind: true },
      inputs: { temp: 41, humidity: 12, effectiveWind: 67 }
    })
    expect(rows).toHaveLength(3)
    expect(rows[0]).toEqual({ label: 'T ≥ 30 °C', value: '41,0 °C', on: true })
    expect(rows[1]).toEqual({ label: 'UR ≤ 30%', value: '12%', on: false })
    expect(rows[2].value).toBe('67 km/h')
  })

  it('descreve os critérios de alagamento', () => {
    const rows = criteriaRows({
      id: 'flood',
      criteria: { rain24h: true, peakHourly: false, maxProbability: true },
      inputs: { rain24h: 120.4, peakHourly: 8, maxProbability: 90 }
    })
    expect(rows.map((row) => row.label)).toEqual([
      'Chuva 24 h ≥ 100 mm', 'Pico horário ≥ 20 mm/h', 'Probabilidade ≥ 80%'
    ])
    expect(rows[0].value).toBe('120,4 mm')
    expect(rows[1].on).toBe(false)
    expect(rows[2].value).toBe('90%')
  })

  it('descreve os critérios de tempestade', () => {
    const rows = criteriaRows({
      id: 'storm',
      criteria: { cape: true, thunder: false, gust: true },
      inputs: { capeMax: 2500, hasThunder: false, gustMax: 55 }
    })
    expect(rows.map((row) => row.label)).toEqual([
      'CAPE ≥ 2.000 J/kg', 'Trovoada em 24 h', 'Rajada ≥ 50 km/h'
    ])
    expect(rows[0].value).toBe('2.500 J/kg')
    expect(rows[1].value).toBe('Não')
    expect(rows[2].value).toBe('55 km/h')
  })

  it('descreve os critérios de onda de calor e ventos fortes', () => {
    const heat = criteriaRows({
      id: 'heat',
      criteria: { apparent: true, humidity: false, uv: true },
      inputs: { apparentMax: 43.7, humidityMin: 30, uvMax: 12 }
    })
    expect(heat.map((row) => row.label)).toEqual([
      'Sensação ≥ 40 °C', 'Umidade mín. ≤ 25%', 'Índice UV ≥ 11'
    ])
    expect(heat[0].value).toBe('43,7 °C')
    expect(heat[2].value).toBe('12,0')

    const wind = criteriaRows({
      id: 'wind',
      criteria: { gust: true, wind: false, gustRatio: true },
      inputs: { gustMax: 72, windMax: 35, gustRatio: 1.6 }
    })
    expect(wind.map((row) => row.label)).toEqual([
      'Rajada ≥ 60 km/h', 'Vento ≥ 40 km/h', 'Razão rajada/vento ≥ 1,4'
    ])
    expect(wind[2].value).toBe('1,6')
  })

  it('devolve lista vazia sem fenômeno', () => {
    expect(criteriaRows(null)).toEqual([])
  })
})

describe('operationalReading', () => {
  it('usa o texto de treinamento com simulação ativa', () => {
    expect(operationalReading({ level: 'baixo' }, true)).toContain('Cenário de treinamento')
  })

  it('explica cada nível de risco', () => {
    expect(operationalReading(null, false)).toBe('Aguardando telemetria para leitura operacional do cenário.')
    expect(operationalReading({ level: 'critico' }, false)).toContain('Os três critérios')
    expect(operationalReading({ level: 'alto' }, false)).toContain('Dois critérios')
    expect(operationalReading({ level: 'moderado' }, false)).toContain('Condições de atenção')
    expect(operationalReading({ level: 'baixo' }, false)).toContain('Condições dentro da faixa')
  })
})

describe('peakInfo', () => {
  it('destaca o maior risco da linha temporal', () => {
    const timeline = [
      { risk: { level: 'baixo', score: 20, meta: { label: 'RISCO BAIXO' } } },
      { risk: { level: 'critico', score: 92, meta: { label: 'CRÍTICO / EXTREMO' } } }
    ]
    expect(peakInfo(timeline)).toEqual({ label: 'CRÍTICO / EXTREMO', css: 'red' })
  })

  it('mapeia os demais níveis e o estado vazio', () => {
    expect(peakInfo([])).toEqual({ label: '--', css: '' })
    const at = (level) => [{ risk: { level, score: 50, meta: { label: 'RISCO' } } }]
    expect(peakInfo(at('alto')).css).toBe('amber')
    expect(peakInfo(at('moderado')).css).toBe('amber')
    expect(peakInfo(at('baixo')).css).toBe('green')
  })
})
