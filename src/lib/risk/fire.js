import { formatEmission } from '../datetime.js'
import { clamp, formatInteger, formatNumber, numeric } from '../format.js'
import { clampScoreByLevel, levelFromCriteria, levelMeta, peekHour } from './shared.js'

const LABEL = 'Queimadas'

const DIAGNOSTICS = {
  critico: 'Os três critérios da regra 30-30-30 estão simultaneamente atendidos. O combustível fino (capim, folhedo, galhos e resíduos agrícolas) encontra-se altamente receptivo à ignição, com secagem rápida e continuidade horizontal de material combustível.',
  alto: 'Dois critérios da regra 30-30-30 estão atendidos. Há receptividade elevada do combustível fino e condições favoráveis à propagação rápida, com maior dificuldade de controle em áreas de vegetação contínua.',
  moderado: 'Um ou mais indicadores de atenção estão presentes, sem configuração dos dois critérios simultâneos da regra 30-30-30. A propagação tende a ser moderada, porém pode evoluir rapidamente com aumento de vento ou queda de umidade.',
  baixo: 'Não há configuração dos critérios críticos da regra 30-30-30. A probabilidade de ignição e propagação é reduzida, mas o monitoramento deve ser mantido.'
}

const ACTIONS = {
  critico: [
    'Elevar a prontidão do GBM e da COMPDEC para nível VERMELHO, com Sala de Situação ativada e SCI implantado para eventual incidente.',
    'Mobilizar e posicionar, no mínimo, duas viaturas ABT/ABTS e uma VC em prontidão imediata, com guarnição completa e equipamentos de proteção respiratória.',
    'Executar reconhecimento terrestre ou aéreo nos setores NE e E, onde se concentram os focos mais próximos, e manter vigia armado nos pontos críticos.',
    'Suspender integralmente queima controlada, limpeza com fogo e atividades agrossilvipastoris com ignição; fiscalizar fogueiras e descarte de cigarros.',
    'Reforçar aceiros, faixas de contenção e pontos de captação de água; verificar pressão da rede, hidrantes e acessos rurais.',
    'Acionar hospital de referência, SAMU e unidades de saúde para sobrecarga por calor e fumaça; preparar abrigos climatizados.',
    'Emitir alerta preventivo à população rural e à interface urbano-florestal, com orientação de evacuação imediata ao sinal de aproximação da frente de fogo.',
    'Manter registro fotográfico, horário e georreferenciado das ações para o relatório pós-incidente.'
  ],
  alto: [
    'Elevar a prontidão para nível LARANJA e manter equipe de intervenção de sobreaviso.',
    'Posicionar uma ABT/ABTS e uma VC em área central do município, com rota de acesso aos setores de maior risco.',
    'Intensificar patrulhamento preventivo e fiscalização de queimadas, com prioridade para pastagens e margens de rodovias.',
    'Revisar aceiros, acessos e pontos de água; testar comunicação rádio e telefonia nas áreas rurais.',
    'Restringir queima controlada e exigir autorização formal para qualquer uso do fogo.',
    'Acionar a COMPDEC e as brigadas municipais para reforço do monitoramento.'
  ],
  moderado: [
    'Manter prontidão AMARELA e intensificar a vigilância nos setores de vegetação seca.',
    'Verificar equipamentos, EPI, comunicação e disponibilidade de água das viaturas.',
    'Realizar vistoria preventiva de aceiros e faixas de segurança em propriedades rurais estratégicas.',
    'Restringir queima controlada e reforçar orientação à população sobre o uso seguro do fogo.',
    'Acompanhar a tendência de 72 h e reavaliar o nível de prontidão a cada sincronização.'
  ],
  baixo: [
    'Manter prontidão VERDE e o monitoramento meteorológico contínuo.',
    'Executar patrulha preventiva e ações de educação ambiental nas áreas de maior vulnerabilidade.',
    'Verificar aceiros e acessos rurais; manter registro das condições de combustível.',
    'Reforçar a comunicação sobre proibições de queima e canais de denúncia.',
    'Reavaliar o nível de prontidão na próxima janela de sincronização.'
  ]
}

function readingFrom(weather) {
  return weather && weather.current ? weather.current : (weather || {})
}

function scoreReading(reading) {
  const temp = numeric(reading.temp !== undefined ? reading.temp : reading.temperature, 0)
  const humidity = numeric(reading.humidity !== undefined ? reading.humidity : reading.relativeHumidity, 100)
  const wind = numeric(reading.wind !== undefined ? reading.wind : 0, 0)
  const gust = numeric(reading.gust !== undefined ? reading.gust : 0, 0)
  const effectiveWind = Math.max(wind, gust)
  const criteria = {
    temp: temp >= 30,
    humidity: humidity <= 30,
    wind: effectiveWind >= 30
  }
  const extremeCount = (criteria.temp ? 1 : 0) + (criteria.humidity ? 1 : 0) + (criteria.wind ? 1 : 0)
  const attention = temp >= 28 || humidity <= 45 || effectiveWind >= 15
  const level = levelFromCriteria(extremeCount, attention)

  const tempScore = clamp(((temp - 20) / 22) * 100, 0, 100)
  const humidityScore = clamp(((80 - humidity) / 65) * 100, 0, 100)
  const windScore = clamp((effectiveWind / 70) * 100, 0, 100)
  let score = Math.round(tempScore * 0.40 + humidityScore * 0.35 + windScore * 0.25)
  if (extremeCount === 2) score = Math.max(score, 72)
  if (extremeCount === 3) score = Math.max(score, 92)
  score = clampScoreByLevel(score, level)

  return {
    level,
    score,
    meta: levelMeta(level),
    criteria,
    extremeCount,
    effectiveWind,
    temp,
    humidity,
    wind,
    gust
  }
}

export function evaluateFire(weather, hotspots, location) {
  const result = scoreReading(readingFrom(weather))
  const peak = peekHour(weather, (hour) => scoreReading(hour).score)
  const narrative = [
    DIAGNOSTICS[result.level],
    'Temperatura de ' + formatNumber(result.temp, 1) + ' °C, umidade relativa de ' + formatInteger(result.humidity) + '% e vento efetivo de ' + formatInteger(result.effectiveWind) + ' km/h (rajada de ' + formatInteger(result.gust) + ' km/h): ' + result.extremeCount + '/3 critérios da regra 30-30-30 atendidos.'
  ]
  if (peak) narrative.push('A tendência das próximas horas indica janela de maior risco em ' + formatEmission(peak) + '.')

  return {
    id: 'fire',
    label: LABEL,
    level: result.level,
    score: result.score,
    meta: result.meta,
    criteria: result.criteria,
    inputs: {
      temp: result.temp,
      humidity: result.humidity,
      wind: result.wind,
      gust: result.gust,
      effectiveWind: result.effectiveWind
    },
    narrative,
    peak,
    actions: ACTIONS[result.level],
    extremeCount: result.extremeCount,
    effectiveWind: result.effectiveWind,
    temp: result.temp,
    humidity: result.humidity,
    wind: result.wind,
    gust: result.gust
  }
}
