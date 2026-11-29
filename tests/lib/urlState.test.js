import { describe, expect, it } from 'vitest'
import { locationFromSearch, searchFromLocation } from '../../src/lib/urlState.js'

describe('estado da localização na URL', () => {
  it('ignora URL sem coordenadas em vez de assumir zero', () => {
    expect(locationFromSearch('')).toBeNull()
    expect(locationFromSearch('?nome=Dourados')).toBeNull()
    expect(locationFromSearch('?lat=&lon=')).toBeNull()
  })

  it('lê e escreve coordenadas compartilhadas', () => {
    const location = { name: 'Dourados', lat: -22.22111, lon: -54.80556 }
    const search = searchFromLocation(location)
    const parsed = locationFromSearch(search)
    expect(parsed.name).toBe('Dourados')
    expect(parsed.lat).toBeCloseTo(-22.22111, 5)
    expect(parsed.lon).toBeCloseTo(-54.80556, 5)
    expect(locationFromSearch('?lat=120&lon=10')).toBeNull()
  })
})
