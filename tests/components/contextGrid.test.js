import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8')

describe('grade do contexto operacional', () => {
  it('organiza os seis indicadores em três colunas', () => {
    expect(css).toMatch(/\.context-grid \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
    expect(css).toContain('@media (min-width: 768px) { .context-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }')
    expect(css).not.toContain('.context-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }')
  })
})
