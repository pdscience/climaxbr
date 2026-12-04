import { describe, expect, it } from 'vitest'
import { FIRMS_LAYERS, FIRMS_WMS_BASE, firmsWmsOptions, firmsWmsUrl } from '../../src/services/firms.js'

describe('NASA FIRMS', () => {
  it('usa a base WMS oficial', () => {
    expect(FIRMS_WMS_BASE).toBe('https://firms.modaps.eosdis.nasa.gov/mapserver/wms/fires/')
    expect(firmsWmsUrl('')).toBe('')
  })

  it('codifica a MAP_KEY na URL', () => {
    expect(firmsWmsUrl('abc/123')).toBe('https://firms.modaps.eosdis.nasa.gov/mapserver/wms/fires/abc%2F123/')
  })

  it('expõe as camadas VIIRS e opções de WMS', () => {
    expect(FIRMS_LAYERS).toEqual({
      viirs24: 'fires_viirs_24',
      viirs48: 'fires_viirs_48',
      viirs7: 'fires_viirs_7'
    })
    expect(firmsWmsOptions('viirs48')).toMatchObject({
      layers: 'fires_viirs_48',
      format: 'image/png',
      transparent: true,
      version: '1.1.1'
    })
    expect(firmsWmsOptions('desconhecida').layers).toBe('fires_viirs_24')
  })
})
