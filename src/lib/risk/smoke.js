import { clamp, formatNumber } from '../format.js'
import { clampScoreByLevel, levelMeta } from './shared.js'

const LABEL = 'Fumaça / Qualidade do ar'
const UNAVAILABLE = 'Qualidade do ar indisponível. Não há leitura válida de PM2.5 nem de índice AQI na resposta da estação; o risco de fumaça foi mantido como baixo.'

const DIAGNOSTICS = {
  critico: 'A concentração de material particulado fino e o índice AQI atingem nível crítico. A fumaça de queimadas ou a poluição atmosférica pode causar irritação intensa, crise respiratória e agravamento de doenças cardíacas mesmo em pessoas saudáveis.',
  alto: 'PM2.5 e/ou AQI estão em faixa alta. A exposição prolongada ao ar livre aumenta o risco de sintomas respiratórios e cardiovasculares, com maior impacto sobre crianças, idosos e pessoas com comorbididades.',
  moderado: 'Há sinais de degradação da qualidade do ar, sem configuração do cenário crítico. A exposição prolongada pode provocar desconforto respiratório leve em grupos mais sensíveis.',
  baixo: 'Não há indícios relevantes de fumaça ou poluição do ar. O monitoramento da qualidade do ar segue contínuo, especialmente em períodos de queimadas na região.'
}

const ACTIONS = {
  critico: [
    'Emitir alerta crítico à população por SMS, rádio, carro de som e redes sociais, orientando a permanecer em ambientes fechados e a suspender atividades externas.',
    'Distribuir máscaras de proteção respiratória PFF2/N95 a equipes de campo, escolas, unidades de saúde e moradores de maior vulnerabilidade.',
    'Suspender atividades físicas ao ar livre, aulas externas, obras e eventos públicos até a melhora da qualidade do ar.',
    'Orientar a população a manter hidratação abundante, umidificar ambientes e evitar exposição prolongada ao ar livre.',
    'Ativar salas climatizadas e abrigos para grupos de risco: crianças, idosos, gestantes e pessoas com doenças respiratórias ou cardíacas.',
    'Acionar a vigilância sanitária, o SAMU e as unidades de saúde para monitorar o aumento de casos respiratórios e reforçar o uso de EPI.'
  ],
  alto: [
    'Emitir alerta de qualidade do ar à população e reforçar a comunicação sobre os cuidados com fumaça e poluição.',
    'Distribuir máscaras de proteção respiratória às equipes de campo e orientar o uso durante deslocamentos externos.',
    'Reduzir ou suspender atividades externas intensas e eventos ao ar livre, com prioridade para grupos de risco.',
    'Reforçar a hidratação das equipes e orientar a população a beber água com frequência.',
    'Monitorar a evolução do PM2.5 e do AQI a cada sincronização e preparar abrigos climatizados.',
    'Notificar escolas, unidades de saúde e órgãos estaduais sobre a tendência de piora da qualidade do ar.'
  ],
  moderado: [
    'Acompanhar a evolução do PM2.5 e do AQI e reavaliar a classificação na próxima sincronização de dados.',
    'Orientar as equipes de campo a usar máscara de proteção respiratória em atividades prolongadas ao ar livre.',
    'Reforçar a hidratação das equipes e orientar a população a reduzir o esforço físico externo.',
    'Divulgar recomendações de cuidado à população, com atenção a crianças, idosos e pessoas com problemas respiratórios.',
    'Verificar a disponibilidade de máscaras, EPI e abrigos climatizados para eventual escalada do nível.'
  ],
  baixo: [
    'Manter monitoramento contínuo da qualidade do ar e dos níveis de PM2.5 e AQI.',
    'Preservar o estoque de máscaras de proteção respiratória e EPI para as equipes de campo.',
    'Reforçar a hidratação rotineira das equipes durante atividades externas.',
    'Manter os canais de comunicação com a população atualizados e os canais de denúncia de fumaça ativos.',
    'Reavaliar o nível de risco na próxima janela de sincronização de dados.'
  ]
}

function reading(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function meets(value, threshold) {
  return value !== null && value >= threshold
}

function levelFor(pm25, aqi) {
  if (meets(pm25, 150) || meets(aqi, 200)) return 'critico'
  if (meets(pm25, 55) || meets(aqi, 150)) return 'alto'
  if (meets(pm25, 25) || meets(aqi, 100)) return 'moderado'
  return 'baixo'
}

function criteriaFor(level, pm25, aqi) {
  if (level === 'critico') return { pm25: meets(pm25, 150), aqi: meets(aqi, 200) }
  if (level === 'alto') return { pm25: meets(pm25, 55), aqi: meets(aqi, 150) }
  if (level === 'moderado') return { pm25: meets(pm25, 25), aqi: meets(aqi, 100) }
  return { pm25: false, aqi: false }
}

function scoreFor(pm25, aqi, level) {
  const hasPm25 = pm25 !== null
  const hasAqi = aqi !== null
  let raw
  if (hasPm25 && hasAqi) raw = (pm25 / 250) * 60 + (aqi / 300) * 40
  else if (hasPm25) raw = (pm25 / 250) * 100
  else if (hasAqi) raw = (aqi / 300) * 100
  else raw = 0
  return clampScoreByLevel(clamp(raw, 0, 100), level)
}

export function evaluateSmoke(weather, hotspots, location, context = {}) {
  const air = context && context.air ? context.air : {}
  const pm25 = reading(air.pm25)
  const usAqi = reading(air.usAqi)
  const hasPm25 = pm25 !== null
  const hasAqi = usAqi !== null
  const available = hasPm25 || hasAqi
  const level = available ? levelFor(pm25, usAqi) : 'baixo'
  const score = available ? scoreFor(pm25, usAqi, level) : 0

  let narrative
  if (hasPm25 && hasAqi) {
    narrative = [
      DIAGNOSTICS[level],
      'PM2.5 de ' + formatNumber(pm25, 1) + ' µg/m³ e índice AQI de ' + formatNumber(usAqi, 0) +
      ', com limites de 25/55/150 µg/m³ e 100/150/200 para os níveis moderado, alto e crítico.'
    ]
  } else if (hasPm25) {
    narrative = [
      DIAGNOSTICS[level],
      'AQI indisponível na resposta da estação; classificação calculada apenas com PM2.5 de ' +
      formatNumber(pm25, 1) + ' µg/m³ e limites de 25/55/150 µg/m³.'
    ]
  } else if (hasAqi) {
    narrative = [
      DIAGNOSTICS[level],
      'PM2.5 indisponível na resposta da estação; classificação calculada apenas com o índice AQI de ' +
      formatNumber(usAqi, 0) + ' e limites de 100/150/200.'
    ]
  } else {
    narrative = [UNAVAILABLE]
  }

  return {
    id: 'smoke',
    label: LABEL,
    level,
    score,
    meta: levelMeta(level),
    criteria: available ? criteriaFor(level, pm25, usAqi) : { pm25: false, aqi: false },
    inputs: { pm25, usAqi },
    narrative,
    peak: null,
    actions: ACTIONS[level]
  }
}
