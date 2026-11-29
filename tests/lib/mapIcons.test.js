import { describe, expect, it } from 'vitest'
import { centerIconHtml, hotspotIconHtml, hotspotPopupHtml } from '../../src/lib/mapIcons.js'

const hotspot = {
  lat: -22.22111,
  lon: -54.80556,
  distanceKm: 8.4,
  bearingLabel: 'NE',
  satellite: 'NOAA-20',
  frp: 12.34,
  detectedAt: '2026-11-28T12:34',
  municipality: 'Dourados',
  simulated: false
}

describe('hotspotIconHtml', () => {
  it('inclui a distância formatada e o setor no rótulo quando solicitado', () => {
    const html = hotspotIconHtml(hotspot, true)
    expect(html).toContain('hotspot-label')
    expect(html).toContain('8,4 km NE')
  })

  it('omite o rótulo quando showLabel é falso', () => {
    const html = hotspotIconHtml(hotspot, false)
    expect(html).toContain('hotspot-wrap')
    expect(html).not.toContain('hotspot-label')
  })
})

describe('centerIconHtml', () => {
  it('contém a marcação do centro com nome e UF escapados', () => {
    const html = centerIconHtml({ name: '<Dourados>', uf: 'MS' })
    expect(html).toContain('center-marker')
    expect(html).toContain('center-core')
    expect(html).toContain('&lt;Dourados&gt; / MS')
  })

  it('omite a UF quando vazia', () => {
    expect(centerIconHtml({ name: 'Dourados', uf: '' })).not.toContain(' / ')
  })
})

describe('hotspotPopupHtml', () => {
  it('escapa HTML do município', () => {
    const html = hotspotPopupHtml({ ...hotspot, municipality: '<script>alert(1)</script>' })
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('mostra distância, setor, satélite, FRP e detecção em pt-BR', () => {
    const html = hotspotPopupHtml(hotspot)
    expect(html).toContain('8,4 km')
    expect(html).toContain('setor NE')
    expect(html).toContain('-22.22111, -54.80556')
    expect(html).toContain('NOAA-20')
    expect(html).toContain('12,3 MW')
    expect(html).toContain('28/11/2026 12:34')
    expect(html).toContain('Dourados')
  })

  it('sinaliza foco simulado e FRP não informado', () => {
    const html = hotspotPopupHtml({ ...hotspot, simulated: true, frp: null, detectedAt: '' })
    expect(html).toContain('FOCO SIMULADO — TREINAMENTO')
    expect(html).toContain('não informado')
  })
})
