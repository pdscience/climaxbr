import { describe, expect, it } from 'vitest'
import { buildHash, parseHash } from '../../src/composables/usePageRoute.js'

describe('rotas por hash', () => {
  it('usa a sala de situação quando não há hash', () => {
    expect(parseHash('')).toEqual({ name: 'dashboard', layer: null })
    expect(parseHash('#/')).toEqual({ name: 'dashboard', layer: null })
  })

  it('lê a rota de mapas e a camada desejada', () => {
    expect(parseHash('#/mapas')).toEqual({ name: 'maps', layer: null })
    expect(parseHash('#/mapas?layer=calor')).toEqual({ name: 'maps', layer: 'heat' })
    expect(parseHash('#/mapas?layer=vento')).toEqual({ name: 'maps', layer: 'wind' })
    expect(parseHash('#/mapas?layer=chuva')).toEqual({ name: 'maps', layer: 'rain' })
  })

  it('lê a rota de focos e volta ao dashboard para hash desconhecido', () => {
    expect(parseHash('#/focos')).toEqual({ name: 'fire', layer: null })
    expect(parseHash('#/inexistente')).toEqual({ name: 'dashboard', layer: null })
  })

  it('monta o hash a partir da rota e da camada', () => {
    expect(buildHash('dashboard')).toBe('#/')
    expect(buildHash('maps', { layer: 'heat' })).toBe('#/mapas?layer=calor')
    expect(buildHash('fire')).toBe('#/focos')
  })
})
