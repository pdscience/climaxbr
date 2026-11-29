import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')

describe('tipografia do painel', () => {
  it('amplia e esclarece os textos pequenos', () => {
    expect(css).toContain('.app-shell [class*="text-[7px]"]')
    expect(css).toMatch(/\.app-shell \.metric-sub,[\s\S]*font-size: 11px; color: #fff;/)
    expect(css).toMatch(/\.app-shell \.search-input,[\s\S]*font-size: 12px; color: #fff;/)
  })

  it('destaca máximos em verde, mínimos em vermelho e métricas normais em amarelo', () => {
    const grid = readFileSync(new URL('../../src/components/TelemetryGrid.vue', import.meta.url), 'utf8')
    expect(css).toContain('.app-shell .metric-max { color: #34d399 !important; font-weight: 800; }')
    expect(css).toContain('.app-shell .metric-min { color: #f87171 !important; font-weight: 800; }')
    expect(css).toContain('.app-shell .metric-normal { color: #fbbf24 !important; font-weight: 800; }')
    expect(grid).toContain('Máx. 72h <b class="metric-max">')
    expect(grid).toContain('Mín. 72h <b class="metric-min">')
    expect(grid).toContain('Sensação <b class="metric-normal">')
  })
})
