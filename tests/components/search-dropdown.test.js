import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')

function rule(selector) {
  const match = css.match(new RegExp('\\.' + selector + '\\s*\\{[^}]*\\}'))
  return match ? match[0] : ''
}

describe('dropdown de municípios', () => {
  it('o painel de localização não corta os resultados posicionados abaixo dele', () => {
    expect(rule('panel')).toContain('overflow: hidden')
    expect(rule('location-panel')).toContain('overflow: visible')
    expect(css.indexOf('.location-panel {')).toBeGreaterThan(css.indexOf('.panel {'))
  })
})
