import { formatEmission } from '../datetime.js'
import { clamp, formatInteger, formatNumber, numeric } from '../format.js'
import { getUpcomingHours } from '../forecast.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from './shared.js'

const LABEL = 'Alagamento'

const DIAGNOSTICS = {
  critico: 'Os três indicadores de chuva estão no limite crítico. A drenagem urbana pode ser rapidamente sobrepujada, com alagamento de vias, áreas baixas e passagens sob viadutos em poucos minutos.',
  alto: 'Dois indicadores de chuva atingiram o limite crítico. Há possibilidade de acúmulo em pontos de drenagem lenta e de transbordo em córregos e galerias nas próximas horas.',
  moderado: 'Pelo menos um indicador de atenção está presente. A chuva ainda não configura o cenário crítico, mas pode evoluir para alagamentos localizados se a intensidade se mantiver.',
  baixo: 'Não há indícios de chuva intensa nas próximas 24 horas. O monitoramento dos níveis dos córregos e da drenagem segue contínuo.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão da COMPDEC para nível VERMELHO e ativar a Sala de Situação com representantes da Defesa Civil, trânsito e saneamento.',
    'Interditar preventivamente vias alagadas, passagens de nível e áreas sob viadutos; sinalizar desvios e impedir o trânsito de veículos e pedestres.',
    'Acionar equipes de drenagem para desobstruir bocas de lobo, galerias e canaletas, com prioridade nos pontos de histórico de alagamento.',
    'Posicionar bombas de recalque, mangueiras e viaturas de resgate em áreas de risco, com guarnição em prontidão imediata.',
    'Notificar moradores de áreas baixas e estabelecimentos comerciais para proteger bens e evitar estacionamento em vias sujeitas a enchente.',
    'Registrar horário, local e extensão dos alagamentos para o relatório pós-incidente.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e manter equipe de drenagem e resgate de sobreaviso.',
    'Inspecionar bocas de lobo, galerias e saídas de água pluvial nos bairros de maior vulnerabilidade.',
    'Preparar bombas, mangueiras, EPI e iluminação de emergência para atuação rápida em pontos de acúmulo.',
    'Reforçar a sinalização de vias com histórico de alagamento e orientar o trânsito a evitar esses trechos.',
    'Acionar a COMPDEC e informar a tendência de chuva às equipes operacionais.'
  ],
  moderado: [
    'Manter prontidão AMARELA e acompanhar a evolução das precipitações e dos níveis dos córregos.',
    'Verificar drenagem, bombas e acessos aos pontos críticos antes do aumento da chuva.',
    'Orientar a população a não disposar lixo em bocas de lobo e a evitar travessias de áreas alagadas.',
    'Reavaliar a classificação na próxima sincronização de dados meteorológicos.'
  ],
  baixo: [
    'Manter prontidão VERDE e monitoramento contínuo das condições de chuva.',
    'Executar limpeza preventiva de bocas de lobo e galerias em pontos de drenagem lenta.',
    'Registrar ocorrências de drenagem e manter os canais de comunicação com a COMPDEC ativos.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function scoreReading(weather) {
  const hours = getUpcomingHours(weather, 24)
  let rain24h = 0
  let peakHourly = 0
  let maxProbability = 0
  hours.forEach((hour) => {
    const precip = numeric(hour && hour.precip, 0)
    rain24h += precip
    peakHourly = Math.max(peakHourly, precip)
    maxProbability = Math.max(maxProbability, numeric(hour && hour.probability, 0))
  })
  const criteria = {
    rain24h: rain24h >= 100,
    peakHourly: peakHourly >= 20,
    maxProbability: maxProbability >= 80
  }
  const metCount = Object.values(criteria).filter(Boolean).length
  const attention = rain24h >= 50 || peakHourly >= 10 || maxProbability >= 60
  const level = levelFromCriteria(metCount, attention)
  let score = Math.round(
    clamp((rain24h / 150) * 45, 0, 45) +
    clamp((peakHourly / 40) * 35, 0, 35) +
    clamp((maxProbability / 100) * 20, 0, 20)
  )
  if (metCount === 2) score = Math.max(score, 72)
  if (metCount === 3) score = Math.max(score, 92)
  score = clampScoreByLevel(score, level)

  return { level, score, criteria, rain24h, peakHourly, maxProbability }
}

export function evaluateFlood(weather, hotspots, location) {
  const result = scoreReading(weather)
  const peak = peekHour(weather, (hour) => hour && hour.precip)
  const narrative = [
    DIAGNOSTICS[result.level],
    'Precipitação acumulada de ' + formatNumber(result.rain24h, 1) + ' mm em 24 h, pico horário de ' + formatNumber(result.peakHourly, 1) + ' mm/h e probabilidade máxima de ' + formatInteger(result.maxProbability) + '%.'
  ]
  if (peak) narrative.push('A tendência das próximas horas indica janela de maior risco em ' + formatEmission(peak) + '.')

  return {
    id: 'flood',
    label: LABEL,
    level: result.level,
    score: result.score,
    meta: levelMeta(result.level),
    criteria: result.criteria,
    inputs: {
      rain24h: result.rain24h,
      peakHourly: result.peakHourly,
      maxProbability: result.maxProbability
    },
    narrative,
    peak,
    actions: ACTIONS[result.level]
  }
}
