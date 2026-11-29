import { formatEmission } from '../datetime.js'
import { clamp, formatInteger, formatNumber, numeric } from '../format.js'
import { getUpcomingHours } from '../forecast.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from './shared.js'

const LABEL = 'Onda de calor'
const APPARENT_UNAVAILABLE = 'Temperatura aparente indisponível na resposta da API'

const DIAGNOSTICS = {
  critico: 'Os três indicadores de calor extremo estão no limite crítico. A combinação de temperatura aparente elevada, ar seco e radiação UV intensa coloca em risco trabalhadores expostos, idosos e crianças.',
  alto: 'Dois indicadores de calor atingiram o limite crítico. Há risco significativo de desidratação e insolação durante as horas mais quentes do dia.',
  moderado: 'Pelo menos um indicador de atenção está presente. O desconforto térmico já exige cuidados com hidratação e exposição ao sol, sem configurar ainda calor extremo.',
  baixo: 'Não há previsão de calor extremo nas próximas 24 horas. A vigilância das condições térmicas e da radiação UV segue contínua.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão da COMPDEC para nível VERMELHO e ativar a Sala de Situação com acompanhamento das condições térmicas.',
    'Abrir abrigos climatizados e pontos de hidratação em unidades de saúde, escolas e espaços públicos de acesso livre.',
    'Suspender ou interromper atividades físicas, obras e serviços externos nas horas de maior insolação; adotar escalas alternadas.',
    'Acionar SAMU, hospital de referência e unidades básicas de saúde para sobrecarga por desidratação e insolação.',
    'Orientar a população a aumentar a ingestão de água, usar proteção solar e evitar exposição direta entre 10 h e 16 h.',
    'Priorizar visitas domiciliares a idosos, crianças e pessoas com condições crônicas que vivem em áreas sem climatização.',
    'Registrar atendimentos e medidas adotadas para o relatório pós-incidente.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e manter equipes de saúde e assistência social de sobreaviso.',
    'Disponibilizar pontos de hidratação e sombra em praças, postos de saúde e locais de grande circulação.',
    'Revisar escalas de trabalho externo e reforçar o uso de EPI e protetor solar nas equipes operacionais.',
    'Reforçar a comunicação sobre sinais de insolação e canais de atendimento da COMPDEC.',
    'Acionar unidades de saúde para monitorar o aumento de procura por quadros de desidratação.'
  ],
  moderado: [
    'Manter prontidão AMARELA e acompanhar a tendência de temperatura aparente e umidade.',
    'Orientar equipes e população sobre hidratação frequente e redução da exposição ao sol.',
    'Verificar disponibilidade de água potável, sombra e climatização em unidades de saúde e escolas.',
    'Reavaliar a classificação na próxima sincronização de dados meteorológicos.'
  ],
  baixo: [
    'Manter prontidão VERDE e monitoramento contínuo de temperatura e radiação UV.',
    'Reforçar a orientação rotineira sobre hidratação e proteção solar em campanhas de saúde.',
    'Verificar a disponibilidade de água nos postos operacionais e nos abrigos temporários.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function nullable(value) {
  if (value === null || value === undefined || value === '') return null
  return numeric(value, null)
}

function scoreReading(weather) {
  const hours = getUpcomingHours(weather, 24)
  let apparentMax = null
  let tempMax = null
  hours.forEach((hour) => {
    const apparent = nullable(hour && hour.apparent)
    const temp = nullable(hour && hour.temp)
    if (apparent !== null && (apparentMax === null || apparent > apparentMax)) apparentMax = apparent
    if (temp !== null && (tempMax === null || temp > tempMax)) tempMax = temp
  })
  const apparentFallback = apparentMax === null
  if (apparentFallback) apparentMax = tempMax === null ? 0 : tempMax

  const days = Array.isArray(weather && weather.daily) ? weather.daily : []
  let humidityMin = null
  let uvMax = null
  days.forEach((day) => {
    const humidity = nullable(day && day.humidityMin)
    const uv = nullable(day && day.uvMax)
    if (humidity !== null && (humidityMin === null || humidity < humidityMin)) humidityMin = humidity
    if (uv !== null && (uvMax === null || uv > uvMax)) uvMax = uv
  })

  const criteria = {
    apparent: apparentMax >= 40,
    humidity: humidityMin !== null && humidityMin <= 25,
    uv: uvMax !== null && uvMax >= 11
  }
  const metCount = Object.values(criteria).filter(Boolean).length
  const attention = apparentMax >= 36 || (humidityMin !== null && humidityMin <= 35) || (uvMax !== null && uvMax >= 8)
  const level = levelFromCriteria(metCount, attention)
  const apparentTerm = clamp(((apparentMax - 28) / 18) * 45, 0, 45)
  const humidityTerm = humidityMin === null ? 0 : clamp(((45 - humidityMin) / 35) * 30, 0, 30)
  const uvTerm = uvMax === null ? 0 : clamp((uvMax / 14) * 25, 0, 25)
  let score = Math.round(apparentTerm + humidityTerm + uvTerm)
  if (metCount === 2) score = Math.max(score, 72)
  if (metCount === 3) score = Math.max(score, 92)
  score = clampScoreByLevel(score, level)

  return {
    level, score, criteria, apparentMax, humidityMin, uvMax, apparentFallback
  }
}

export function evaluateHeat(weather, hotspots, location) {
  const result = scoreReading(weather)
  const peak = peekHour(weather, (hour) => {
    const apparent = nullable(hour && hour.apparent)
    return apparent === null ? nullable(hour && hour.temp) : apparent
  })
  let measurement = 'Temperatura aparente máxima de ' + formatNumber(result.apparentMax, 1) + ' °C'
  if (result.apparentFallback) measurement += '; ' + APPARENT_UNAVAILABLE + ', temperatura do ar de ' + formatNumber(result.apparentMax, 1) + ' °C utilizada como substituta'
  measurement += ', umidade mínima de ' + (result.humidityMin === null ? '--' : formatInteger(result.humidityMin)) + '% e índice UV máximo de ' + (result.uvMax === null ? '--' : formatNumber(result.uvMax, 1)) + '.'
  if (result.humidityMin === null || result.uvMax === null) measurement += ' Umidade e/ou índice UV indisponíveis na resposta da API; termos correspondentes considerados zero.'
  const narrative = [DIAGNOSTICS[result.level], measurement]
  if (peak) narrative.push('A tendência das próximas horas indica janela de maior risco em ' + formatEmission(peak) + '.')

  return {
    id: 'heat',
    label: LABEL,
    level: result.level,
    score: result.score,
    meta: levelMeta(result.level),
    criteria: result.criteria,
    inputs: {
      apparentMax: result.apparentMax,
      humidityMin: result.humidityMin,
      uvMax: result.uvMax,
      apparentFallback: result.apparentFallback
    },
    narrative,
    peak,
    actions: ACTIONS[result.level]
  }
}
