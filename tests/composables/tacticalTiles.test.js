import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('../../src/composables/useTacticalMap.js', import.meta.url), 'utf8')

describe('tiles do mapa tático', () => {
  it('usa base escura sem exigir chave de API', () => {
    expect(source).toContain('World_Dark_Gray_Base')
    expect(source).not.toContain('basemaps.cartocdn.com')
    expect(source).toContain('Esri, HERE, Garmin')
  })
})
