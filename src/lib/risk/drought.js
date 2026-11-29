import { clamp, formatInteger, formatNumber } from '../format.js'
import { clampScoreByLevel, levelMeta } from './shared.js'
import { computeFwi } from './fwi.js'

const LABEL = 'Seca / FWI'
const INSUFFICIENT = 'Dados insuficientes na previsão diária: o índice FWI não foi calculado e o risco foi mantido como baixo.'

const DIAGNOSTICS = {
  critico: 'O índice FWI ultrapassa 25 e indica seca extrema. A combinação de calor, ar seco, vento e ausência de chuva cria condições críticas para incêndios florestais.',
  alto: 'O índice FWI está entre 12 e 25. A seca avança e a probabilidade de propagação de incêndios exige vigilância reforçada.',
  moderado: 'O índice FWI está entre 5 e 12. Há sinais de ressecamento dos combustíveis, sem configurar ainda risco elevado.',
  baixo: 'O índice FWI está abaixo de 5. As condições de umidade e precipitação não indicam risco significativo de seca.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão da COMPDEC para nível VERMELHO e ativar a Sala de Situação com monitoramento contínuo do FWI.',
    'Intensificar o patrulhamento e a vigilância em áreas de vegetação, reservas e unidades de conservação.',
    'Suspender autorizações de queima, fogueiras e atividades que possam gerar faíscas em áreas rurais e de lazer.',
    'Posicionar equipes, viaturas, equipamentos de combate e pontos de água em prontidão imediata.',
    'Acionar o Corpo de Bombeiros, a polícia ambiental e as prefeituras para ações coordenadas de prevenção.',
    'Orientar a população a não atear fogo e a comunicar imediatamente qualquer foco ou fumaça à Defesa Civil.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e reforçar o monitoramento diário do índice FWI.',
    'Ampliar a fiscalização de queimadas e orientar produtores sobre o embargo de uso do fogo.',
    'Preparar equipes de combate, rádios e equipamentos para deslocamento rápido às áreas de maior risco.',
    'Verificar a disponibilidade de água, hidrantes e pontos de apoio para operações de combate.',
    'Reforçar a comunicação com escolas, comunidades rurais e órgãos estaduais sobre os sinais de risco.'
  ],
  moderado: [
    'Manter prontidão AMARELA e acompanhar a evolução do FWI e da precipitação nos próximos dias.',
    'Orientar equipes de campo a observar sinais de ressecamento da vegetação e acúmulo de material seco.',
    'Reforçar a divulgação das normas de prevenção e dos canais de denúncia de queimadas.',
    'Reavaliar a classificação na próxima sincronização de dados meteorológicos.'
  ],
  baixo: [
    'Manter prontidão VERDE e monitoramento contínuo das condições de umidade e precipitação.',
    'Preservar os canais de comunicação e os planos de resposta a incêndios atualizados.',
    'Registrar ocorrências de fogo e manter a rotina de inspeção das áreas monitoradas.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function reading(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function levelFor(fwi) {
  if (fwi < 5) return 'baixo'
  if (fwi < 12) return 'moderado'
  if (fwi <= 25) return 'alto'
  return 'critico'
}

function scoreFor(fwi, level) {
  return clampScoreByLevel(Math.round(clamp((fwi / 30) * 100, 0, 100)), level)
}

function signed(value) {
  return (value > 0 ? '+' : '') + formatNumber(value, 1)
}

export function evaluateDrought(weather, hotspots, location, context = {}) {
  const days = weather && Array.isArray(weather.daily) ? weather.daily : []
  const day = days[0] || {}
  const tempMax = reading(day.tempMax)
  const humidityMin = reading(day.humidityMin)
  const windMax = reading(day.windMax)
  const precipSum = reading(day.precipSum)
  const complete = [tempMax, humidityMin, windMax, precipSum].every((value) => value !== null)

  const indices = complete ? computeFwi({ tempMax, humidityMin, windMax, precipSum }) : null
  const level = complete ? levelFor(indices.fwi) : 'baixo'
  const score = complete ? scoreFor(indices.fwi, level) : 0
  const inputs = complete
    ? {
        fwi: indices.fwi,
        ffmc: indices.ffmc,
        dmc: indices.dmc,
        dc: indices.dc,
        isi: indices.isi,
        bui: indices.bui,
        tempMax,
        humidityMin,
        windMax,
        precipSum
      }
    : { fwi: null }

  const narrative = [DIAGNOSTICS[level]]
  if (complete) {
    narrative.push(
      'Índice FWI de ' + formatNumber(indices.fwi, 1) +
      ' (FFMC ' + formatNumber(indices.ffmc, 1) +
      ', DMC ' + formatNumber(indices.dmc, 1) +
      ', DC ' + formatNumber(indices.dc, 1) +
      ', ISI ' + formatNumber(indices.isi, 1) +
      ', BUI ' + formatNumber(indices.bui, 1) +
      '), com temperatura máxima de ' + formatNumber(tempMax, 1) + ' °C' +
      ', umidade mínima de ' + formatInteger(humidityMin) + '%' +
      ', vento máximo de ' + formatInteger(windMax) + ' km/h' +
      ' e precipitação de ' + formatNumber(precipSum, 1) + ' mm.'
    )
  } else {
    narrative.push(INSUFFICIENT)
  }

  const anomaly = context && context.anomaly
  if (anomaly) {
    const tempAnomaly = reading(anomaly.tempAnomaly)
    inputs.tempAnomaly = tempAnomaly
    narrative.push(tempAnomaly === null
      ? 'Anomalia térmica dos últimos 30 dias indisponível na resposta do arquivo climático.'
      : 'Anomalia térmica de ' + signed(tempAnomaly) + ' °C em relação à média dos últimos 30 dias.')
  }

  return {
    id: 'drought',
    label: LABEL,
    level,
    score,
    meta: levelMeta(level),
    criteria: complete ? { fwi: indices.fwi > 25, dry: level === 'critico' || level === 'alto' } : { fwi: false, dry: false },
    inputs,
    narrative,
    peak: null,
    actions: ACTIONS[level]
  }
}
