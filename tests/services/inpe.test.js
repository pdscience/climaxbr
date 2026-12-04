import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchInpeHotspots } from '../../src/services/inpe.js'

function featureCollection(features) {
  return { type: 'FeatureCollection', features }
}

function makeFeature(id, lat, lon) {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: { id_foco_bdq: id, latitude: lat, longitude: lon }
  }
}

const hotspotFeature = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [-54.79, -22.2] },
  properties: {
    id_foco_bdq: 'MS-20261128-001',
    latitude: -22.2,
    longitude: -54.79,
    data_hora_gmt: '2026-11-28 12:30:00',
    satelite: 'VIIRS',
    municipio: 'campo grande',
    estado: 'MS',
    bioma: 'Cerrado',
    risco_fogo: '0.62',
    frp: '18.4'
  }
}

function mockWFS(payload) {
  const fetchMock = vi.fn(async () => ({ ok: true, json: async () => payload }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchInpeHotspots', () => {
  it('devolve hotspots vazios para FeatureCollection vazia sem lançar erro', async () => {
    mockWFS(featureCollection([]))

    const result = await fetchInpeHotspots(-22.22111, -54.80556, 60)

    expect(result.hotspots).toEqual([])
    expect(result.totalFeatures).toBe(0)
  })

  it('ignora features sem geometry ou com coordenadas inválidas', async () => {
    mockWFS(featureCollection([
      null,
      {},
      { type: 'Feature', geometry: null, properties: { latitude: -22.2, longitude: -54.79 } },
      { type: 'Feature', geometry: { type: 'Point', coordinates: ['x', 'y'] }, properties: { latitude: -22.2, longitude: -54.79 } },
      hotspotFeature
    ]))

    const result = await fetchInpeHotspots(-22.22111, -54.80556, 60)

    expect(result.hotspots).toHaveLength(1)
    expect(result.hotspots[0].id).toBe('MS-20261128-001')
  })

  it('não lança erro quando o payload do WFS é nulo', async () => {
    mockWFS(null)

    const result = await fetchInpeHotspots(-22.22111, -54.80556, 60)

    expect(result.hotspots).toEqual([])
    expect(result.totalFeatures).toBe(0)
    expect(result.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('monta URL WFS com bbox em graus derivado do raio de 60 km', async () => {
    const fetchMock = mockWFS(featureCollection([]))

    await fetchInpeHotspots(-22.22111, -54.80556, 60)

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://terrabrasilis.dpi.inpe.br/queimadas/geoserver/wfs')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      service: 'WFS',
      version: '1.0.0',
      request: 'GetFeature',
      typeName: 'dados_abertos:focos_48h_br_todosats',
      outputFormat: 'application/json',
      maxFeatures: '120',
      bbox: '-55.38779,-22.76373,-54.22333,-21.67849,EPSG:4326'
    })
  })

  it('aceita limites maiores para a página de focos', async () => {
    const fetchMock = mockWFS(featureCollection([]))

    await fetchInpeHotspots(-22.22111, -54.80556, 250, { maxFeatures: 400, limit: 150 })

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.searchParams.get('maxFeatures')).toBe('400')
    expect(url.searchParams.get('bbox')).not.toBe('-55.38779,-22.76373,-54.22333,-21.67849,EPSG:4326')
  })

  it('normaliza foco com distância, rumo e campos do legado', async () => {
    mockWFS(featureCollection([hotspotFeature]))

    const result = await fetchInpeHotspots(-22.22111, -54.80556, 60)

    expect(result.hotspots[0]).toEqual({
      id: 'MS-20261128-001',
      lat: -22.2,
      lon: -54.79,
      distanceKm: 2.8417891953227,
      bearing: 34.31256687811742,
      bearingLabel: 'NE',
      satellite: 'VIIRS',
      municipality: 'Campo Grande',
      state: 'MS',
      biome: 'Cerrado',
      risk: 0.62,
      frp: 18.4,
      detectedAt: '2026-11-28 12:30:00',
      simulated: false
    })
  })

  it('remove duplicados, ordena por distância e limita a 60 focos', async () => {
    const features = Array.from({ length: 62 }, (_, index) => {
      return makeFeature('id-' + index, -22.2 + index * 0.0001, -54.79)
    })
    features.push(makeFeature('id-0', -22.2, -54.79))
    mockWFS(featureCollection(features))

    const result = await fetchInpeHotspots(-22.22111, -54.80556, 60)

    expect(result.hotspots).toHaveLength(60)
    expect(result.hotspots[0].id).toBe('id-0')
    expect(new Set(result.hotspots.map((hotspot) => hotspot.id)).size).toBe(60)
  })
})
