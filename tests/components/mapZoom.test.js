import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')
const composable = readFileSync(new URL('../../src/composables/useTacticalMap.js', import.meta.url), 'utf8')

describe('controle de zoom do mapa', () => {
  it('fica no lado esquerdo, abaixo do chip de status do INPE', () => {
    expect(composable).toContain("L.control.zoom({ position: 'bottomleft' })")
    expect(css).toContain('.leaflet-control-zoom { position: absolute !important; bottom: auto !important; top: 220px !important; left: 12px !important; margin-bottom: 0 !important; }')
    expect(css).toContain('.leaflet-control-scale { position: absolute !important; bottom: auto !important; top: 200px !important; left: 12px !important; margin-bottom: 0 !important; }')
  })
})
