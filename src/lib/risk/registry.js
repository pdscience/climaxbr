import { evaluateFire } from './fire.js'
import { evaluateFlood } from './flood.js'
import { evaluateStorm } from './storm.js'
import { evaluateHeat } from './heat.js'
import { evaluateWind } from './wind.js'

export const RISK_MODULES = [
  { id: 'fire', label: 'Queimadas', evaluate: evaluateFire },
  { id: 'flood', label: 'Alagamento', evaluate: evaluateFlood },
  { id: 'storm', label: 'Tempestade', evaluate: evaluateStorm },
  { id: 'heat', label: 'Onda de calor', evaluate: evaluateHeat },
  { id: 'wind', label: 'Ventos fortes', evaluate: evaluateWind }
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
