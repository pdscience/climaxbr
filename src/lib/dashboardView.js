import { formatInteger, formatNumber } from './format.js'

function finite(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value))
}

function number(value, formatter, digits) {
  if (!finite(value)) return '--'
  return digits === undefined ? formatter(value) : formatter(value, digits)
}

export function sparkline(values, width, height) {
  const w = width || 160
  const h = height || 38
  const pad = 4
  const nums = (values || []).map(Number).filter((value) => Number.isFinite(value))
  if (nums.length < 2) return { points: '', area: '' }
  let min = Math.min.apply(null, nums)
  let max = Math.max.apply(null, nums)
  if (max - min < 0.01) {
    max = min + 1
    min = min - 0.5
  }
  const points = nums.map((value, index) => {
    const x = pad + (index * (w - pad * 2) / (nums.length - 1))
    const y = h - pad - ((value - min) / (max - min)) * (h - pad * 2)
    return x.toFixed(1) + ',' + y.toFixed(1)
  }).join(' ')
  const bottom = (h - pad).toFixed(1)
  const area = pad.toFixed(1) + ',' + bottom + ' ' + points + ' ' + (w - pad).toFixed(1) + ',' + bottom
  return { points, area }
}

export function statusLabel(state) {
  const labels = {
    online: 'OPERACIONAL',
    loading: 'CONSULTANDO',
    error: 'INDISPONÍVEL',
    empty: 'SEM FOCOS',
    cache: 'CACHE LOCAL'
  }
  return labels[state] || 'AGUARDANDO'
}

export function statusDotClass(state) {
  return 'status-' + (state || 'loading')
}

export function dateLabels(now, timezone) {
  function format(options, zone) {
    return new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: zone }, options))
      .format(now).replace(/\./g, '').toUpperCase()
  }
  const short = { day: '2-digit', month: 'short' }
  const long = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }
  return {
    localDateShort: format(short, timezone),
    zuluDateShort: format(short, 'UTC'),
    localDateLong: format(long, timezone)
  }
}

export function riskContext(activeRiskId, activeRisk, current) {
  if (!activeRisk) return ''
  const inputs = activeRisk.inputs || {}
  const reading = current || {}
  if (activeRiskId === 'fire') {
    const apparent = finite(reading.apparent) ? reading.apparent : inputs.temp
    return 'Sensação térmica de ' + number(apparent, formatNumber, 1) + ' °C e vento efetivo de ' +
      number(inputs.effectiveWind, formatInteger) + ' km/h.'
  }
  if (activeRiskId === 'flood') {
    return 'Chuva de ' + number(inputs.rain24h, formatNumber, 1) + ' mm em 24 h e pico horário de ' +
      number(inputs.peakHourly, formatNumber, 1) + ' mm/h.'
  }
  if (activeRiskId === 'storm') {
    return 'CAPE máximo de ' + number(inputs.capeMax, formatInteger) + ' J/kg e rajada máxima de ' +
      number(inputs.gustMax, formatInteger) + ' km/h.'
  }
  if (activeRiskId === 'heat') {
    return 'Sensação térmica máxima de ' + number(inputs.apparentMax, formatNumber, 1) + ' °C.'
  }
  if (activeRiskId === 'wind') {
    return 'Rajada máxima de ' + number(inputs.gustMax, formatInteger) + ' km/h e vento sustentado de ' +
      number(inputs.windMax, formatInteger) + ' km/h.'
  }
  return ''
}

