import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDashboardData } from '../../src/composables/useDashboardData.js'
import { buildScenario } from '../../src/data/simulation.js'
import { CACHE_PREFIX, DEFAULT_LOCATION } from '../../src/lib/constants.js'
import { localISOInZone } from '../../src/lib/datetime.js'
import { ALERT_STATE_KEY } from '../../src/lib/riskAlerts.js'
import { HISTORY_KEY_PREFIX, saveRiskSnapshot } from '../../src/lib/riskHistory.js'
import { evaluateAll } from '../../src/lib/risk/registry.js'
import { fetchClimateAnomaly } from '../../src/services/climateArchive.js'

vi.mock('../../src/lib/risk/registry.js', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, evaluateAll: vi.fn(actual.evaluateAll) }
})

beforeEach(() => {
  vi.mocked(evaluateAll).mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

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

function historyKey(location = DEFAULT_LOCATION) {
  return HISTORY_KEY_PREFIX + Number(location.lat).toFixed(3) + ':' + Number(location.lon).toFixed(3)
}

function makeAir() {
  return {
    time: '2026-11-28T15:00', pm25: 42.5, pm10: 60, usAqi: 118,
    source: 'Open-Meteo Air Quality', fetchedAt: FIXED_NOW.getTime()
  }
}

function makeAnomaly() {
  return {
    tempAnomaly: 3.2, accumulatedPrecip: 12.4, dryDays: 21, meanTemp: 26.1,
    fetchedAt: FIXED_NOW.getTime()
  }
}

function setup(overrides = {}) {
  const deps = {
    fetchWeather: vi.fn().mockResolvedValue(makeWeather()),
    fetchHotspots: vi.fn().mockResolvedValue(makeInpe()),
    fetchCities: vi.fn().mockResolvedValue([]),
    fetchAir: vi.fn().mockResolvedValue(makeAir()),
    fetchAnomaly: vi.fn().mockResolvedValue(makeAnomaly()),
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

describe('useDashboardData — integração de contexto, histórico e alertas', () => {
  it('carrega clima, focos, ar e arquivo climático em uma única sincronização', async () => {
    const { deps, actions } = setup()

    await actions.loadAll()

    expect(deps.fetchWeather).toHaveBeenCalledTimes(1)
    expect(deps.fetchHotspots).toHaveBeenCalledTimes(1)
    expect(deps.fetchAir).toHaveBeenCalledWith(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon)
    expect(deps.fetchAnomaly).toHaveBeenCalledWith(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon, '2026-11-28')
  })

  it('mantém air nulo e a telemetria intacta quando a consulta de ar falha', async () => {
    const { state, computed, actions } = setup({
      fetchAir: vi.fn().mockRejectedValue(new Error('ar offline'))
    })

    await expect(actions.loadAll()).resolves.toBeUndefined()

    expect(state.air.value).toBeNull()
    expect(state.airState.value).toBe('error')
    expect(computed.displayWeather.value.tag).toBe('A')
    expect(state.weatherError.value).toBe('')
  })

  it('mantém anomaly nula e o painel funcional quando o arquivo climático falha', async () => {
    const { state, computed, actions } = setup({
      fetchAnomaly: vi.fn().mockRejectedValue(new Error('arquivo offline'))
    })

    await actions.loadAll()

    expect(state.anomaly.value).toBeNull()
    expect(state.anomalyState.value).toBe('error')
    expect(computed.risks.value).toHaveLength(7)
    expect(computed.displayWeather.value.tag).toBe('A')
  })

  it('mostra -- no contexto quando o arquivo devolve precipitação vazia, sem derrubar o painel', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        daily: {
          time: ['2026-11-29', '2026-11-30'],
          temperature_2m_max: [30, 31],
          precipitation_sum: []
        }
      })
    })))
    const { state, computed, actions } = setup({ fetchAnomaly: fetchClimateAnomaly })

    await actions.loadAll()

    expect(state.anomalyState.value).toBe('online')
    expect(computed.operationalContext.value.precip30d).toBe('--')
    expect(computed.operationalContext.value.dryDays).toBe('--')
    expect(computed.operationalContext.value.tempAnomaly).toBe('0,5 °C')
    expect(computed.risks.value).toHaveLength(7)
  })

  it('isola falha síncrona das fontes de contexto sem quebrar a telemetria', async () => {
    const { state, computed, actions } = setup({
      fetchAir: vi.fn(() => { throw new Error('ar quebrou') }),
      fetchAnomaly: vi.fn(() => { throw new Error('arquivo quebrou') })
    })

    await expect(actions.loadAll()).resolves.toBeUndefined()

    expect(state.air.value).toBeNull()
    expect(state.anomaly.value).toBeNull()
    expect(computed.displayWeather.value.tag).toBe('A')
  })

  it('computa sete riscos e entrega ar e anomalia como contexto do evaluateAll', async () => {
    const { state, computed, actions } = setup()

    await actions.loadAll()
    const result = computed.risks.value

    expect(result.map((risk) => risk.id)).toEqual([
      'fire', 'flood', 'storm', 'heat', 'wind', 'drought', 'smoke'
    ])
    expect(evaluateAll).toHaveBeenCalledWith(
      state.liveWeather.value, state.liveHotspots.value, state.location.value,
      { air: state.air.value, anomaly: state.anomaly.value }
    )
  })

  it('grava snapshot somente com leitura válida de clima e fora da simulação, preservando outra coordenada', async () => {
    const other = { lat: -20.5, lon: -54.6 }
    const otherEntries = [{ at: FIXED_NOW.toISOString(), scores: { fire: 10 } }]
    const storage = makeStorage({ [historyKey(other)]: JSON.stringify(otherEntries) })
    const saveSnapshot = vi.fn((location, risks, at, target) => saveRiskSnapshot(location, risks, at, target))
    const { actions } = setup({ storage, saveSnapshot })

    expect(saveSnapshot).not.toHaveBeenCalled()
    await actions.loadAll()

    expect(saveSnapshot).toHaveBeenCalledTimes(1)
    expect(storage.map.has(historyKey())).toBe(true)
    expect(JSON.parse(storage.map.get(historyKey(other)))).toEqual(otherEntries)
  })

  it('não grava histórico quando a leitura de clima falha', async () => {
    const saveSnapshot = vi.fn()
    const { state, actions } = setup({
      saveSnapshot,
      fetchWeather: vi.fn().mockRejectedValue(new Error('offline'))
    })

    const pending = actions.loadAll()
    expect(pending).toBeInstanceOf(Promise)
    await pending

    expect(state.api.weather.state).toBe('error')
    expect(saveSnapshot).not.toHaveBeenCalled()
  })

  it('expõe o histórico da coordenada atual sem misturar outras coordenadas', async () => {
    const other = { lat: -20.5, lon: -54.6 }
    const storage = makeStorage({
      [historyKey(other)]: JSON.stringify([{ at: FIXED_NOW.toISOString(), scores: { fire: 1 } }])
    })
    const { computed, actions } = setup({ storage })

    await actions.loadAll()

    expect(computed.riskHistory.value).toHaveLength(1)
    expect(computed.riskHistory.value[0].scores.fire).toBeGreaterThan(0)
  })

  it('na simulação mostra -- nos indicadores e não grava histórico nem dispara notificação', async () => {
    const saveSnapshot = vi.fn()
    const handleRisks = vi.fn()
    const notifications = { requestPermission: vi.fn().mockResolvedValue('granted'), handleRisks }
    const { computed, actions } = setup({ saveSnapshot, notifications })

    await actions.loadAll()
    expect(saveSnapshot).toHaveBeenCalledTimes(1)
    expect(handleRisks).toHaveBeenCalledTimes(1)

    actions.toggleSimulation()

    expect(computed.operationalContext.value.tempAnomaly).toBe('--')
    expect(computed.operationalContext.value.precip30d).toBe('--')
    expect(computed.operationalContext.value.pm25).toBe('--')
    expect(computed.operationalContext.value.usAqi).toBe('--')

    await actions.refreshAll()

    expect(saveSnapshot).toHaveBeenCalledTimes(1)
    expect(handleRisks).toHaveBeenCalledTimes(1)
  })

  it('só habilita alertas quando a permissão do navegador não está negada', async () => {
    class DeniedNotification {
      static permission = 'denied'
      static requestPermission = vi.fn(async () => 'denied')
    }
    vi.stubGlobal('Notification', DeniedNotification)
    const { state, actions } = setup()

    expect(state.alertSettings.available).toBe(false)
    expect(state.alertSettings.permission).toBe('denied')
    expect(await actions.requestAlerts()).toBe('denied')
    expect(DeniedNotification.requestPermission).not.toHaveBeenCalled()
    expect(state.alertEnabled.value).toBe(false)
  })

  it('ativa alertas quando a permissão é concedida', async () => {
    class GrantedNotification {
      static permission = 'granted'
      static requestPermission = vi.fn(async () => 'granted')
    }
    vi.stubGlobal('Notification', GrantedNotification)
    const { state, actions } = setup()

    expect(state.alertSettings.available).toBe(true)
    expect(await actions.requestAlerts()).toBe('granted')
    expect(state.alertEnabled.value).toBe(true)
    expect(state.alertSettings.permission).toBe('granted')
  })

  it('persiste o throttle em ALERT_STATE_KEY e adapta o alerta para a Notification nativa', async () => {
    const created = []
    class FakeNotification {
      static permission = 'granted'
      static requestPermission = vi.fn(async () => 'granted')
      constructor(title, options) { created.push({ title, options }) }
    }
    vi.stubGlobal('Notification', FakeNotification)
    const storage = makeStorage()
    const { actions } = setup({ storage })

    await actions.loadAll()

    expect(storage.map.has(ALERT_STATE_KEY)).toBe(true)
    expect(created.length).toBeGreaterThan(0)
    expect(created[0].title).toContain('ClimaxBR')
    expect(created[0].options.body).toContain('módulo')
  })
})
