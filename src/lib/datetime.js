export function localISOInZone(timeZone, date) {
  const d = date || new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || 'America/Campo_Grande',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(d)
  const map = {}
  parts.forEach((part) => { map[part.type] = part.value })
  const hour = map.hour === '24' ? '00' : map.hour
  return map.year + '-' + map.month + '-' + map.day + 'T' + hour + ':' + map.minute
}

export function addHoursISO(iso, hours) {
  const d = new Date(iso + ':00Z')
  d.setUTCMinutes(d.getUTCMinutes() + Math.round(hours * 60))
  return d.toISOString().slice(0, 16)
}

export function dateFromISO(iso) {
  return new Date(String(iso).slice(0, 10) + 'T12:00:00Z')
}

export function dateShort(iso) {
  try {
    return dateFromISO(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase()
  } catch (err) { return '' }
}

export function weekdayShort(iso) {
  try {
    return dateFromISO(iso).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase()
  } catch (err) { return '' }
}

function dateISOToLong(dateISO) {
  const parts = String(dateISO).split('-')
  if (parts.length !== 3) return ''
  const d = new Date(parts[0] + '-' + parts[1] + '-' + parts[2] + 'T12:00:00Z')
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '').toUpperCase()
}

export function dateLong(iso) {
  try {
    return dateISOToLong(String(iso).slice(0, 10))
  } catch (err) { return '' }
}

export function formatEmission(iso) {
  if (!iso) return '--'
  return String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) + ' ' + String(iso).slice(11, 16)
}

export function timezoneOffsetSeconds(timeZone, date) {
  try {
    const d = date || new Date()
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: timeZone, timeZoneName: 'longOffset' }).formatToParts(d)
    let zoneName = ''
    parts.forEach((part) => { if (part.type === 'timeZoneName') zoneName = part.value })
    const match = zoneName.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/)
    if (!match) return 0
    const sign = match[1] === '-' ? -1 : 1
    return sign * (Number(match[2]) * 3600 + Number(match[3] || 0) * 60)
  } catch (err) { return 0 }
}

export function offsetLabel(seconds) {
  const n = Number(seconds) || 0
  const sign = n < 0 ? '-' : '+'
  const abs = Math.abs(n)
  const hours = Math.floor(abs / 3600)
  const mins = Math.round((abs % 3600) / 60)
  return 'UTC' + sign + String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0')
}
