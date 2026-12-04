import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App.vue'
import AppHeader from '../../src/components/AppHeader.vue'
import OperationalContext from '../../src/components/OperationalContext.vue'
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

const formattedContext = {
  simulated: false,
  tempAnomaly: '2,3 °C',
  precip30d: '18,4 mm',
  dryDays: '21 dias',
  meanTemp: '27,1 °C',
  pm25: '42,0 µg/m³',
  pm10: '70,0 µg/m³',
  usAqi: '96',
  airSource: 'Open-Meteo Air Quality',
  anomalySource: 'Open-Meteo Archive'
}

const simulatedContext = {
  simulated: true,
  tempAnomaly: '--',
  precip30d: '--',
  dryDays: '--',
  meanTemp: '--',
  pm25: '--',
  pm10: '--',
  usAqi: '--',
  airSource: '--',
  anomalySource: '--'
}

const headerProps = {
  localClock: '12:00:00',
  zuluClock: '15:00:00',
  localDateShort: '28 DE NOV',
  zuluDateShort: '28 DE NOV',
  localDateLong: 'SEXTA-FEIRA, 28 DE NOV DE 2026',
  lastSyncLabel: '12:00:00',
  utcOffsetLabel: 'UTC-04:00',
  simulation: false,
  weatherLoading: false,
  inpeLoading: false,
  api: {
    weather: { state: 'online', latency: 10, detail: '', at: null },
    inpe: { state: 'empty', latency: 12, detail: '', at: null }
  }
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

  it('mostra contexto e legenda explicativa', async () => {
    const html = await renderToString(createSSRApp(App))

    expect(html).toContain('CONTEXTO OPERACIONAL')
    expect(html).toContain('LEGENDA DOS INDICADORES')
    expect(html).toContain('FWI')
    expect(html).toContain('PM2.5')
    expect(warnings).toEqual([])
    expect(errors).toEqual([])
  })

  it('exibe os indicadores do contexto formatado e oculta os valores brutos na simulação', async () => {
    const air = { pm25: 999, pm10: 999, usAqi: 999, source: 'Open-Meteo Air Quality' }
    const anomaly = { tempAnomaly: 99, accumulatedPrecip: 99, dryDays: 99, meanTemp: 99 }
    const html = await renderToString(createSSRApp(OperationalContext, {
      context: formattedContext, air, anomaly, airState: 'online', anomalyState: 'online'
    }))

    expect(html).toContain('2,3 °C')
    expect(html).toContain('18,4 mm')
    expect(html).toContain('21 dias')
    expect(html).toContain('class="context-value tabular">42,0 µg/m³<')
    expect(html).toContain('class="context-value tabular">70,0 µg/m³<')
    expect(html).toContain('class="context-value tabular">96<')
    expect(html).toContain('Open-Meteo Archive')
    expect(warnings).toEqual([])

    const simulatedHtml = await renderToString(createSSRApp(OperationalContext, {
      context: simulatedContext, air, anomaly, airState: 'online', anomalyState: 'online'
    }))
    expect((simulatedHtml.match(/--/g) || []).length).toBeGreaterThanOrEqual(5)
    expect(simulatedHtml).not.toContain('999')
    expect(simulatedHtml).not.toContain('2,3 °C')
  })

  it('renderiza sete cartões com rótulo, nível, score e tendência', async () => {
    const risks = Object.values(evaluateAll(weather, [], DEFAULT_LOCATION))
    const ids = ['fire', 'flood', 'storm', 'heat', 'wind', 'drought', 'smoke']
    const scores = ids.reduce((acc, id) => { acc[id] = 42; return acc }, {})
    const history = [
      { at: '2026-11-27T12:00:00.000Z', scores },
      { at: '2026-11-28T12:00:00.000Z', scores }
    ]
    const html = await renderToString(createSSRApp(RiskSelector, { risks, activeRiskId: 'fire', history }))

    const labels = ['Queimadas', 'Alagamento', 'Tempestade', 'Onda de calor', 'Ventos fortes', 'Seca / FWI', 'Fumaça / Qualidade do ar']
    labels.forEach((label) => expect(html).toContain(label))
    expect((html.match(/class="(?=[^"]*\brisk-option\b)(?=[^"]*\brisk-surface\b)[^"]*"/g) || []).length).toBe(7)
    expect((html.match(/aria-pressed="true"/g) || []).length).toBe(1)
    expect((html.match(/class="sparkline risk-sparkline"/g) || []).length).toBe(7)
    risks.forEach((risk) => expect(html).toContain(String(risk.score)))
    expect(warnings).toEqual([])
  })

  it('arredonda o score fracionário exibido no cartão sem alterar o valor do risco', async () => {
    const fractional = 11.949333333333334
    const risk = { ...evaluateAll(weather, [], DEFAULT_LOCATION).smoke, score: fractional }
    const html = await renderToString(createSSRApp(RiskSelector, { risks: [risk], activeRiskId: 'smoke', history: [] }))

    expect(html).toContain('class="tabular risk-option-score">12<')
    expect(html).not.toContain(String(fractional))
    expect(risk.score).toBe(fractional)
    expect(warnings).toEqual([])
  })

  it('desenha a tendência de cada cartão a partir dos scores do histórico', async () => {
    const risks = Object.values(evaluateAll(weather, [], DEFAULT_LOCATION))
    const history = [
      { at: '2026-11-27T12:00:00.000Z', scores: { fire: 10 } },
      { at: '2026-11-28T12:00:00.000Z', scores: { fire: 90 } }
    ]
    const html = await renderToString(createSSRApp(RiskSelector, { risks, activeRiskId: 'fire', history }))

    expect((html.match(/class="sparkline risk-sparkline"/g) || []).length).toBe(7)
    expect(html).toContain('polyline points="4.0,34.0 156.0,4.0"')
    expect((html.match(/polyline points=""/g) || []).length).toBe(6)
    expect(html).toContain('TENDÊNCIA')
    expect(warnings).toEqual([])
  })

  it('oferece o botão de alertas apenas com a API de notificações disponível', async () => {
    const supported = await renderToString(createSSRApp(AppHeader, {
      ...headerProps,
      alertSettings: { available: true, permission: 'default', denied: false },
      alertEnabled: false
    }))
    expect(supported).toContain('Ativar alertas')

    const granted = await renderToString(createSSRApp(AppHeader, {
      ...headerProps,
      alertSettings: { available: true, permission: 'granted', denied: false },
      alertEnabled: true
    }))
    expect(granted).toContain('Alertas ativos')

    const unsupported = await renderToString(createSSRApp(AppHeader, {
      ...headerProps,
      alertSettings: { available: false, permission: 'unsupported', denied: false }
    }))
    const denied = await renderToString(createSSRApp(AppHeader, {
      ...headerProps,
      alertSettings: { available: false, permission: 'denied', denied: true }
    }))
    expect(unsupported).not.toContain('Ativar alertas')
    expect(denied).not.toContain('Ativar alertas')
    expect(warnings).toEqual([])
  })

  it('explica na legenda os sete riscos e as seis métricas de contexto', async () => {
    const html = await renderToString(createSSRApp(App))
    const legend = html.slice(html.indexOf('LEGENDA DOS INDICADORES'))

    const items = [
      'Queimadas', 'Alagamento', 'Tempestade', 'Onda de calor',
      'Ventos fortes', 'Seca / FWI', 'Fumaça / Qualidade do ar',
      'Anomalia térmica', 'Chuva 30 dias', 'Dias secos', 'PM2.5', 'PM10', 'AQI'
    ]
    items.forEach((item) => expect(legend).toContain(item))
    expect((legend.match(/<b class="legend-key-measure">Mede:<\/b>/g) || []).length).toBe(13)
    expect((legend.match(/<b class="legend-key-source">Fonte:<\/b>/g) || []).length).toBe(13)
    expect((legend.match(/<b class="legend-key-value">Valor alto:<\/b>/g) || []).length).toBe(13)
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

  it('cabeçalho sem o emblema mantém o título e os controles', async () => {
    const html = await renderToString(createSSRApp(AppHeader, headerProps))
    expect(html).not.toContain('rounded-xl border border-amber-500/40')
    expect(html).not.toContain('bg-emerald-400')
    expect(html).toContain('CLIMAX')
    expect(html).toContain('Simular cenário crítico')
    expect(html).toContain('Hora local')
  })

  it('expõe a navegação entre as três páginas', async () => {
    const html = await renderToString(createSSRApp(App))
    expect(html).toContain('href="#/"')
    expect(html).toContain('href="#/mapas"')
    expect(html).toContain('href="#/focos"')
    expect(html).toContain('Fontes / Chaves')
  })
})
