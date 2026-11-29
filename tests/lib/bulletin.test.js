import { describe, expect, it } from 'vitest'
import { actionsFor, buildBulletin, buildDispatch } from '../../src/lib/bulletin.js'
import { evaluateFire } from '../../src/lib/risk/fire.js'
import { RISK_MODULES, evaluateRisk } from '../../src/lib/risk/registry.js'

const location = {
  name: 'Dourados',
  uf: 'MS',
  state: 'Mato Grosso do Sul',
  lat: -22.22111,
  lon: -54.80556
}

const current = {
  time: '2026-11-28T12:00',
  temp: 41.8,
  apparent: 45.2,
  humidity: 18,
  precip: 0,
  wind: 38,
  windDir: 270,
  gust: 56,
  cloud: 10,
  description: 'Céu limpo'
}

const weather = {
  current,
  hourly: [
    { time: '2026-11-28T12:00', temp: 41.8, apparent: 45.2, humidity: 18, precip: 65, probability: 90, cape: 2600, code: 95, wind: 38, gust: 56, windDir: 270 },
    { time: '2026-11-28T15:00', temp: 42.3, apparent: 46, humidity: 15, precip: 30, probability: 85, cape: 3000, code: 96, wind: 40, gust: 62, windDir: 280 }
  ],
  daily: [{ time: '2026-11-28', humidityMin: 15, uvMax: 12 }]
}

const summary = {
  maxTemp: 42.3,
  minHumidity: 15,
  maxGust: 62,
  maxWind: 40,
  peakTime: '2026-11-28T15:00',
  peakRisk: null,
  criticalCount: 1
}

const fireRisk = evaluateFire(weather, [], location)

function makeCtx(overrides = {}) {
  return {
    risk: fireRisk,
    riskId: 'fire',
    current,
    location,
    summary,
    hotspots: [],
    downwindDirection: 270,
    timezone: 'America/Campo_Grande',
    utcOffsetSeconds: -14400,
    localNowText: '28/11/2026 12:00',
    zuluNowText: '28/11/2026 16:00',
    reference: 'SF-TEST',
    simulation: false,
    ...overrides
  }
}

const SECTIONS = [
  '1. SITUAÇÃO METEOROLÓGICA ATUAL',
  '2. DIAGNÓSTICO E COMPORTAMENTO PREVISTO',
  '3. INDICADORES E CLASSIFICAÇÃO DE RISCO',
  '4. AÇÕES PREVENTIVAS E DE PRONTIDÃO RECOMENDADAS',
  '5. COMUNICAÇÃO E PROTEÇÃO DA POPULAÇÃO',
  '6. LIMITAÇÕES, FONTES E RESSALVAS',
  '7. ENCAMINHAMENTO'
]

function expectSections(text) {
  SECTIONS.forEach((section) => {
    expect(text).toMatch(new RegExp('^' + section + '$', 'm'))
  })
}

