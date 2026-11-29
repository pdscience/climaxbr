import { formatEmission } from '../datetime.js'
import { clamp, formatInteger, numeric } from '../format.js'
import { getUpcomingHours } from '../forecast.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from './shared.js'

const LABEL = 'Tempestade'
const THUNDER_CODES = [95, 96, 99]
const CAPE_UNAVAILABLE = 'CAPE indisponível na resposta da API'

const DIAGNOSTICS = {
  critico: 'Os três indicadores de tempestade estão no limite crítico. A atmosfera reúne energia potencial elevada, trovoada e rajadas fortes, com risco de granizo, quedas de árvores e danos à infraestrutura.',
  alto: 'Dois indicadores de tempestade atingiram o limite crítico. Há condições para trovoadas intensas e rajadas que podem comprometer estruturas, árvores e redes aéreas.',
  moderado: 'Pelo menos um indicador de atenção está presente. O cenário ainda não configura tempestade severa, mas pode se intensificar com o aquecimento diurno.',
  baixo: 'Não há sinais de tempestade nas próximas 24 horas. A vigilância meteorológica e os canais de alerta permanecem ativos.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão da COMPDEC para nível VERMELHO e ativar a Sala de Situação com monitoramento radar e meteorológico contínuo.',
    'Suspender atividades ao ar livre em escolas, praças e eventos públicos; orientar a população a buscar abrigo seguro.',
    'Desligar e proteger equipamentos eletrônicos e cortar energia de áreas expostas a raios e quedas de árvores.',
    'Posicionar viaturas de resgate e equipes de manejo de árvores em prontidão, com EPI e equipamentos de corte.',
    'Interditar vias com risco de queda de árvores, placas e estruturas; reforçar a sinalização noturna.',
    'Acionar concessionárias de energia e telecomunicações para restabelecimento rápido de redes danificadas.',
    'Registrar horário e local de raios, granizo e rajadas para o relatório pós-incidente.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e manter equipes de resgate e manejo de árvores de sobreaviso.',
    'Alertar escolas, postos de saúde e eventos ao ar livre para suspender atividades ao sinal de raios ou trovoada.',
    'Verificar prontidão de rádios, geradores, iluminação de emergência e equipamentos de proteção individual.',
    'Reforçar a fiscalização de áreas com árvores de grande porte e estruturas temporárias instáveis.',
    'Acionar a COMPDEC e as concessionárias de energia para acompanhamento das redes aéreas.'
  ],
  moderado: [
    'Manter prontidão AMARELA e acompanhar a evolução do CAPE e da incidência de raios.',
    'Revisar abrigos, rádios e planos de comunicação com escolas e unidades de saúde.',
    'Orientar equipes de campo a interromper trabalhos em áreas abertas ao primeiro sinal de trovoada.',
    'Reavaliar a classificação na próxima sincronização de dados meteorológicos.'
  ],
  baixo: [
    'Manter prontidão VERDE e vigilância meteorológica contínua.',
    'Verificar rádios, baterias e canais de alerta da COMPDEC e das equipes operacionais.',
    'Registrar a passagem de sistemas, raios e granizo e manter atualizado o plano de abrigos temporários.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function nullable(value) {
  if (value === null || value === undefined || value === '') return null
  return numeric(value, null)
}

function scoreReading(weather) {
  const hours = getUpcomingHours(weather, 24)
  let capeMax = null
  let gustMax = 0
  let hasThunder = false
  hours.forEach((hour) => {
    const cape = nullable(hour && hour.cape)
    if (cape !== null && (capeMax === null || cape > capeMax)) capeMax = cape
    gustMax = Math.max(gustMax, numeric(hour && hour.gust, 0))
    if (THUNDER_CODES.includes(Number(hour && hour.code))) hasThunder = true
  })
  const criteria = {
    cape: capeMax !== null && capeMax >= 2000,
    thunder: hasThunder,
    gust: gustMax >= 50
  }
  const metCount = Object.values(criteria).filter(Boolean).length
  const attention = (capeMax !== null && capeMax >= 1000) || hasThunder || gustMax >= 35
  const level = levelFromCriteria(metCount, attention)
  const capeTerm = capeMax === null ? 0 : clamp((capeMax / 3000) * 40, 0, 40)
  let score = Math.round(capeTerm + (hasThunder ? 40 : 0) + clamp((gustMax / 80) * 20, 0, 20))
  if (metCount === 2) score = Math.max(score, 72)
  if (metCount === 3) score = Math.max(score, 92)
  score = clampScoreByLevel(score, level)

  return { level, score, criteria, capeMax, hasThunder, gustMax }
}

export function evaluateStorm(weather, hotspots, location) {
  const result = scoreReading(weather)
  const peak = peekHour(weather, (hour) => hour && hour.cape)
  let measurement = 'CAPE máximo de ' + (result.capeMax === null ? '--' : formatInteger(result.capeMax)) + ' J/kg'
  if (result.capeMax === null) measurement += '; ' + CAPE_UNAVAILABLE
  measurement += ', ' + (result.hasThunder ? 'trovoada prevista nas próximas 24 h' : 'sem trovoada prevista nas próximas 24 h') + ' e rajada máxima de ' + formatInteger(result.gustMax) + ' km/h.'
  const narrative = [DIAGNOSTICS[result.level], measurement]
  if (peak) narrative.push('A tendência das próximas horas indica janela de maior risco em ' + formatEmission(peak) + '.')

  return {
    id: 'storm',
    label: LABEL,
    level: result.level,
    score: result.score,
    meta: levelMeta(result.level),
    criteria: result.criteria,
    inputs: {
      capeMax: result.capeMax,
      hasThunder: result.hasThunder,
      gustMax: result.gustMax
    },
    narrative,
    peak,
    actions: ACTIONS[result.level]
  }
}
