const UF_BY_STATE = {
  'Acre': 'AC', 'Alagoas': 'AL', 'Amapá': 'AP', 'Amazonas': 'AM', 'Bahia': 'BA',
  'Ceará': 'CE', 'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO',
  'Maranhão': 'MA', 'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG',
  'Pará': 'PA', 'Paraíba': 'PB', 'Paraná': 'PR', 'Pernambuco': 'PE', 'Piauí': 'PI',
  'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS',
  'Rondônia': 'RO', 'Roraima': 'RR', 'Santa Catarina': 'SC', 'São Paulo': 'SP',
  'Sergipe': 'SE', 'Tocantins': 'TO'
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function numeric(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) ? n : (fallback === undefined ? null : fallback)
}

export function formatNumber(value, digits) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: digits === undefined ? 1 : digits,
    maximumFractionDigits: digits === undefined ? 1 : digits
  })
}

export function formatInteger(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return Math.round(n).toLocaleString('pt-BR')
}

export function formatDistance(km) {
  const n = Number(km)
  if (!Number.isFinite(n)) return '--'
  if (n < 10) return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km'
  return Math.round(n).toLocaleString('pt-BR') + ' km'
}

export function formatCoordinate(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return n.toFixed(5)
}

export function dms(value, axis) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  const absolute = Math.abs(n)
  let deg = Math.floor(absolute)
  const minutesFloat = (absolute - deg) * 60
  let min = Math.floor(minutesFloat)
  let sec = Math.round((minutesFloat - min) * 60)
  if (sec === 60) { sec = 0; min += 1 }
  if (min === 60) { min = 0; deg += 1 }
  const hemisphere = axis === 'lat' ? (n >= 0 ? 'N' : 'S') : (n >= 0 ? 'E' : 'W')
  return deg + '°' + String(min).padStart(2, '0') + "'" + String(sec).padStart(2, '0') + '"' + hemisphere
}

export function compass16(degrees) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO']
  let d = Number(degrees)
  if (!Number.isFinite(d)) d = 0
  const idx = Math.round((((d % 360) + 360) % 360) / 22.5) % 16
  return dirs[idx]
}

export function stateToUF(state) {
  return UF_BY_STATE[state] || ''
}

export function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;')
}
