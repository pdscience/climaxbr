import { RISK_META } from '../constants.js'
import { clamp } from '../format.js'
import { getUpcomingHours } from '../forecast.js'

export function levelFromCriteria(metCount, attention) {
  if (metCount >= 3) return 'critico'
  if (metCount === 2) return 'alto'
  return attention ? 'moderado' : 'baixo'
}

export function clampScoreByLevel(score, level) {
  if (level === 'baixo') return clamp(score, 0, 38)
  if (level === 'moderado') return clamp(score, 39, 64)
  if (level === 'alto') return clamp(score, 65, 89)
  if (level === 'critico') return Math.max(score, 90)
  return score
}

export function levelMeta(level) {
  return RISK_META[level]
}

export function peekHour(weather, picker) {
  let peak = null
  let best = -Infinity
  getUpcomingHours(weather).forEach((hour) => {
    const value = picker(hour)
    if (value === null || value === undefined) return
    const numericValue = Number(value)
    if (!Number.isFinite(numericValue) || numericValue <= best) return
    best = numericValue
    peak = hour
  })
  return peak ? peak.time : null
}
