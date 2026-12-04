import { describe, expect, it } from 'vitest'
import { hotspotsToCsv } from '../../src/lib/fireExport.js'

describe('exportação CSV de focos', () => {
  it('gera cabeçalho e linhas com escape de vírgulas e aspas', () => {
    const csv = hotspotsToCsv([
      {
        distanceKm: 2.841789,
        bearingLabel: 'NE',
        municipality: 'Campo Grande, "Centro"',
        state: 'MS',
        satellite: 'VIIRS',
        detectedAt: '2026-11-28 12:30:00',
        risk: 0.62,
        frp: 18.4,
        simulated: false
      }
    ])

    expect(csv).toContain('distancia_km,rumo,municipio,uf,satelite,detectado_em,risco,frp,simulado')
    expect(csv).toContain('2.84,NE,"Campo Grande, ""Centro""",MS,VIIRS,2026-11-28 12:30:00,0.62,18.4,nao')
  })

  it('devolve apenas o cabeçalho para lista vazia', () => {
    expect(hotspotsToCsv([])).toBe('distancia_km,rumo,municipio,uf,satelite,detectado_em,risco,frp,simulado')
  })
})
