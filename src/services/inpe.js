import { compass16, numeric } from '../lib/format.js'
import { bearingBetween, haversineKm, toRadians } from '../lib/geo.js'
import { INPE_LAYER, INPE_WFS_URL } from '../lib/constants.js'
import { fetchJSON } from './http.js'

function titleCase(value) {
  if (!value) return ''
  return String(value).toLowerCase().replace(/(^|\s|d[aeo]s?\s)([a-zà-ú])/g, function (match, prefix, letter) {
    return prefix + letter.toUpperCase()
  }).replace(/\bD[aeo]s?\b/g, function (word) { return word.toLowerCase() })
}

function inpeBBox(lat, lon, radiusKm) {
  const latDelta = radiusKm / 110.574
  const lonScale = Math.max(Math.cos(toRadians(lat)), 0.2)
  const lonDelta = radiusKm / (111.320 * lonScale)
  return (lon - lonDelta).toFixed(5) + ',' + (lat - latDelta).toFixed(5) + ',' + (lon + lonDelta).toFixed(5) + ',' + (lat + latDelta).toFixed(5) + ',EPSG:4326'
}

function normalizeHotspot(feature, centerLat, centerLon, radiusKm) {
  const props = feature && feature.properties ? feature.properties : {}
  const geometry = feature && feature.geometry ? feature.geometry : null
  const coords = geometry && Array.isArray(geometry.coordinates) ? geometry.coordinates : []
  if (coords.length < 2 || !Number.isFinite(Number(coords[0])) || !Number.isFinite(Number(coords[1]))) return null
  const lat = numeric(props.latitude !== undefined ? props.latitude : coords[1], null)
  const lon = numeric(props.longitude !== undefined ? props.longitude : coords[0], null)
  if (lat === null || lon === null) return null
  const distance = haversineKm(centerLat, centerLon, lat, lon)
  if (distance > radiusKm) return null
  const bearing = bearingBetween(centerLat, centerLon, lat, lon)
  return {
    id: String(props.id_foco_bdq || props.foco_id || (lat + ':' + lon + ':' + (props.data_hora_gmt || ''))),
    lat: lat,
    lon: lon,
    distanceKm: distance,
    bearing: bearing,
    bearingLabel: compass16(bearing),
    satellite: props.satelite || 'INPE',
    municipality: titleCase(props.municipio || ''),
    state: props.estado || '',
    biome: props.bioma || '',
    risk: numeric(props.risco_fogo, null),
    frp: numeric(props.frp, null),
    detectedAt: props.data_hora_gmt || '',
    simulated: false
  }
}

export async function fetchInpeHotspots(lat, lon, radiusKm, options = {}) {
  const maxFeatures = Math.max(1, Math.min(Number(options.maxFeatures) || 120, 1000))
  const limit = Math.max(1, Math.min(Number(options.limit) || 60, 500))
  const params = new URLSearchParams({
    service: 'WFS',
    version: '1.0.0',
    request: 'GetFeature',
    typeName: INPE_LAYER,
    outputFormat: 'application/json',
    maxFeatures: String(maxFeatures),
    bbox: inpeBBox(lat, lon, radiusKm)
  })
  const data = await fetchJSON(INPE_WFS_URL + '?' + params.toString(), { timeoutMs: 16000 })
  const features = data && Array.isArray(data.features) ? data.features : []
  const seen = {}
  let hotspots = []
  features.forEach(function (feature) {
    const normalized = normalizeHotspot(feature, lat, lon, radiusKm)
    if (!normalized) return
    if (seen[normalized.id]) return
    seen[normalized.id] = true
    hotspots.push(normalized)
  })
  hotspots.sort(function (a, b) { return a.distanceKm - b.distanceKm })
  if (hotspots.length > limit) hotspots = hotspots.slice(0, limit)
  return {
    hotspots: hotspots,
    totalFeatures: features.length,
    timestamp: data && data.timeStamp ? data.timeStamp : new Date().toISOString()
  }
}
