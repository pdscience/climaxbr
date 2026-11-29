export const FAVORITES_KEY = 'climaxbr:favorites:v1'

function samePlace(a, b) {
  return a && b && Number(a.lat).toFixed(5) === Number(b.lat).toFixed(5) && Number(a.lon).toFixed(5) === Number(b.lon).toFixed(5)
}

export function readFavorites(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return []
  try {
    const raw = storage.getItem(FAVORITES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item) => item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
  } catch (err) {
    return []
  }
}

export function saveFavorites(favorites, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return
  try {
    storage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch (err) {}
}

export function isFavorite(favorites, location) {
  return (favorites || []).some((item) => samePlace(item, location))
}

export function toggleFavorite(favorites, location) {
  const list = favorites || []
  if (isFavorite(list, location)) return list.filter((item) => !samePlace(item, location))
  return [...list, { name: location.name, uf: location.uf || '', lat: Number(location.lat), lon: Number(location.lon) }]
}
