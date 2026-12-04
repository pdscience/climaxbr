import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../../src/views/DashboardView.vue', import.meta.url), 'utf8')

describe('tipografia da legenda', () => {
  it('rótulos da legenda têm classes próprias', () => {
    expect(dashboard).toContain('<b class="legend-key-measure">Mede:</b>')
    expect(dashboard).toContain('<b class="legend-key-source">Fonte:</b>')
    expect(dashboard).toContain('<b class="legend-key-value">Valor alto:</b>')
  })

  it('amplia e coloriza título, descrição e rótulos', () => {
    expect(css).toContain('.app-shell .legend-summary { font-size: 13px; color: #fbbf24; }')
    expect(css).toContain('.app-shell .legend-item dd { font-size: 12px; line-height: 1.6; color: #fff; }')
    expect(css).toContain('.app-shell .legend-key-source { color: #67e8f9 !important;')
    expect(css).toContain('.app-shell .legend-key-value { color: #f87171 !important;')
  })
})
