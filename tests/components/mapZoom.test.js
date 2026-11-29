import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')

describe('controle de zoom do mapa', () => {
  it('fica acima do cartão de simulação', () => {
    const rule = css.match(/\.leaflet-control-zoom \{[^}]*\}/)
    expect(rule).not.toBeNull()
    const margin = rule[0].match(/margin-bottom:\s*(\d+)px/)
    expect(margin).not.toBeNull()
    expect(Number(margin[1])).toBeGreaterThanOrEqual(90)
  })
})
