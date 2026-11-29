import { describe, expect, it, vi } from 'vitest'
import { useDashboardData } from '../../src/composables/useDashboardData.js'
import { buildScenario } from '../../src/data/simulation.js'
import { CACHE_PREFIX, DEFAULT_LOCATION } from '../../src/lib/constants.js'
import { localISOInZone } from '../../src/lib/datetime.js'

const FIXED_NOW = new Date('2026-11-28T15:00:00Z')
const HOUR = 3600 * 1000

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function makeClock() {
  const timers = []
  return {
    timers,
    now: () => new Date(FIXED_NOW.getTime()),
    setTimeout: (fn) => { timers.push(fn); return timers.length },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {}
  }
}

function makeStorage(entries = {}) {
  const map = new Map(Object.entries(entries))
  return {
    map,
    getItem: vi.fn((key) => (map.has(key) ? map.get(key) : null)),
    setItem: vi.fn((key, value) => { map.set(key, String(value)) })
  }
}

function makeWeather(tag = 'A') {
  return {
    source: 'Open-Meteo',
    timezone: 'America/Campo_Grande',
    utcOffsetSeconds: -14400,
    current: {
      time: '2026-11-28T12:00',
      temp: tag === 'A' ? 41 : 42,
      apparent: 46,
      humidity: 12,
      precip: 0,
      code: 0,
      description: 'Céu limpo',
      cloud: 4,
      wind: 43,
      windDir: 64,
      gust: 67,
      cape: null
    },
    hourly: [
      { time: '2026-11-28T12:00', temp: 41, humidity: 12, precip: 0, probability: 0, code: 0, wind: 43, gust: 67, windDir: 64, cape: null, apparent: 46 },
      { time: '2026-11-28T18:00', temp: 38, humidity: 18, precip: 0, probability: 0, code: 0, wind: 40, gust: 60, windDir: 70, cape: null, apparent: 42 }
    ],
    daily: [],
    tag
  }
}

function makeInpe(hotspots = []) {
  return { hotspots, totalFeatures: hotspots.length, timestamp: FIXED_NOW.toISOString() }
}

function cacheKey() {
  return CACHE_PREFIX + Number(DEFAULT_LOCATION.lat).toFixed(3) + ':' + Number(DEFAULT_LOCATION.lon).toFixed(3)
}

function setup(overrides = {}) {
  const deps = {
    fetchWeather: vi.fn().mockResolvedValue(makeWeather()),
    fetchHotspots: vi.fn().mockResolvedValue(makeInpe()),
    fetchCities: vi.fn().mockResolvedValue([]),
    storage: makeStorage(),
    clock: makeClock(),
    ...overrides
  }
  return { deps, ...useDashboardData(deps) }
}

describe('useDashboardData — carregamento e cache', () => {
  it('descarta a resposta antiga quando duas consultas resolvem em ordem invertida', async () => {
    const first = deferred()
    const second = deferred()
    const { state, computed, actions } = setup({
      fetchWeather: vi.fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise)
    })

    const older = actions.loadWeather()
    const newer = actions.loadWeather()
    second.resolve(makeWeather('B'))
    await newer
    first.resolve(makeWeather('A'))
    await older

    expect(computed.displayWeather.value.tag).toBe('B')
    expect(state.api.weather.state).toBe('online')
    expect(state.weatherLoading.value).toBe(false)
  })

  it('cai para error sem lançar exceção quando storage e API falham', async () => {
    const failingStorage = {
      getItem: () => { throw new Error('acesso negado') },
      setItem: () => { throw new Error('acesso negado') }
    }
    const { state, actions } = setup({
      storage: failingStorage,
      fetchWeather: vi.fn().mockRejectedValue(new Error('offline'))
    })

    await expect(actions.loadWeather()).resolves.toBeUndefined()

    expect(state.api.weather.state).toBe('error')
    expect(state.weatherError.value).toContain('Falha na API Open-Meteo: offline.')
  })

  it('ignora cache com mais de 6 h', async () => {
    const storage = makeStorage({
      [cacheKey()]: JSON.stringify({ savedAt: FIXED_NOW.getTime() - 7 * HOUR, weather: makeWeather('CACHE') })
    })
    const { state, computed, actions } = setup({
      storage,
      fetchWeather: vi.fn().mockRejectedValue(new Error('offline'))
    })

    await actions.loadWeather()

    expect(storage.getItem).toHaveBeenCalledWith(cacheKey())
    expect(computed.displayWeather.value).toBeNull()
    expect(state.api.weather.state).toBe('error')
  })

  it('rejeita cache com savedAt ausente ou não finito', async () => {
    const entries = [
      JSON.stringify({ weather: makeWeather('SEM_DATA') }),
      JSON.stringify({ savedAt: 'invalid', weather: makeWeather('NAO_NUMERICO') }),
      JSON.stringify({ savedAt: null, weather: makeWeather('NULO') })
    ]

    for (const entry of entries) {
      const storage = makeStorage({ [cacheKey()]: entry })
      const { computed, state, actions } = setup({
        storage,
        fetchWeather: vi.fn().mockRejectedValue(new Error('offline'))
      })

      await actions.loadWeather()

      expect(computed.displayWeather.value).toBeNull()
      expect(state.api.weather.state).toBe('error')
    }
  })

  it('usa cache com 1 h e marca o estado como cache', async () => {
    const storage = makeStorage({
      [cacheKey()]: JSON.stringify({ savedAt: FIXED_NOW.getTime() - 1 * HOUR, weather: makeWeather('CACHE') })
    })
    const { state, computed, actions } = setup({
      storage,
      fetchWeather: vi.fn().mockRejectedValue(new Error('offline'))
    })

    await actions.loadWeather()

    expect(computed.displayWeather.value.tag).toBe('CACHE')
    expect(state.api.weather.state).toBe('cache')
    expect(state.weatherError.value).toContain('Exibindo telemetria em cache local')
  })

  it('marca api.inpe como empty quando não há focos', async () => {
    const { state, actions } = setup()

    await actions.loadHotspots()

    expect(state.api.inpe.state).toBe('empty')
    expect(state.api.inpe.detail).toBe('0 focos / 48h')
    expect(state.inpeLoading.value).toBe(false)
  })
})

