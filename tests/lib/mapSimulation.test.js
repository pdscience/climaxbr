import { describe, expect, it } from 'vitest'
import { externalLayerAllowed } from '../../src/lib/mapSimulation.js'

describe('camadas externas em simulação', () => {
  it('permite todas as fontes fora da simulação', () => {
    expect(externalLayerAllowed(false, 'rainviewer')).toBe(true)
    expect(externalLayerAllowed(false, 'firms')).toBe(true)
  })

  it('bloqueia camadas com chave ou rede quando a simulação está ativa', () => {
    expect(externalLayerAllowed(true, 'rainviewer')).toBe(false)
    expect(externalLayerAllowed(true, 'firms')).toBe(false)
    expect(externalLayerAllowed(true, 'open-meteo')).toBe(true)
  })
})
