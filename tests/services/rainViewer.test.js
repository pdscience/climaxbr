import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RAINVIEWER_MANIFEST_URL,
  fetchRainViewerManifest,
  rainViewerFrameLabel,
  rainViewerTileUrl
} from '../../src/services/rainViewer.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function mockManifest(payload) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => payload })))
}

describe('RainViewer', () => {
  it('usa o manifesto público', () => {
    expect(RAINVIEWER_MANIFEST_URL).toBe('https://api.rainviewer.com/public/weather-maps.json')
  })

  it('normaliza host, frames passados e nowcast', async () => {
    mockManifest({
      host: 'https://tilecache.rainviewer.com',
      radar: {
        past: [{ time: 1764000000, path: '/v2/radar/123/256' }],
        nowcast: [{ time: 1764000600, path: '/v2/radar/nowcast_789/256' }]
      }
    })

    const result = await fetchRainViewerManifest()
    expect(result.host).toBe('https://tilecache.rainviewer.com')
    expect(result.past).toEqual([{ time: 1764000000, path: '/v2/radar/123/256' }])
    expect(result.nowcast).toEqual([{ time: 1764000600, path: '/v2/radar/nowcast_789/256' }])
    expect(typeof result.generatedAt).toBe('number')
  })

  it('retorna nowcast vazio quando ausente ou sem path', async () => {
    mockManifest({
      host: 'https://tilecache.rainviewer.com',
      radar: { past: [{ time: 1764000000, path: '/v2/radar/123/256' }], nowcast: [{ time: 2 }] }
    })
    const semChave = await fetchRainViewerManifest()
    expect(semChave.nowcast).toEqual([])

    mockManifest({
      host: 'https://tilecache.rainviewer.com',
      radar: { past: [{ time: 1764000000, path: '/v2/radar/123/256' }] }
    })
    const semNowcast = await fetchRainViewerManifest()
    expect(semNowcast.nowcast).toEqual([])
  })

  it('rejeita manifesto sem host ou sem frames passados', async () => {
    mockManifest({ radar: { past: [], nowcast: [{ time: 1, path: '/v2/radar/nowcast_x' }] } })
    await expect(fetchRainViewerManifest()).rejects.toThrow(/incompleto/)

    mockManifest({ host: 'https://tilecache.rainviewer.com' })
    await expect(fetchRainViewerManifest()).rejects.toThrow(/incompleto/)
  })

  it('monta URL de tile com opções padrão e personalizadas', () => {
    const frame = { path: '/v2/radar/123/256' }
    expect(rainViewerTileUrl('https://h', frame)).toBe('https://h/v2/radar/123/256/256/{z}/{x}/{y}/2/1_1.png')
    expect(rainViewerTileUrl('https://h', frame, { size: 512, color: 4, options: '0_0' })).toBe(
      'https://h/v2/radar/123/256/512/{z}/{x}/{y}/4/0_0.png'
    )
  })

  it('formata o horário do frame', () => {
    expect(rainViewerFrameLabel(0)).toMatch(/\d{2}:\d{2}/)
    expect(rainViewerFrameLabel(Number.NaN)).toBe('--:--')
  })
})
