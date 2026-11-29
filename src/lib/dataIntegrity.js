export function freshnessLabel(at, now) {
  if (!at || !now || !Number.isFinite(new Date(at).getTime())) return '--'
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / 60000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return 'há ' + minutes + ' min'
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? 'há ' + hours + ' h' : 'há ' + Math.floor(hours / 24) + ' d'
}

export function suspectWarnings(weather) {
  if (!weather || !weather.current) return []
  const current = weather.current
  const warnings = []
  const check = (value, min, max, label) => {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return
    const number = Number(value)
    if (number < min || number > max) warnings.push(label + ' fora da faixa física (' + String(value) + ').')
  }
  check(current.temp, -60, 60, 'Temperatura')
  check(current.humidity, 0, 100, 'Umidade relativa')
  check(current.precip, 0, 500, 'Precipitação')
  check(current.wind, 0, 200, 'Vento sustentado')
  check(current.gust, 0, 300, 'Rajada')
  return warnings
}

export function highestLevel(risks) {
  const order = ['baixo', 'moderado', 'alto', 'critico']
  let best = 'baixo'
  for (const risk of risks || []) {
    if (!risk || !risk.level) continue
    if (order.indexOf(risk.level) > order.indexOf(best)) best = risk.level
  }
  return best
}
