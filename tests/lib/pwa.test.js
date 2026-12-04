import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8')

describe('modo offline', () => {
  it('registra service worker apenas em produção', () => {
    const main = read('src/main.js')
    expect(main).toContain("import.meta.env.PROD")
    expect(main).toContain("'serviceWorker' in navigator")
    expect(main).toContain("/sw.js")
  })

  it('mantém manifest e estratégia de cache do app e dos tiles', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'))
    const sw = read('public/sw.js')
    expect(manifest.name).toContain('ClimaxBR')
    expect(sw).toContain('caches.match(request)')
    expect(sw).toMatch(/arcgisonline/)
    expect(read('index.html')).toContain('/manifest.webmanifest')
  })

  it('não referencia o OpenWeatherMap no cache de tiles', () => {
    const sw = read('public/sw.js')
    expect(sw).toContain("const CACHE = 'climaxbr-v2'")
    expect(sw).not.toMatch(/openweathermap/i)
  })
})