describe('useDashboardData — localização e simulação', () => {
  it('rejeita latitude fora da faixa sem consultar a API', () => {
    const { deps, state, actions } = setup()
    state.manual.lat = '120'
    state.manual.lon = '-54.80556'

    actions.applyManualCoordinates()

    expect(state.manual.error).toBe('Latitude deve estar entre -90 e 90; longitude entre -180 e 180.')
    expect(deps.fetchWeather).not.toHaveBeenCalled()
  })

  it('aceita coordenadas com vírgula decimal e notifica em pt-BR', () => {
    const { deps, state, actions } = setup()
    state.manual.lat = '-22,22111'
    state.manual.lon = '-54,80556'
    state.manual.label = 'Posto avançado'

    actions.applyManualCoordinates()

    expect(state.manual.error).toBe('')
    expect(deps.fetchWeather).toHaveBeenCalledWith(-22.22111, -54.80556)
    expect(state.toast.value.message).toBe('Área de vigilância reposicionada para Posto avançado.')
    expect(state.manual.open).toBe(false)
  })

  it('valida a busca com menos de dois caracteres', async () => {
    const { deps, state, actions } = setup()
    state.cityQuery.value = 'a'

    await actions.searchCities()

    expect(state.searchError.value).toBe('Digite ao menos dois caracteres para buscar um município.')
    expect(deps.fetchCities).not.toHaveBeenCalled()
  })

  it('filtra resultados brasileiros e aplica o município escolhido', async () => {
    const brazilian = {
      name: 'Dourados', admin1: 'Mato Grosso do Sul', latitude: -22.22111,
      longitude: -54.80556, timezone: 'America/Campo_Grande', country_code: 'BR'
    }
    const foreign = { ...brazilian, name: 'Exterior', country_code: 'AR' }
    const { deps, state, actions } = setup({
      fetchCities: vi.fn().mockResolvedValue([brazilian, foreign])
    })
    state.cityQuery.value = 'dou'

    await actions.searchCities()
    actions.selectCity(brazilian)

    expect(state.cityResults.value).toEqual([brazilian])
    expect(state.location.value.name).toBe('Dourados')
    expect(state.location.value.uf).toBe('MS')
    expect(state.showCityResults.value).toBe(false)
    expect(deps.fetchWeather).toHaveBeenCalledWith(-22.22111, -54.80556)
  })

  it('troca a fonte para o cenário e usa evaluateFire no resumo e na timeline', () => {
    const { state, computed, actions } = setup()

    actions.toggleSimulation()

    expect(state.simulation.value).toBe(true)
    expect(computed.displayWeather.value).toBe(state.scenario.value.weather)
    expect(computed.displayWeather.value.current.cape).toBeNull()
    expect(typeof computed.displayWeather.value.current.apparent).toBe('number')
    expect(computed.summary.value.peakRisk.id).toBe('fire')
    expect(computed.forecastTimeline.value[0].risk.id).toBe('fire')
    expect(computed.bulletin.value.text).toContain('CENÁRIO SIMULADO')
  })

  it('troca o fenômeno ativo para alagamento sem atribuir a ele o texto de queimadas', () => {
    const { state, computed, actions } = setup()

    actions.toggleSimulation()
    actions.setActiveRisk('flood')

    expect(state.activeRiskId.value).toBe('flood')
    expect(computed.activeRisk.value.label).toBe('Alagamento')
    expect(computed.bulletin.value.text).toContain('FENÔMENO: Alagamento')
    expect(computed.operationalReading.value).toContain(computed.activeRisk.value.narrative[0])
    expect(computed.operationalReading.value).not.toContain('30-30-30')
    const fireLines = computed.bulletin.value.text.split('\n').filter((line) => line.includes('30-30-30'))
    expect(fireLines).toHaveLength(1)
    expect(fireLines[0]).toMatch(/^1\.6 Janela de pico/)
    expect(fireLines[0]).toContain('queimadas')
  })
})

