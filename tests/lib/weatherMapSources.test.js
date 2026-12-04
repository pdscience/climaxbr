import { describe, expect, it } from 'vitest'
import { LAYER_TO_QUERY, defaultSource, resolveSource, sourceOptions } from '../../src/lib/weatherMapSources.js'

describe('fontes dos mapas meteorológicos', () => {
  it('tem uma única fonte por camada, todas sem chave', () => {
    expect(sourceOptions('rain')).toEqual(['rainviewer'])
    expect(sourceOptions('heat')).toEqual(['open-meteo'])
    expect(sourceOptions('wind')).toEqual(['open-meteo'])
  })

  it('usa a fonte padrão da camada', () => {
    expect(defaultSource('rain')).toBe('rainviewer')
    expect(defaultSource('heat')).toBe('open-meteo')
    expect(defaultSource('wind')).toBe('open-meteo')
  })

  it('resolve fonte inválida ou residual para o fallback', () => {
    expect(resolveSource('heat', 'owm')).toBe('open-meteo')
    expect(resolveSource('rain', 'invalida')).toBe('rainviewer')
    expect(resolveSource('wind', 'open-meteo')).toBe('open-meteo')
    expect(resolveSource('rain', 'rainviewer')).toBe('rainviewer')
  })

  it('mantém o mapeamento de camadas para a URL', () => {
    expect(LAYER_TO_QUERY).toEqual({ rain: 'chuva', heat: 'calor', wind: 'vento' })
  })
})
