import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const { fetchOpenMeteoGrid, fetchRainViewerManifest } = vi.hoisted(() => ({
  fetchOpenMeteoGrid: vi.fn(async (points) => points.map((point) => ({ ...point, temp: 25 }))),
  fetchRainViewerManifest: vi.fn(async () => ({
    host: 'https://h',
    past: [{ time: 1, path: '/p1' }, { time: 2, path: '/p2' }],
    nowcast: [{ time: 3, path: '/n1' }],
    generatedAt: 1
  }))
}))

vi.mock('vue', async () => {
  const actual = await vi.importActual('vue')
  return { ...actual, onMounted: () => {}, onBeforeUnmount: () => {} }
})

vi.mock('../../src/services/openMeteoGrid.js', () => ({
  GRID_TTL_MS: 600000,
  fetchOpenMeteoGrid,
  buildGrid: () => ({
    points: [{ lat: 1, lon: 2 }],
    bounds: [[0, 1], [2, 3]],
    rows: 1,
    cols: 1
  })
}))

vi.mock('../../src/services/rainViewer.js', () => ({ fetchRainViewerManifest }))

import { useWeatherMapsData } from '../../src/composables/useWeatherMapsData.js'

beforeEach(() => {
  fetchOpenMeteoGrid.mockClear()
  fetchRainViewerManifest.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

function makeData(simulation = false) {
  return useWeatherMapsData({
    location: ref({ lat: 1, lon: 2 }),
    simulation: ref(simulation),
    weather: ref({ current: { temp: 30, wind: 10, windDir: 90, precip: 0 } }),
    hotspots: ref([]),
    routeLayer: ref('rain')
  })
}

describe('dados dos mapas meteorológicos', () => {
  it('usa apenas fontes sem chave por camada', () => {
    const data = makeData()
    expect(data.source.value).toBe('rainviewer')
    data.setLayer('heat')
    expect(data.source.value).toBe('open-meteo')
    data.setLayer('wind')
    expect(data.source.value).toBe('open-meteo')
  })

  it('não consulta fontes externas em simulação', async () => {
    const data = makeData(true)
    await data.refresh()

    expect(fetchOpenMeteoGrid).not.toHaveBeenCalled()
    expect(fetchRainViewerManifest).not.toHaveBeenCalled()
    expect(data.gridState.value).toBe('simulated')
    expect(data.grid.value.points).toHaveLength(1)
  })

  it('carrega grade e radar quando não há simulação', async () => {
    const data = makeData()
    await data.refresh()

    expect(fetchOpenMeteoGrid).toHaveBeenCalledTimes(1)
    expect(fetchRainViewerManifest).toHaveBeenCalledTimes(1)
    expect(data.gridState.value).toBe('online')
    expect(data.rainState.value).toBe('online')
    expect(data.rainHost.value).toBe('https://h')
  })

  it('mescla past e nowcast com índice no último quadro observado', async () => {
    const data = makeData()
    await data.refresh()

    expect(data.rainFrames.value.map((frame) => frame.path)).toEqual(['/p1', '/p2', '/n1'])
    expect(data.pastCount.value).toBe(2)
    expect(data.frameIndex.value).toBe(1)

    data.setFrame(2)
    expect(data.frameIndex.value).toBe(2)
    data.setFrame(9)
    expect(data.frameIndex.value).toBe(2)
  })

  it('refresh forçado ignora o cache e busca o manifesto novamente', async () => {
    await makeData().refresh()
    fetchRainViewerManifest.mockClear()
    fetchOpenMeteoGrid.mockClear()

    await makeData().refresh({ force: true })

    expect(fetchRainViewerManifest).toHaveBeenCalledTimes(1)
    expect(fetchOpenMeteoGrid).toHaveBeenCalledTimes(1)
  })

  it('timeline fica só com o passado quando nowcast está vazio', async () => {
    vi.useFakeTimers()
    vi.advanceTimersByTime(121000)
    fetchRainViewerManifest.mockResolvedValueOnce({
      host: 'https://h',
      past: [{ time: 1, path: '/p1' }],
      nowcast: [],
      generatedAt: 1
    })
    const data = makeData()
    await data.refresh()

    expect(data.rainFrames.value).toHaveLength(1)
    expect(data.pastCount.value).toBe(1)
    expect(data.frameIndex.value).toBe(0)
  })
})
