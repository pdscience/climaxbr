export function locationFromSearch(search = '') {
  const params = new URLSearchParams(search)
  if (!params.has('lat') || !params.has('lon')) return null
  const latText = params.get('lat')
  const lonText = params.get('lon')
  if (!latText || !lonText) return null
  const lat = Number(latText)
  const lon = Number(lonText)
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return {
    name: params.get('nome') || 'Localização compartilhada',
    uf: '',
    state: '',
    lat,
    lon,
    timezone: 'America/Sao_Paulo',
    population: null
  }
}

export function searchFromLocation(location) {
  const params = new URLSearchParams()
  params.set('lat', Number(location.lat).toFixed(5))
  params.set('lon', Number(location.lon).toFixed(5))
  params.set('nome', String(location.name))
  return '?' + params.toString()
}
