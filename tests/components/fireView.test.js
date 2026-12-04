import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import FireSummary from '../../src/components/FireSummary.vue'
import FireTable from '../../src/components/FireTable.vue'

function render(component, props) {
  return renderToString(createSSRApp(component, props))
}

const hotspot = {
  id: 'MS-1',
  lat: -22.2,
  lon: -54.79,
  distanceKm: 2.84,
  bearingLabel: 'NE',
  municipality: 'Campo Grande',
  state: 'MS',
  satellite: 'VIIRS',
  detectedAt: '2026-11-28 12:30:00',
  risk: 0.62,
  frp: 18.4,
  simulated: false
}

describe('interface da página de focos', () => {
  it('renderiza linha de foco e estado vazio na tabela', async () => {
    const filled = await render(FireTable, { hotspots: [hotspot], loading: false, error: '' })
    expect(filled).toContain('Campo Grande')
    expect(filled).toContain('VIIRS')
    expect(filled).toContain('18,4')
    expect(filled).toContain('Baixar CSV')

    const empty = await render(FireTable, { hotspots: [], loading: false, error: '' })
    expect(empty).toContain('Nenhum foco INPE')
  })

  it('mostra resumo com zero focos', async () => {
    const html = await render(FireSummary, {
      stats: { count: 0, nearest: null, maxFrp: null, municipalities: 0, satellites: 0, simulated: false },
      fireRisk: null,
      current: { wind: 12, gust: 25, windDir: 64 },
      downwindDirection: 244,
      lastSync: null
    })
    expect(html).toContain('Focos no raio')
    expect(html).toContain('Sem focos')
  })
})
