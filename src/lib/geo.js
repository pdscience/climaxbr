export function toRadians(deg) { return deg * Math.PI / 180 }

export function toDegrees(rad) { return rad * 180 / Math.PI }

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0088
  const dLat = toRadians(lat2 - lat1)
  const dLon = toRadians(lon2 - lon1)
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function bearingBetween(lat1, lon1, lat2, lon2) {
  const phi1 = toRadians(lat1)
  const phi2 = toRadians(lat2)
  const dLon = toRadians(lon2 - lon1)
  const y = Math.sin(dLon) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon)
  return (toDegrees(Math.atan2(y, x)) + 360) % 360
}

export function destinationPoint(lat, lon, bearing, distanceKm) {
  const R = 6371.0088
  const d = distanceKm / R
  const brng = toRadians(bearing)
  const phi1 = toRadians(lat)
  const lambda1 = toRadians(lon)
  const phi2 = Math.asin(Math.sin(phi1) * Math.cos(d) + Math.cos(phi1) * Math.sin(d) * Math.cos(brng))
  const lambda2 = lambda1 + Math.atan2(
    Math.sin(brng) * Math.sin(d) * Math.cos(phi1),
    Math.cos(d) - Math.sin(phi1) * Math.sin(phi2)
  )
  return { lat: toDegrees(phi2), lon: ((toDegrees(lambda2) + 540) % 360) - 180 }
}

export function buildCone(centerLat, centerLon, bearing, radiusKm, spreadDeg, steps) {
  const points = [[centerLat, centerLon]]
  const n = steps || 18
  for (let i = -n; i <= n; i++) {
    const angle = bearing + (spreadDeg * i / n)
    const p = destinationPoint(centerLat, centerLon, angle, radiusKm)
    points.push([p.lat, p.lon])
  }
  points.push([centerLat, centerLon])
  return points
}
