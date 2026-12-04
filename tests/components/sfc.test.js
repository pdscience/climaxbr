import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(process.cwd(), 'src/components')

const COMPONENTS = [
  'AppHeader.vue', 'LocationPanel.vue', 'TelemetryGrid.vue', 'OperationalContext.vue',
  'RiskSelector.vue', 'RiskAnalysis.vue', 'ForecastTimeline.vue', 'OperationalNotes.vue',
  'TacticalMap.vue', 'AppNav.vue', 'PageHeader.vue', 'ApiKeysPanel.vue',
  'WeatherLayerControls.vue', 'WeatherInfoCards.vue', 'WeatherTimeline.vue', 'MapLegend.vue',
  'FireSummary.vue', 'FireTable.vue', 'FireSourceCard.vue'
]

const VIEWS = ['DashboardView.vue', 'WeatherMapsView.vue', 'FireView.vue']

function loadView(name) {
  return loadComponent(name, resolve(process.cwd(), 'src/views'))
}

function loadComponent(name, directory = ROOT) {
  const filename = resolve(directory, name)
  const source = readFileSync(filename, 'utf8')
  const { descriptor, errors } = parse(source, { filename })
  expect(errors).toEqual([])
  const script = compileScript(descriptor, { id: name })
  const template = compileTemplate({
    id: name,
    filename,
    source: descriptor.template.content,
    compilerOptions: { bindingMetadata: script.bindings }
  })
  expect(template.errors).toEqual([])
  return { source, script, template }
}

function loadApp() {
  return loadComponent('App.vue', resolve(process.cwd(), 'src'))
}

