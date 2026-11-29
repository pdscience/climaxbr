import { describe, expect, it } from 'vitest'
import { FAVORITES_KEY, isFavorite, readFavorites, toggleFavorite } from '../../src/lib/favorites.js'

function storage() {
  const data = {}
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v) } }
}

describe('favoritos de localização', () => {
  it('adiciona, remove e persiste por coordenada', () => {
    const store = storage()
    const place = { name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556 }
    const added = toggleFavorite([], place)
    expect(isFavorite(added, place)).toBe(true)
    expect(toggleFavorite(added, place)).toHaveLength(0)
    store.setItem(FAVORITES_KEY, JSON.stringify(added))
    expect(readFavorites(store)).toHaveLength(1)
  })

  it('descarta dados corrompidos', () => {
    const store = storage()
    store.setItem(FAVORITES_KEY, 'invalid')
    expect(readFavorites(store)).toEqual([])
  })
})
