import { describe, expect, it } from 'vitest'
import { useBrowserPresence } from '../../src/composables/useBrowserPresence.js'

function fakeDoc() {
  const icon = { href: 'antigo.ico' }
  return {
    title: 'Original',
    querySelector: (selector) => (selector === 'link[rel="icon"]' ? icon : null),
    icon
  }
}

describe('presença no navegador', () => {
  it('marca nível crítico no título e no favicon e restaura ao sair', () => {
    const doc = fakeDoc()
    const presence = useBrowserPresence({ doc, baseTitle: 'CLIMAXBR | Sala de Situação' })
    presence.apply('critico')
    expect(doc.title).toContain('[CRÍTICO]')
    expect(doc.icon.href).toContain('f87171')
    presence.dispose()
    expect(doc.title).toBe('Original')
    expect(doc.icon.href).toBe('antigo.ico')
  })

  it('usa cor verde e título limpo no risco baixo', () => {
    const doc = fakeDoc()
    const presence = useBrowserPresence({ doc, baseTitle: 'CLIMAXBR | Sala de Situação' })
    presence.apply('baixo')
    expect(doc.title).toBe('CLIMAXBR | Sala de Situação')
    expect(doc.icon.href).toContain('34d399')
  })
})