const CRITERIA_CONFIG = {
  fire: [
    ['temp', 'T ≥ 30 °C', (i) => number(i.temp, formatNumber, 1) + ' °C'],
    ['humidity', 'UR ≤ 30%', (i) => number(i.humidity, formatInteger) + '%'],
    ['wind', 'V ≥ 30 km/h', (i) => number(i.effectiveWind, formatInteger) + ' km/h']
  ],
  flood: [
    ['rain24h', 'Chuva 24 h ≥ 100 mm', (i) => number(i.rain24h, formatNumber, 1) + ' mm'],
    ['peakHourly', 'Pico horário ≥ 20 mm/h', (i) => number(i.peakHourly, formatNumber, 1) + ' mm/h'],
    ['maxProbability', 'Probabilidade ≥ 80%', (i) => number(i.maxProbability, formatInteger) + '%']
  ],
  storm: [
    ['cape', 'CAPE ≥ 2.000 J/kg', (i) => number(i.capeMax, formatInteger) + ' J/kg'],
    ['thunder', 'Trovoada em 24 h', (i) => (i.hasThunder ? 'Sim' : 'Não')],
    ['gust', 'Rajada ≥ 50 km/h', (i) => number(i.gustMax, formatInteger) + ' km/h']
  ],
  heat: [
    ['apparent', 'Sensação ≥ 40 °C', (i) => number(i.apparentMax, formatNumber, 1) + ' °C'],
    ['humidity', 'Umidade mín. ≤ 25%', (i) => number(i.humidityMin, formatInteger) + '%'],
    ['uv', 'Índice UV ≥ 11', (i) => number(i.uvMax, formatNumber, 1)]
  ],
  wind: [
    ['gust', 'Rajada ≥ 60 km/h', (i) => number(i.gustMax, formatInteger) + ' km/h'],
    ['wind', 'Vento ≥ 40 km/h', (i) => number(i.windMax, formatInteger) + ' km/h'],
    ['gustRatio', 'Razão rajada/vento ≥ 1,4', (i) => number(i.gustRatio, formatNumber, 1)]
  ]
}

export function criteriaRows(activeRisk) {
  if (!activeRisk) return []
  const config = CRITERIA_CONFIG[activeRisk.id]
  if (!config) return []
  const inputs = activeRisk.inputs || {}
  const criteria = activeRisk.criteria || {}
  return config.map(([key, label, format]) => ({
    label,
    value: format(inputs),
    on: Boolean(criteria[key])
  }))
}

function fireReading(activeRisk, simulation) {
  if (simulation) {
    return 'Cenário de treinamento com os três critérios 30-30-30 simultâneos: calor extremo, ar seco e vento forte. A cadeia de comando deve simular acionamento, mobilização e comunicação como em um evento real.'
  }
  if (!activeRisk) return 'Aguardando telemetria para leitura operacional do cenário.'
  if (activeRisk.level === 'critico') {
    return 'Os três critérios 30-30-30 estão simultaneamente atendidos. Qualquer ignição tende a evoluir com propagação rápida, spotting e forte geração de fumaça. Prioridade máxima para prevenção, fiscalização e prontidão.'
  }
  if (activeRisk.level === 'alto') {
    return 'Dois critérios críticos estão presentes. Há janela favorável a ignições e propagação rápida; recomenda-se antecipar recursos e restringir o uso do fogo.'
  }
  if (activeRisk.level === 'moderado') {
    return 'Condições de atenção presentes. Apesar de não configurar o cenário crítico, a combinação de calor, ar seco e vento exige vigilância e restrição preventiva.'
  }
  return 'Condições dentro da faixa de baixo risco. Manter patrulha preventiva, educação ambiental e monitoramento contínuo.'
}

function phenomenonReading(activeRisk, simulation) {
  const label = activeRisk.label || 'Fenômeno ativo'
  const level = activeRisk.meta && activeRisk.meta.label
  const narrative = Array.isArray(activeRisk.narrative)
    ? activeRisk.narrative.filter((line) => typeof line === 'string' && line.trim())
    : []
  const detail = narrative.length
    ? narrative.join(' ')
    : 'Aguardando telemetria para leitura operacional do cenário.'
  const reading = (level ? label + ' — ' + level + ': ' : label + ': ') + detail
  return simulation ? 'Cenário de treinamento — ' + reading : reading
}

export function operationalReading(activeRisk, simulation) {
  if (!activeRisk || !activeRisk.id || activeRisk.id === 'fire') {
    return fireReading(activeRisk, simulation)
  }
  return phenomenonReading(activeRisk, simulation)
}

export function peakInfo(timeline) {
  if (!timeline || !timeline.length) return { label: '--', css: '' }
  const peak = timeline.reduce((best, point) => (
    !best || point.risk.score > best.risk.score ? point : best
  ), null).risk
  const css = peak.level === 'critico' ? 'red'
    : (peak.level === 'alto' || peak.level === 'moderado') ? 'amber' : 'green'
  return { label: peak.meta.label, css }
}
