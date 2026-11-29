import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App.vue'
import RiskAnalysis from '../../src/components/RiskAnalysis.vue'
import RiskSelector from '../../src/components/RiskSelector.vue'
import TelemetryGrid from '../../src/components/TelemetryGrid.vue'
import { DEFAULT_LOCATION } from '../../src/lib/constants.js'
import { buildDispatch } from '../../src/lib/bulletin.js'
import { sparkline } from '../../src/lib/dashboardView.js'
import { buildWindowSummary, getUpcomingHours } from '../../src/lib/forecast.js'
import { evaluateFire } from '../../src/lib/risk/fire.js'
import { evaluateAll } from '../../src/lib/risk/registry.js'

vi.mock('leaflet', () => ({}))

const weather = {
  timezone: 'America/Campo_Grande',
  utcOffsetSeconds: -14400,
  current: {
    time: '2026-11-28T12:00', temp: 41, apparent: 46, humidity: 12, precip: 0,
    code: 0, description: 'Céu limpo', cloud: 4, wind: 43, windDir: 64, gust: 67, cape: null
  },
  hourly: [
    { time: '2026-11-28T12:00', temp: 41, apparent: 46, humidity: 12, precip: 0, probability: 0, code: 0, wind: 43, gust: 67, windDir: 64, cape: null },
    { time: '2026-11-28T18:00', temp: 38, apparent: 42, humidity: 18, precip: 0, probability: 0, code: 0, wind: 40, gust: 60, windDir: 70, cape: null }
  ],
  daily: []
}

let warnings
let errors

beforeEach(() => {
  warnings = []
  errors = []
  vi.spyOn(console, 'warn').mockImplementation((...args) => warnings.push(args.join(' ')))
  vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args.join(' ')))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('renderização SSR do painel', () => {
  it('monta App sem avisos de props ausentes', async () => {
    const html = await renderToString(createSSRApp(App))

    expect(errors).toEqual([])
    expect(warnings).toEqual([])
    expect(html).toContain('id="seletor-fenomenos"')
    expect(html).toContain('id="mapa-tatico"')
    expect(html).toContain('id="parecer-tatico"')
    expect(html).toContain('id="tendencia-72h"')
    expect(html).toContain('<symbol id="i-flame"')
  })

  it('renderiza sete cartões com rótulo, nível e score de RISK_META', async () => {
    const risks = Object.values(evaluateAll(weather, [], DEFAULT_LOCATION))
    const html = await renderToString(createSSRApp(RiskSelector, { risks, activeRiskId: 'fire' }))

    const labels = ['Queimadas', 'Alagamento', 'Tempestade', 'Onda de calor', 'Ventos fortes', 'Seca / FWI', 'Fumaça / Qualidade do ar']
    labels.forEach((label) => expect(html).toContain(label))
    expect((html.match(/class="(?=[^"]*\brisk-option\b)(?=[^"]*\brisk-surface\b)[^"]*"/g) || []).length).toBe(7)
    expect((html.match(/aria-pressed="true"/g) || []).length).toBe(1)
    risks.forEach((risk) => expect(html).toContain(String(risk.score)))
    expect(warnings).toEqual([])
  })

  it('mostra narrativa, critérios com valores e despacho do fenômeno ativo', async () => {
    const activeRisk = evaluateAll(weather, [], DEFAULT_LOCATION).fire
    const bulletin = {
      text: 'BOLETIM DE QUEIMADAS',
      dispatch: buildDispatch({
        current: weather.current, risk: activeRisk, location: DEFAULT_LOCATION,
        hotspots: [], downwindDirection: 244, reference: 'SF-TESTE',
        simulation: false
      }),
      reference: 'SF-TESTE'
    }
    const html = await renderToString(createSSRApp(RiskAnalysis, {
      activeRisk, bulletin, activeTab: 'dispatch', simulation: false, copyFeedback: ''
    }))

    expect(html).toContain('T ≥ 30 °C: <b>41,0 °C</b>')
    expect(html).toContain('UR ≤ 30%: <b>12%</b>')
    expect(html).toContain('V ≥ 30 km/h: <b>67 km/h</b>')
    expect(html).toContain('41,0 °C, umidade relativa de 12%')
    expect(html).toContain('*** CLIMAXBR / DESPACHO PREVENTIVO ***')
    expect(warnings).toEqual([])
  })

  it('renderiza os máximos de 72 h quando a telemetria está carregada', async () => {
    const risks = evaluateAll(weather, [], DEFAULT_LOCATION)
    const fireRisk = risks.fire
    const hours24 = getUpcomingHours(weather, 24)
    const summary = buildWindowSummary(weather, evaluateFire)
    const html = await renderToString(createSSRApp(TelemetryGrid, {
      current: weather.current,
      downwindDirection: 244,
      max72: summary,
      sparkTemp: sparkline(hours24.map((hour) => hour.temp)),
      sparkHumidity: sparkline(hours24.map((hour) => hour.humidity)),
      sparkGust: sparkline(hours24.map((hour) => hour.gust)),
      humidityStatus: 'CRÍTICO',
      humidityValueClass: 'value-danger',
      fireRisk,
      gaugeCircumference: 2 * Math.PI * 33,
      gaugeOffset: 2 * Math.PI * 33 * (1 - fireRisk.score / 100),
      activeRisk: fireRisk,
      contextLine: 'Sensação térmica de 46,0 °C e vento efetivo de 67 km/h.'
    }))

    expect(summary.maxTemp).toBe(41)
    expect(summary.maxGust).toBe(67)
    expect(html).toContain('Máx. 72h <b class="metric-max">41,0 °C</b>')
    expect(html).toContain('Rajada máx. 72h')
    expect(html).toContain('<span class="text-slate-400"><b class="metric-max">67</b> km/h</span>')
    expect(html).toContain('Mín. 72h <b class="metric-min">')
    expect(html).not.toContain('Máx. 72h <b>-- °C</b>')
    expect(html).not.toContain('<span class="text-slate-400"><b class="metric-max">--</b> km/h</span>')
    expect(warnings).toEqual([])
  })
})
