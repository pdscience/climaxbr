export const ALERT_STATE_KEY = 'climaxbr:alert-state:v1'

const THROTTLE_MS = 30 * 60 * 1000
const LEVEL_RANK = { baixo: 0, moderado: 1, alto: 2, critico: 3 }

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeState(state) {
  if (!isPlainObject(state)) return {}
  const normalized = {}
  Object.entries(state).forEach(([key, value]) => {
    if (typeof value === 'string' && Number.isFinite(Date.parse(value))) normalized[key] = value
  })
  return normalized
}

function normalizePreviousLevels(previousLevels) {
  if (!isPlainObject(previousLevels)) return {}
  const normalized = {}
  Object.entries(previousLevels).forEach(([key, value]) => {
    if (typeof value === 'string') normalized[key] = value
  })
  return normalized
}

function isEscalation(level, previous) {
  if (level !== 'alto' && level !== 'critico') return false
  const rank = LEVEL_RANK[previous]
  return rank === undefined || LEVEL_RANK[level] > rank
}

export function evaluateAlerts({ modules = [], state, now, previousLevels } = {}) {
  const timestamp = new Date(now).getTime()
  if (!Number.isFinite(timestamp)) throw new TypeError('now deve ser uma data válida')

  const nextState = normalizeState(state)
  const nextLevels = normalizePreviousLevels(previousLevels)
  const notifications = []
  const list = Array.isArray(modules) ? modules : []

  list.forEach((entry) => {
    if (!entry || typeof entry.id !== 'string' || !entry.id) return
    const level = entry.level
    if (!Object.prototype.hasOwnProperty.call(LEVEL_RANK, level)) {
      delete nextLevels[entry.id]
      return
    }

    const key = entry.id + ':' + level
    const last = nextState[key]
    const throttled = typeof last === 'string' && timestamp - Date.parse(last) < THROTTLE_MS

    if (isEscalation(level, nextLevels[entry.id]) && !throttled) {
      notifications.push({
        id: entry.id,
        label: typeof entry.label === 'string' && entry.label ? entry.label : entry.id,
        level
      })
      nextState[key] = new Date(timestamp).toISOString()
    }
    nextLevels[entry.id] = level
  })

  return { notifications, state: nextState, previousLevels: nextLevels }
}
