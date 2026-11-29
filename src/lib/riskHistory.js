export const HISTORY_KEY_PREFIX = 'climaxbr:risk-history:v1:'

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000
const MAX_ENTRIES = 700

function historyKey(location) {
  return HISTORY_KEY_PREFIX + Number(location.lat).toFixed(3) + ':' + Number(location.lon).toFixed(3)
}

function isValidEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false
  if (typeof entry.at !== 'string' || !Number.isFinite(Date.parse(entry.at))) return false
  if (!entry.scores || typeof entry.scores !== 'object' || Array.isArray(entry.scores)) return false
  return Object.values(entry.scores).every(
    (score) => typeof score === 'number' && Number.isFinite(score)
  )
}

function parseEntries(raw) {
  if (typeof raw !== 'string') return []
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isValidEntry)
}

function prune(entries, now) {
  const cutoff = now.getTime() - RETENTION_MS
  return entries.filter((entry) => Date.parse(entry.at) >= cutoff)
}

function sortByAt(entries) {
  return entries.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export function saveRiskSnapshot(location, risks, now = new Date(), storage = localStorage) {
  const key = historyKey(location)
  const scores = risks.reduce((acc, risk) => {
    if (risk && typeof risk.id === 'string' && typeof risk.score === 'number' && Number.isFinite(risk.score)) {
      acc[risk.id] = risk.score
    }
    return acc
  }, {})
  const entries = sortByAt([
    ...prune(parseEntries(storage.getItem(key)), now),
    { at: now.toISOString(), scores }
  ])
  storage.setItem(key, JSON.stringify(entries.slice(-MAX_ENTRIES)))
}

export function readRiskHistory(location, now = new Date(), storage = localStorage) {
  const key = historyKey(location)
  const entries = sortByAt(prune(parseEntries(storage.getItem(key)), now))
  return entries.slice(-MAX_ENTRIES)
}

export function clearRiskHistory(location, storage = localStorage) {
  storage.removeItem(historyKey(location))
}
