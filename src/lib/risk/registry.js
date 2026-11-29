import { evaluateFire } from './fire.js'
import { evaluateFlood } from './flood.js'
import { evaluateStorm } from './storm.js'
import { evaluateHeat } from './heat.js'
import { evaluateWind } from './wind.js'
import { evaluateDrought } from './drought.js'
import { evaluateSmoke } from './smoke.js'

export const RISK_MODULES = [
  { id: 'fire', label: 'Queimadas', evaluate: evaluateFire },
  { id: 'flood', label: 'Alagamento', evaluate: evaluateFlood },
  { id: 'storm', label: 'Tempestade', evaluate: evaluateStorm },
  { id: 'heat', label: 'Onda de calor', evaluate: evaluateHeat },
  { id: 'wind', label: 'Ventos fortes', evaluate: evaluateWind },
  { id: 'drought', label: 'Seca / FWI', evaluate: evaluateDrought },
  { id: 'smoke', label: 'Fumaça / Qualidade do ar', evaluate: evaluateSmoke }
]

export function evaluateRisk(id, weather, hotspots, location, context = {}) {
  const module = RISK_MODULES.find((candidate) => candidate.id === id)
  return module ? module.evaluate(weather, hotspots, location, context) : null
}

export function evaluateAll(weather, hotspots, location, context = {}) {
  return RISK_MODULES.reduce((results, module) => {
    results[module.id] = module.evaluate(weather, hotspots, location, context)
    return results
  }, {})
}
