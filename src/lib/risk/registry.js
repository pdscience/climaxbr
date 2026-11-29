import { evaluateFire } from './fire.js'

function stubEvaluate(id, label) {
  return (weather, hotspots, location) => {
    const result = evaluateFire(weather, hotspots, location)
    return {
      id,
      label,
      level: result.level,
      score: result.score,
      meta: result.meta,
      criteria: result.criteria,
      inputs: result.inputs,
      narrative: [
        'Monitoramento de ' + label.toLowerCase() + ' em andamento para o cenário informado.',
        'Avaliação provisória: índice ' + result.score + '/100, classificado como ' + result.meta.label + '.'
      ],
      peak: result.peak,
      actions: [
        'Manter vigilância contínua e acompanhar as atualizações meteorológicas.',
        'Verificar canais de comunicação com a COMPDEC e as equipes operacionais.',
        'Reavaliar a classificação na próxima sincronização de dados.',
        'Registrar as ações realizadas no livro de ocorrência da Sala de Situação.'
      ]
    }
  }
}

export const RISK_MODULES = [
  { id: 'fire', label: 'Queimadas', evaluate: evaluateFire },
  { id: 'flood', label: 'Alagamento', evaluate: stubEvaluate('flood', 'Alagamento') },
  { id: 'storm', label: 'Tempestade', evaluate: stubEvaluate('storm', 'Tempestade') },
  { id: 'heat', label: 'Onda de calor', evaluate: stubEvaluate('heat', 'Onda de calor') },
  { id: 'wind', label: 'Ventos fortes', evaluate: stubEvaluate('wind', 'Ventos fortes') }
]

export function evaluateRisk(id, weather, hotspots, location) {
  const module = RISK_MODULES.find((candidate) => candidate.id === id)
  return module ? module.evaluate(weather, hotspots, location) : null
}

export function evaluateAll(weather, hotspots, location) {
  return RISK_MODULES.reduce((results, module) => {
    results[module.id] = module.evaluate(weather, hotspots, location)
    return results
  }, {})
}
