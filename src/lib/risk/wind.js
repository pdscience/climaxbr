import { formatEmission } from '../datetime.js'
import { clamp, formatInteger, formatNumber, numeric } from '../format.js'
import { getUpcomingHours } from '../forecast.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from './shared.js'

const LABEL = 'Ventos fortes'

const DIAGNOSTICS = {
  critico: 'Os três indicadores de vento estão no limite crítico. As rajadas superam amplamente o vento sustentado, com alto risco de queda de árvores, danos em telhados e interrupção de redes aéreas.',
  alto: 'Dois indicadores de vento atingiram o limite crítico. Há risco de rajadas intensas com queda de galhos e estruturas temporárias, especialmente em áreas arborizadas.',
  moderado: 'Pelo menos um indicador de atenção está presente. O vento ainda não configura o cenário crítico, mas pode se intensificar e exigir cuidados com estruturas expostas.',
  baixo: 'Não há previsão de ventos fortes nas próximas 24 horas. A vigilância das condições de vento e das áreas arborizadas segue contínua.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão da COMPDEC para nível VERMELHO e ativar a Sala de Situação com monitoramento contínuo das rajadas.',
    'Interditar vias com árvores, placas ou estruturas caídas; sinalizar desvios e impedir o acesso do público.',
    'Acionar equipes de manejo de árvores e resgate com motosserras, EPI e viaturas em prontidão imediata.',
    'Suspender eventos ao ar livre, obras em altura e içamento de cargas; orientar a população a evitar áreas arborizadas.',
    'Notificar concessionárias de energia e telecomunicações sobre o risco de queda de redes e postes.',
    'Reforçar a comunicação sobre abrigos e canais de emergência da Defesa Civil.',
    'Registrar horário, local e danos causados pelo vento para o relatório pós-incidente.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e manter equipes de resgate e manejo de árvores de sobreaviso.',
    'Inspecionar árvores de grande porte, placas, tapumes e estruturas temporárias em vias públicas.',
    'Preparar motosserras, EPI, iluminação de emergência e viaturas para atuação rápida em bloqueios.',
    'Orientar obras e eventos a suspender atividades em altura e a fixar materiais soltos.',
    'Acionar a COMPDEC e as concessionárias de energia para acompanhamento das redes aéreas.'
  ],
  moderado: [
    'Manter prontidão AMARELA e acompanhar a relação entre rajadas e vento sustentado.',
    'Verificar poda preventiva de galhos, fixação de placas e condições das estruturas temporárias.',
    'Revisar rádios, baterias e equipamentos das equipes de campo para atuação em áreas de vento.',
    'Reavaliar a classificação na próxima sincronização de dados meteorológicos.'
  ],
  baixo: [
    'Manter prontidão VERDE e monitoramento contínuo do vento e das rajadas.',
    'Executar inspeção preventiva de árvores e estruturas em áreas de grande circulação.',
    'Registrar ocorrências relacionadas ao vento e manter os canais da COMPDEC ativos.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function scoreReading(weather) {
  const hours = getUpcomingHours(weather, 24)
  let gustMax = 0
  let windMax = 0
  hours.forEach((hour) => {
    gustMax = Math.max(gustMax, numeric(hour && hour.gust, 0))
    windMax = Math.max(windMax, numeric(hour && hour.wind, 0))
  })
  const gustRatio = gustMax / Math.max(windMax, 1)
  const criteria = {
    gust: gustMax >= 60,
    wind: windMax >= 40,
    gustRatio: gustRatio >= 1.4
  }
  const metCount = Object.values(criteria).filter(Boolean).length
  const attention = gustMax >= 40 || windMax >= 25
  const level = levelFromCriteria(metCount, attention)
  let score = Math.round(
    clamp((gustMax / 90) * 45, 0, 45) +
    clamp((windMax / 60) * 35, 0, 35) +
    clamp((gustRatio - 1) / 0.8, 0, 1) * 20
  )
  if (metCount === 2) score = Math.max(score, 72)
  if (metCount === 3) score = Math.max(score, 92)
  score = clampScoreByLevel(score, level)

  return { level, score, criteria, gustMax, windMax, gustRatio }
}

export function evaluateWind(weather, hotspots, location) {
  const result = scoreReading(weather)
  const peak = peekHour(weather, (hour) => hour && hour.gust)
  const narrative = [
    DIAGNOSTICS[result.level],
    'Rajada máxima de ' + formatInteger(result.gustMax) + ' km/h, vento sustentado de ' + formatInteger(result.windMax) + ' km/h e razão rajada/vento de ' + formatNumber(result.gustRatio, 1) + '.'
  ]
  if (peak) narrative.push('A tendência das próximas horas indica janela de maior risco em ' + formatEmission(peak) + '.')

  return {
    id: 'wind',
    label: LABEL,
    level: result.level,
    score: result.score,
    meta: levelMeta(result.level),
    criteria: result.criteria,
    inputs: {
      gustMax: result.gustMax,
      windMax: result.windMax,
      gustRatio: result.gustRatio
    },
    narrative,
    peak,
    actions: ACTIONS[result.level]
  }
}