describe('buildBulletin — ramo fire portado do legado', () => {
  it('emite o boletim completo com o contrato { text, dispatch, reference }', () => {
    const result = buildBulletin(makeCtx())

    expect(result.text).toContain('BOLETIM Nº: SF-TEST')
    expect(result.text).toContain('CLASSIFICAÇÃO DE RISCO: CRÍTICO / EXTREMO')
    expect(result.text).toContain('1.1 Temperatura do ar: 41,8 °C')
    expect(result.text).toContain('3.1 Temperatura ≥ 30 °C: ATENDIDO')
    expect(result.text.endsWith('--- FIM DO BOLETIM ---')).toBe(true)
    expect(result.reference).toBe('SF-TEST')
    expect(typeof result.dispatch).toBe('string')
  })

  it('preserva linhas textuais do boletim de queimadas do legado', () => {
    const text = buildBulletin(makeCtx()).text
    const anchors = [
      'BOLETIM PREVENTIVO E PLANO DE AÇÃO OPERACIONAL',
      'CLIMAXBR — SALA DE SITUAÇÃO / SISTEMA DE COMANDO DE INCIDENTES (SCI)',
      'CLASSIFICAÇÃO: USO OPERACIONAL — DEFESA CIVIL / CORPO DE BOMBEIROS MILITAR',
      '2.5 A taxa de propagação não é convertida em km/h neste parecer',
      '4.9 Registrar o nível de prontidão, horário de acionamento, recursos mobilizados e responsável em livro de ocorrência / Sala de Situação.',
      '5.4 Preparar abrigos climatizados, pontos de distribuição de água e fluxo de atendimento para síndromes respiratórias e hipertermia.',
      '6.1 Este boletim é apoio à decisão e não substitui a avaliação presencial do comandante do incidente, o Plano de Contingência municipal nem os protocolos estaduais.',
      '6.4 O índice 30-30-30 é um indicador operacional preventivo.',
      '7.1 Encaminhar ao comandante do GBM, à Coordenadoria Municipal de Proteção e Defesa Civil (COMPDEC) e à Sala de Situação estadual.',
      '7.3 Em emergência real, acionar CBM 193 e Defesa Civil 199. Não aguardar atualização automática do painel.',
      'Documento gerado automaticamente pelo módulo de análise preventiva CLIMAXBR.'
    ]
    anchors.forEach((anchor) => expect(text).toContain(anchor))
    expect(text).toMatch(/^2\. DIAGNÓSTICO E COMPORTAMENTO PREVISTO DO FOGO$/m)
    expect(text).toMatch(/^3\. AVALIAÇÃO QUANTITATIVA 30-30-30$/m)
  })

  it('usa actionsFor do legado e numera as ações no boletim', () => {
    const actions = actionsFor('critico')

    expect(actions).toEqual(fireRisk.actions)
    expect(actions).toHaveLength(8)

    const text = buildBulletin(makeCtx()).text
    actions.forEach((action, index) => {
      expect(text).toContain('4.' + (index + 1) + ' ' + action)
    })
  })

  it('mantém buildDispatch e o despacho do boletim idênticos ao legado', () => {
    const ctx = makeCtx()
    const result = buildBulletin(ctx)
    const expected = buildDispatch({
      reference: ctx.reference,
      current: ctx.current,
      risk: ctx.risk,
      location: ctx.location,
      nearest: null,
      hotspots: ctx.hotspots,
      downwindDirection: ctx.downwindDirection,
      simulation: ctx.simulation
    })

    expect(result.dispatch).toBe(expected)
    expect(result.dispatch).toContain('*** CLIMAXBR / DESPACHO PREVENTIVO ***')
    expect(result.dispatch).toContain('CLASSIFICACAO: CRÍTICO / EXTREMO | INDICE ' + ctx.risk.score + '/100 | 30-30-30: 3/3')
    expect(result.dispatch).toContain('ACAO: PRONTIDAO VERMELHA; MOBILIZAR ABT/ABTS E VC')
    expect(result.dispatch.endsWith('*** FIM ***')).toBe(true)
  })

  it('arredonda score fracionário no boletim e no despacho de queimadas sem alterar RiskResult.score', () => {
    const fractional = 11.949333333333334
    const risk = { ...fireRisk, score: fractional }
    const result = buildBulletin(makeCtx({ risk }))

    expect(result.text).toContain('(ÍNDICE 12/100; 3/3 CRITÉRIOS 30-30-30)')
    expect(result.text).toContain('Índice operacional calculado: 12/100')
    expect(result.dispatch).toContain('INDICE 12/100')
    expect(result.text).not.toContain(String(fractional))
    expect(result.dispatch).not.toContain(String(fractional))
    expect(risk.score).toBe(fractional)
  })

  it('marca o despacho e o boletim como cenário simulado quando pedido', () => {
    const result = buildBulletin(makeCtx({ simulation: true }))

    expect(result.text).toContain('!!! CENÁRIO SIMULADO — TREINAMENTO E TESTE DE CADEIA DE COMANDO !!!')
    expect(result.text).toContain('6.5 CENÁRIO SINTÉTICO: temperaturas, umidade, vento e focos foram gerados internamente para treinamento.')
    expect(result.dispatch).toContain('ATENCAO: CENARIO SIMULADO PARA TREINAMENTO. NAO USAR EM DESPACHO REAL.')
  })
})

