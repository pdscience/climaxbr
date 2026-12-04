import { describe, expect, it } from 'vitest'
import { heatmapAlpha } from '../../src/lib/heatmap.js'

describe('máscara de degradê do heatmap', () => {
  it('mantém opacidade total no centro e zera nas bordas', () => {
    const half = 127.5
    expect(heatmapAlpha(half, half, 256)).toBe(255)
    expect(heatmapAlpha(half, 0, 256)).toBe(0)
    expect(heatmapAlpha(half, 255, 256)).toBe(0)
    expect(heatmapAlpha(0, 0, 256)).toBe(0)
    expect(heatmapAlpha(255, 255, 256)).toBe(0)
  })

  it('faz a transição decrescente entre o início do fade e a borda', () => {
    const half = 127.5
    const inner = heatmapAlpha(half, half - 60, 256)
    const mid = heatmapAlpha(half, half - 100, 256)
    const outer = heatmapAlpha(half, 2, 256)
    expect(inner).toBe(255)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(255)
    expect(mid).toBeGreaterThan(outer)
    expect(outer).toBeGreaterThanOrEqual(0)
  })

  it('zera valores fora do alcance do raio', () => {
    expect(heatmapAlpha(-300, 128, 256)).toBe(0)
    expect(heatmapAlpha(128, 900, 256)).toBe(0)
  })
})