describe('SFCs do painel', () => {
  it.each(COMPONENTS)('compila %s sem erros de script ou template', (name) => {
    expect(() => loadComponent(name)).not.toThrow()
  })

  it('compila App.vue sem erros', () => {
    expect(() => loadApp()).not.toThrow()
  })

  it.each(VIEWS)('compila %s sem erros de script ou template', (name) => {
    expect(() => loadView(name)).not.toThrow()
  })

  it('mantém o sprite SVG de ícones inline e sem CDN', () => {
    const { source } = loadApp()
    const symbols = [
      'i-flame', 'i-shield', 'i-thermometer', 'i-droplet', 'i-wind', 'i-gauge',
      'i-search', 'i-refresh', 'i-map-pin', 'i-crosshair', 'i-copy', 'i-download',
      'i-play', 'i-stop', 'i-layers', 'i-clock', 'i-globe', 'i-database',
      'i-alert', 'i-check', 'i-chevron', 'i-radio', 'i-arrow-up'
    ]
    symbols.forEach((id) => expect(source).toContain(`id="${id}"`))
    expect(source).not.toMatch(/unpkg\.com|cdn\.tailwindcss\.com|<script\s+src=|<link\s+[^>]*href="https:/)
  })

  it('monta as seções na ordem do legado', () => {
    const { source } = loadView('DashboardView.vue')
    const tags = [
      'TelemetryGrid', 'OperationalContext', 'RiskSelector', 'TacticalMap',
      'RiskAnalysis', 'ForecastTimeline', 'OperationalNotes', 'footer-note'
    ]
    const positions = tags.map((tag) => source.indexOf(tag))
    positions.forEach((position) => expect(position).toBeGreaterThanOrEqual(0))
    expect([...positions]).toEqual([...positions].sort((a, b) => a - b))

    const shell = loadApp().source
    const shellTags = ['AppHeader', 'AppNav', 'LocationPanel', 'DashboardView']
    const shellPositions = shellTags.map((tag) => shell.indexOf(tag))
    shellPositions.forEach((position) => expect(position).toBeGreaterThanOrEqual(0))
    expect([...shellPositions]).toEqual([...shellPositions].sort((a, b) => a - b))
  })

  it('passa todas as props e escuta os eventos de TacticalMap', () => {
    const { source } = loadView('DashboardView.vue')
    const props = [
      'hotspots', 'current', 'downwind-direction', 'map-error', 'location',
      'simulation', 'source-state', 'last-inpe-sync'
    ]
    props.forEach((prop) => expect(source).toMatch(new RegExp(`<TacticalMap[\\s\\S]*?:${prop}=`)))
    expect(source).toMatch(/<TacticalMap[\s\S]*?@error=/)
    expect(source).toMatch(/<TacticalMap[\s\S]*?@toggle-simulation=/)
  })

  it('define as props e emits exigidos do seletor, do header e do parecer', () => {
    const selector = loadComponent('RiskSelector.vue').script.content
    expect(selector).toContain('risks:')
    expect(selector).toContain('activeRiskId:')
    expect(selector).toContain('history:')
    expect(selector).toContain("'select'")

    const header = loadComponent('AppHeader.vue').script.content
    expect(header).toContain('alertSettings:')
    expect(header).toContain('alertEnabled:')
    expect(header).toContain("'request-alerts'")

    const analysis = loadComponent('RiskAnalysis.vue').script.content
    expect(analysis).toContain('activeRisk:')
    expect(analysis).toContain('bulletin:')
    expect(analysis).toContain('activeTab:')
    expect(analysis).toContain("'update:activeTab'")
    expect(analysis).toContain("'copy'")
    expect(analysis).toContain("'download'")
  })

  it('preserva classes e textos pt-BR das seções portadas', () => {
    const sources = COMPONENTS.map((name) => loadComponent(name).source).join('\n')
      + VIEWS.map((name) => loadView(name).source).join('\n')
      + loadApp().source
    const markers = [
      'panel location-panel', 'Área de vigilância', 'telemetry-card', 'Temperatura do ar',
      'Umidade relativa', 'Vento de superfície', 'Índice de risco', 'mapa-tatico',
      'Mapa tático de propagação', 'parecer-tatico', 'Parecer tático preventivo',
      'Boletim completo', 'Despacho rádio / WhatsApp', 'Exportar .txt',
      'tendencia-72h', 'Janela meteorológica de 72 horas', 'Notas operacionais',
      'Leitura do cenário', 'Vetor de propagação', 'Governança do dado',
      'SISTEMA DE APOIO À DECISÃO', 'Defesa Civil / Corpo de Bombeiros Militar'
    ]
    markers.forEach((marker) => expect(sources).toContain(marker))
  })

  it('usa apenas classes novas do seletor em style.css', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/style.css'), 'utf8')
    expect(css).toMatch(/\.risk-selector\b/)
    expect(css).toMatch(/\.risk-option\b/)
  })

  it('liga contexto, histórico e alertas nos componentes do painel', () => {
    const view = loadView('DashboardView.vue').source
    expect(view).toMatch(/<OperationalContext[\s\S]*?:context="operationalContext"/)
    expect(view).toMatch(/<OperationalContext[\s\S]*?:anomaly="anomaly"/)
    expect(view).toMatch(/<OperationalContext[\s\S]*?:air-state="airState"/)
    expect(view).toMatch(/<RiskSelector[\s\S]*?:history="riskHistory"/)

    const shell = loadApp().source
    expect(shell).toMatch(/<AppHeader[\s\S]*?:alert-settings="alertSettings"/)
    expect(shell).toMatch(/<AppHeader[\s\S]*?:alert-enabled="alertEnabled"/)
    expect(shell).toMatch(/<AppHeader[\s\S]*?@request-alerts=/)
  })

  it('mantém a legenda dentro do footer-note existente', () => {
    const { source } = loadView('DashboardView.vue')
    expect(source).toMatch(/<div class="footer-note[\s\S]*?<details[\s\S]*?LEGENDA DOS INDICADORES/)
    expect((source.match(/<details/g) || []).length).toBe(1)
  })

  it('prevê sete colunas responsivas e estilos do contexto e da legenda', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/style.css'), 'utf8')
    expect(css).toMatch(/\.risk-selector-grid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/)
    expect(css).toContain('repeat(7, minmax(0, 1fr))')
    expect(css).toMatch(/\.operational-context\b/)
    expect(css).toMatch(/\.risk-sparkline\b/)
    expect(css).toMatch(/\.legend-details\b/)
  })
})