describe('buildBulletin — ramos genéricos (alagamento, tempestade, calor e vento)', () => {
  const ids = ['flood', 'storm', 'heat', 'wind']

  ids.forEach((id) => {
    it(id + ': inclui seções 1 a 7, narrativa, ações, 193/199 e rótulo explícito do indicador de queimadas na janela de pico', () => {
      const risk = evaluateRisk(id, weather, [], location)
      const result = buildBulletin(makeCtx({ riskId: id, risk, simulation: true }))

      expect(result.text).toContain('CENÁRIO SIMULADO')
      risk.narrative.forEach((line) => expect(result.text).toContain(line))
      expect(result.text).toContain(risk.actions[0])
      const fireLines = result.text.split('\n').filter((line) => line.includes('30-30-30'))
      expect(fireLines).toHaveLength(1)
      expect(fireLines[0]).toMatch(/^1\.6 Janela de pico/)
      expect(fireLines[0]).toContain('queimadas')
      expect(result.text).toContain('193')
      expect(result.text).toContain('199')
      expect(result.text.endsWith('--- FIM DO BOLETIM ---')).toBe(true)
      expectSections(result.text)
      expect(result.reference).toBe('SF-TEST')
    })

    it(id + ': o despacho identifica o sistema e o fenômeno ativo', () => {
      const risk = evaluateRisk(id, weather, [], location)
      const result = buildBulletin(makeCtx({ riskId: id, risk, simulation: true }))

      expect(result.dispatch).toContain('*** CLIMAXBR ***')
      expect(result.dispatch).toContain(risk.label)
      expect(result.dispatch).toContain(risk.meta.label)
      expect(result.dispatch).not.toContain('30-30-30')
      expect(result.dispatch).toContain('ATENCAO: CENARIO SIMULADO PARA TREINAMENTO. NAO USAR EM DESPACHO REAL.')
      expect(result.dispatch.endsWith('*** FIM ***')).toBe(true)
    })
  })

  it('mantém verbatim a linha 1.6 do boletim de queimadas', () => {
    const ctx = makeCtx({ summary: { ...summary, peakRisk: fireRisk } })
    const line = buildBulletin(ctx).text.split('\n').find((row) => row.startsWith('1.6 '))

    expect(line).toBe('1.6 Janela de pico: 28/11/2026 15:00, com classificação CRÍTICO / EXTREMO.')
  })

  it('rotula o pico de queimadas como indicador adicional quando o risco ativo é alagamento baixo', () => {
    const dryWeather = {
      current: { time: '2026-11-28T12:00', temp: 28, humidity: 60, precip: 0 },
      hourly: [{ time: '2026-11-28T12:00', precip: 0, probability: 0 }],
      daily: []
    }
    const flood = evaluateRisk('flood', dryWeather, [], location)
    expect(flood.level).toBe('baixo')
    expect(flood.score).toBe(0)

    const ctx = makeCtx({ riskId: 'flood', risk: flood, summary: { ...summary, peakRisk: fireRisk } })
    const result = buildBulletin(ctx)
    const line = result.text.split('\n').find((row) => row.startsWith('1.6 '))

    expect(line).toContain('28/11/2026 15:00')
    expect(line).toContain(fireRisk.meta.label)
    expect(line).toMatch(/indicador adicional/i)
    expect(line).toMatch(/queimadas/)
    expect(line).toContain('30-30-30')
    expect(result.text).toContain('FENÔMENO: Alagamento')
    expect(result.text).toContain('CLASSIFICAÇÃO DE RISCO: RISCO BAIXO (ÍNDICE 0/100)')
    expect(result.text).not.toContain('CLASSIFICAÇÃO DE RISCO: ' + fireRisk.meta.label)
  })

  it('resolve o rótulo do despacho genérico pelo id do risco quando ctx.riskId falta', () => {
    const wind = { ...evaluateRisk('wind', weather, [], location) }
    delete wind.label
    const result = buildBulletin(makeCtx({ riskId: undefined, risk: wind }))

    expect(result.dispatch).toContain('Ventos fortes')
  })

  it('omite o aviso de simulação fora do cenário sintético', () => {
    const risk = evaluateRisk('flood', weather, [], location)
    const result = buildBulletin(makeCtx({ riskId: 'flood', risk, simulation: false }))

    expect(result.text).not.toContain('CENÁRIO SIMULADO')
    expect(result.text).toContain('6.5 Dados meteorológicos sujeitos a erro de modelo')
    expect(result.text).toContain('apoio à decisão')
    expect(result.dispatch).not.toContain('CENARIO SIMULADO')
  })

  it('resolve o rótulo pelo RISK_MODULES quando o risco não traz label', () => {
    const risk = { ...evaluateRisk('wind', weather, [], location) }
    delete risk.label
    const result = buildBulletin(makeCtx({ riskId: 'wind', risk }))

    expect(RISK_MODULES.find((module) => module.id === 'wind').label).toBe('Ventos fortes')
    expect(result.dispatch).toContain('Ventos fortes')
    expect(result.text).toContain('FENÔMENO: Ventos fortes')
  })

  it('arredonda score fracionário no boletim e no despacho genérico sem alterar RiskResult.score', () => {
    const fractional = 11.949333333333334
    const risk = { ...evaluateRisk('smoke', weather, [], location), score: fractional }
    const result = buildBulletin(makeCtx({ risk, riskId: 'smoke' }))

    expect(result.text).toContain('(ÍNDICE 12/100)')
    expect(result.text).toContain('Índice operacional calculado: 12/100')
    expect(result.dispatch).toContain('INDICE 12/100')
    expect(result.text).not.toContain(String(fractional))
    expect(result.dispatch).not.toContain(String(fractional))
    expect(risk.score).toBe(fractional)
  })

  it('rótula em pt-BR os critérios fwi e dry do risco de seca no boletim exportado', () => {
    const risk = evaluateRisk('drought', weather, [], location)
    const result = buildBulletin(makeCtx({ risk, riskId: 'drought' }))

    expect(result.text).toContain('Índice FWI')
    expect(result.text).toContain('Ressecamento dos combustíveis')
    expect(result.text).not.toMatch(/^3\.\d+ fwi:/m)
    expect(result.text).not.toMatch(/^3\.\d+ dry:/m)
    expect(result.text).toContain('Índice operacional calculado: ' + risk.score + '/100')
  })
})

describe('buildBulletin — sem telemetria', () => {
  it('devolve verbatim o texto de espera e o despacho do legado', () => {
    const result = buildBulletin(makeCtx({ risk: null, riskId: null }))

    expect(result.text).toBe(
      'BOLETIM PREVENTIVO E PLANO DE AÇÃO OPERACIONAL\n' +
      'CLIMAXBR — SALA DE SITUAÇÃO\n\n' +
      'AGUARDANDO TELEMETRIA METEOROLÓGICA\n\n' +
      'Não há dados válidos para emitir parecer. Verifique a conexão com a API Open-Meteo, aguarde a sincronização ou ative o cenário crítico simulado para treinamento.\n\n' +
      'Em emergência real, acione imediatamente o CBM (193) e a Defesa Civil (199).'
    )
    expect(result.dispatch).toBe(
      '*** CLIMAXBR ***\nSEM TELEMETRIA VÁLIDA. VERIFICAR CONEXÃO E SINCronizar ANTES DE QUALQUER DESPACHO.'
    )
    expect(result.reference).toBe('SF-TEST')
  })
})
