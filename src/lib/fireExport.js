const HEADER = 'distancia_km,rumo,municipio,uf,satelite,detectado_em,risco,frp,simulado'

function cell(value) {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"'
  return text
}

export function hotspotsToCsv(hotspots) {
  const rows = (hotspots || []).map((hotspot) => [
    Number(hotspot.distanceKm).toFixed(2),
    cell(hotspot.bearingLabel),
    cell(hotspot.municipality),
    cell(hotspot.state),
    cell(hotspot.satellite),
    cell(hotspot.detectedAt),
    cell(hotspot.risk),
    cell(hotspot.frp),
    hotspot.simulated ? 'sim' : 'nao'
  ].join(','))
  return [HEADER].concat(rows).join('\n')
}