describe('useDashboardData — relógio e cenário sintético', () => {
  it('formata relógios local, zulu e última sincronização em pt-BR', async () => {
    const { computed, actions } = setup()

    expect(computed.localClock.value).toBe('11:00:00')
    expect(computed.zuluClock.value).toBe('15:00:00')
    expect(computed.lastSyncLabel.value).toBe('--:--')

    await actions.loadWeather()
    expect(computed.lastSyncLabel.value).toBe('11:00:00')
  })

  it('gera 72 h, cape nulo e apparent preenchido no cenário', () => {
    const scenario = buildScenario({
      name: 'Dourados', uf: 'MS', lat: -22.22111, lon: -54.80556,
      timezone: 'America/Campo_Grande'
    }, FIXED_NOW)

    expect(scenario.weather.current.time).toBe(localISOInZone('America/Campo_Grande', FIXED_NOW))
    expect(scenario.weather.current.cape).toBeNull()
    expect(scenario.weather.current.apparent).toBe(48.4)
    expect(scenario.weather.hourly).toHaveLength(72)
    expect(scenario.weather.hourly[0].cape).toBeNull()
    expect(scenario.weather.hourly[0].apparent).toBeGreaterThan(40)
    expect(scenario.hotspots).toHaveLength(5)
    expect(scenario.hotspots[0].simulated).toBe(true)
  })
})

describe('useDashboardData — computados de apresentação', () => {
  it('expõe fuso, rótulos de data e coordenadas para o cabeçalho e localização', async () => {
    const { computed, actions } = setup()
    await actions.loadWeather()

    expect(computed.timezone.value).toBe('America/Campo_Grande')
    expect(computed.utcOffsetLabel.value).toBe('UTC-04:00')
    expect(computed.localDateShort.value).toBe('28 DE NOV')
    expect(computed.zuluDateShort.value).toBe('28 DE NOV')
    expect(computed.localDateLong.value).toMatch(/28 DE NOV DE 2026/)
    expect(computed.coordinateDms.value).toContain('22°')
    expect(computed.coordinateDecimal.value).toBe('-22.22111, -54.80556')
    expect(computed.timezoneCityLabel.value).toBe('MATO GROSSO DO SUL • America/Campo Grande')
  })

  it('expõe sparklines, máximos e leitura operacional para a telemetria', async () => {
    const { computed, actions } = setup()
    await actions.loadWeather()

    expect(computed.max72.value.maxTemp).toBe(41)
    expect(computed.sparkTemp.value.points).toContain(',')
    expect(computed.sparkHumidity.value.points).toContain(',')
    expect(computed.sparkGust.value.points).toContain(',')
    expect(computed.humidityStatus.value).toBe('CRÍTICO')
    expect(computed.humidityValueClass.value).toBe('value-danger')
    expect(computed.fireRisk.value.score).toBeGreaterThan(89)
    expect(computed.gaugeOffset.value).toBeLessThan(10)
    expect(computed.operationalReading.value).toContain('Os três critérios')
  })

  it('expõe o pico da linha temporal e o texto do seletor por fenômeno', async () => {
    const { computed, actions } = setup()
    await actions.loadWeather()

    expect(computed.peakRiskLabel.value).toBe('CRÍTICO / EXTREMO')
    expect(computed.peakRiskClass.value).toBe('red')
    actions.setActiveRisk('flood')
    expect(computed.riskContext.value).toContain('mm em 24 h')
  })
})
