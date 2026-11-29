import { computed as computedRef, reactive, ref } from 'vue'
import { buildScenario } from '../data/simulation.js'
import { buildBulletin } from '../lib/bulletin.js'
import { CACHE_PREFIX, DEFAULT_LOCATION, MONITOR_RADIUS_KM } from '../lib/constants.js'
import { freshnessLabel, highestLevel, suspectWarnings } from '../lib/dataIntegrity.js'
import {
  dateLabels, operationalReading as operationalReadingFrom, peakInfo,
  riskContext as riskContextFrom, sparkline
} from '../lib/dashboardView.js'
import { formatEmission, localISOInZone, offsetLabel, timezoneOffsetSeconds } from '../lib/datetime.js'
import { buildForecastTimeline, buildWindowSummary, getUpcomingHours } from '../lib/forecast.js'
import { dms, formatCoordinate, formatInteger, formatNumber, stateToUF } from '../lib/format.js'
import { ALERT_STATE_KEY } from '../lib/riskAlerts.js'
import { readRiskHistory, saveRiskSnapshot } from '../lib/riskHistory.js'
import { evaluateFire } from '../lib/risk/fire.js'
import { evaluateAll, RISK_MODULES } from '../lib/risk/registry.js'
import { fetchAirQuality } from '../services/airQuality.js'
import { fetchClimateAnomaly } from '../services/climateArchive.js'
import { fetchGeocoding } from '../services/geocoding.js'
import { fetchInpeHotspots } from '../services/inpe.js'
import { fetchOpenMeteo } from '../services/openMeteo.js'
import { useRiskNotifications } from './useRiskNotifications.js'
import { clockNow, useClock } from './useClock.js'

export function useDashboardData(deps = {}) {
  const provider = deps.clock || globalThis
  const storage = deps.storage !== undefined ? deps.storage : (typeof localStorage !== 'undefined' ? localStorage : null)
  const fetchWeather = deps.fetchWeather || fetchOpenMeteo
  const fetchHotspots = deps.fetchHotspots || fetchInpeHotspots
  const fetchCities = deps.fetchCities || fetchGeocoding
  const fetchAir = deps.fetchAir || fetchAirQuality
  const fetchAnomaly = deps.fetchAnomaly || fetchClimateAnomaly
  const saveSnapshot = deps.saveSnapshot || saveRiskSnapshot
  const readHistory = deps.readHistory || readRiskHistory
  const { now, tick, start: startClock, stop: stopClock } = useClock(provider)

  function notificationPermission() {
    if (typeof Notification === 'undefined') return 'unsupported'
    return Notification.permission || 'default'
  }

  function readAlertState() {
    try {
      if (!storage) return {}
      const raw = storage.getItem(ALERT_STATE_KEY)
      const parsed = raw ? JSON.parse(raw) : null
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch (err) {
      return {}
    }
  }

  function writeAlertState(value) {
    try {
      if (!storage) return
      storage.setItem(ALERT_STATE_KEY, JSON.stringify(value))
    } catch (err) {}
  }

  function notifyBrowserAlert(alert) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return null
    try {
      return new Notification(alert.title, { body: alert.body })
    } catch (err) {
      return null
    }
  }

  const notifications = deps.notifications || useRiskNotifications({
    getState: readAlertState,
    setState: writeAlertState,
    notify: deps.notifyRisk || notifyBrowserAlert
  })

  const location = ref({ ...DEFAULT_LOCATION })
  const liveWeather = ref(null)
  const liveHotspots = ref([])
  const scenario = ref(null)
  const simulation = ref(false)
  const activeRiskId = ref('fire')
  const weatherLoading = ref(false)
  const inpeLoading = ref(false)
  const air = ref(null)
  const anomaly = ref(null)
  const airState = ref('loading')
  const anomalyState = ref('loading')
  const initialPermission = notificationPermission()
  const alertEnabled = ref(initialPermission === 'granted')
  const alertSettings = reactive({
    available: initialPermission !== 'denied' && initialPermission !== 'unsupported',
    permission: initialPermission,
    denied: initialPermission === 'denied'
  })
  const weatherError = ref('')
  const inpeError = ref('')
  const lastSync = ref(null)
  const lastInpeSync = ref(null)
  const toast = ref(null)
  const copyFeedback = ref('')
  const cityQuery = ref('')
  const cityResults = ref([])
  const showCityResults = ref(false)
  const searchLoading = ref(false)
  const searchError = ref('')
  const activeTab = ref('full')
  const manual = reactive({
    open: false,
    lat: '-22.22111',
    lon: '-54.80556',
    label: '',
    error: ''
  })
  const api = reactive({
    weather: { state: 'loading', latency: null, detail: '', at: null },
    inpe: { state: 'loading', latency: null, detail: '', at: null }
  })

  let weatherSeq = 0
  let inpeSeq = 0
  let contextSeq = 0
  let toastTimer = null
  let copyTimer = null
  const historyVersion = ref(0)

  const state = {
    location, liveWeather, liveHotspots, scenario, simulation, activeRiskId,
    weatherLoading, inpeLoading, weatherError, inpeError, api, lastSync, lastInpeSync,
    now, toast, copyFeedback, cityQuery, cityResults, showCityResults,
    searchLoading, searchError, manual, activeTab,
    air, anomaly, airState, anomalyState, alertEnabled, alertSettings
  }

  function setTimer(fn, ms) {
    const set = typeof provider.setTimeout === 'function' ? provider.setTimeout.bind(provider) : setTimeout
    const id = set(fn, ms)
    if (id && typeof id.unref === 'function') id.unref()
    return id
  }

  function clearTimer(id) {
    if (id === null || id === undefined) return
    const clear = typeof provider.clearTimeout === 'function' ? provider.clearTimeout.bind(provider) : clearTimeout
    clear(id)
  }

  function monotonic() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now()
    return now.value.getTime()
  }

  function notify(message, type) {
    const text = message && typeof message === 'object' ? (message.body || message.title || '') : message
    toast.value = { message: text, type: type || 'success' }
    clearTimer(toastTimer)
    toastTimer = setTimer(() => { toast.value = null }, 4200)
  }

  function contextValue(raw, digits, suffix) {
    if (raw === null || raw === undefined || raw === '') return '--'
    const text = formatNumber(raw, digits)
    return text === '--' ? '--' : text + (suffix || '')
  }

  function contextInteger(raw, suffix) {
    if (raw === null || raw === undefined || raw === '') return '--'
    const text = formatInteger(raw)
    return text === '--' ? '--' : text + (suffix || '')
  }

  function publishRiskSnapshot() {
    if (simulation.value || api.weather.state !== 'online' || !displayWeather.value) return
    const snapshot = risks.value
    if (!snapshot.length) return
    const at = clockNow(provider)
    try {
      saveSnapshot(location.value, snapshot, at, storage)
      historyVersion.value++
    } catch (err) {}
    try {
      notifications.handleRisks(snapshot, at)
    } catch (err) {}
  }

  function cacheKey() {
    return CACHE_PREFIX + Number(location.value.lat).toFixed(3) + ':' + Number(location.value.lon).toFixed(3)
  }

  function saveWeatherCache(weather) {
    try {
      if (!storage) return
      storage.setItem(cacheKey(), JSON.stringify({ savedAt: now.value.getTime(), weather }))
    } catch (err) {}
  }

  function readWeatherCache() {
    try {
      if (!storage) return null
      const raw = storage.getItem(cacheKey())
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (!parsed || !parsed.weather) return null
      const savedAt = parsed.savedAt
      if (typeof savedAt !== 'number' || !Number.isFinite(savedAt) || now.value.getTime() - savedAt > 6 * 3600 * 1000) return null
      return parsed
    } catch (err) {
      return null
    }
  }

  const displayWeather = computedRef(() => (simulation.value && scenario.value ? scenario.value.weather : liveWeather.value))
  const displayHotspots = computedRef(() => (simulation.value && scenario.value ? scenario.value.hotspots : liveHotspots.value))
  const current = computedRef(() => (displayWeather.value ? displayWeather.value.current : null))
  const risks = computedRef(() => {
    if (!displayWeather.value) return []
    const context = {
      air: simulation.value ? null : air.value,
      anomaly: simulation.value ? null : anomaly.value
    }
    const evaluated = evaluateAll(displayWeather.value, displayHotspots.value, location.value, context)
    return RISK_MODULES.map((module) => Object.assign({ id: module.id, label: module.label }, evaluated[module.id]))
  })
  const riskHistory = computedRef(() => {
    if (!storage) return []
    try {
      historyVersion.value
      return readHistory(location.value, now.value, storage)
    } catch (err) {
      return []
    }
  })
  const operationalContext = computedRef(() => {
    const hidden = simulation.value
    const a = hidden ? null : anomaly.value
    const q = hidden ? null : air.value
    return {
      simulated: hidden,
      tempAnomaly: contextValue(a && a.tempAnomaly, 1, ' °C'),
      precip30d: contextValue(a && a.accumulatedPrecip, 1, ' mm'),
      dryDays: contextInteger(a && a.dryDays, ' dias'),
      meanTemp: contextValue(a && a.meanTemp, 1, ' °C'),
      pm25: contextValue(q && q.pm25, 1, ' µg/m³'),
      pm10: contextValue(q && q.pm10, 1, ' µg/m³'),
      usAqi: contextInteger(q && q.usAqi),
      airSource: hidden || !q ? '--' : (q.source || '--'),
      anomalySource: hidden || !a ? '--' : 'Open-Meteo Archive'
    }
  })
  const activeRisk = computedRef(() => risks.value.find((risk) => risk.id === activeRiskId.value) || null)
  const summary = computedRef(() => (displayWeather.value ? buildWindowSummary(displayWeather.value, evaluateFire) : null))
  const forecastTimeline = computedRef(() => (displayWeather.value ? buildForecastTimeline(displayWeather.value, evaluateFire) : []))
  const timezone = computedRef(() => (displayWeather.value && displayWeather.value.timezone) || location.value.timezone || 'America/Campo_Grande')
  const utcOffsetSeconds = computedRef(() => {
    if (displayWeather.value && Number.isFinite(Number(displayWeather.value.utcOffsetSeconds))) {
      return Number(displayWeather.value.utcOffsetSeconds)
    }
    return timezoneOffsetSeconds(timezone.value, now.value)
  })
  const downwindDirection = computedRef(() => {
    if (!current.value) return 0
    return (Number(current.value.windDir) + 180) % 360
  })
  const nearestHotspot = computedRef(() => (displayHotspots.value.length ? displayHotspots.value[0] : null))
  const localClock = computedRef(() => new Intl.DateTimeFormat('pt-BR', {
    timeZone: timezone.value, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(now.value))
  const zuluClock = computedRef(() => new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(now.value))
  const lastSyncLabel = computedRef(() => {
    if (!lastSync.value) return '--:--'
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        timeZone: timezone.value, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).format(lastSync.value)
    } catch (err) {
      return '--:--'
    }
  })
  const utcOffsetLabel = computedRef(() => offsetLabel(utcOffsetSeconds.value))
  const nextHours24 = computedRef(() => getUpcomingHours(displayWeather.value, 24))
  const sparkTemp = computedRef(() => sparkline(nextHours24.value.map((hour) => hour.temp)))
  const sparkHumidity = computedRef(() => sparkline(nextHours24.value.map((hour) => hour.humidity)))
  const sparkGust = computedRef(() => sparkline(nextHours24.value.map((hour) => hour.gust)))
  const max72 = computedRef(() => summary.value || { maxTemp: null, minHumidity: null, maxGust: null, maxWind: null })
  const humidityValueClass = computedRef(() => {
    if (!current.value) return ''
    if (current.value.humidity < 30) return 'value-danger'
    if (current.value.humidity <= 45) return 'value-warn'
    return ''
  })
  const humidityStatus = computedRef(() => {
    if (!current.value) return '--'
    if (current.value.humidity < 30) return 'CRÍTICO'
    if (current.value.humidity <= 45) return 'ATENÇÃO'
    return 'FAIXA OK'
  })
  const coordinateDms = computedRef(() => dms(location.value.lat, 'lat') + '  ' + dms(location.value.lon, 'lon'))
  const coordinateDecimal = computedRef(() => formatCoordinate(location.value.lat) + ', ' + formatCoordinate(location.value.lon))
  const timezoneCityLabel = computedRef(() => {
    const stateName = location.value.state ? String(location.value.state).toUpperCase() : 'BRASIL'
    return stateName + ' • ' + String(timezone.value).replace(/_/g, ' ')
  })
  const dateParts = computedRef(() => dateLabels(now.value, timezone.value))
  const localDateShort = computedRef(() => dateParts.value.localDateShort)
  const zuluDateShort = computedRef(() => dateParts.value.zuluDateShort)
  const localDateLong = computedRef(() => dateParts.value.localDateLong)
  const fireRisk = computedRef(() => risks.value.find((risk) => risk.id === 'fire') || null)
  const gaugeCircumference = 2 * Math.PI * 33
  const gaugeOffset = computedRef(() => (fireRisk.value ? gaugeCircumference * (1 - fireRisk.value.score / 100) : gaugeCircumference))
  const peak = computedRef(() => peakInfo(forecastTimeline.value))
  const peakRiskLabel = computedRef(() => peak.value.label)
  const peakRiskClass = computedRef(() => peak.value.css)
  const operationalReading = computedRef(() => operationalReadingFrom(activeRisk.value, simulation.value))
  const riskContext = computedRef(() => riskContextFrom(activeRiskId.value, activeRisk.value, current.value))

  const bulletin = computedRef(() => {
    const localNow = localISOInZone(timezone.value, now.value)
    const zuluNow = now.value.toISOString().slice(0, 16)
    const reference = 'SF-' + localNow.slice(0, 10).replace(/-/g, '') + '-' + localNow.slice(11, 16).replace(':', '')
    return buildBulletin({
      current: current.value,
      risk: activeRisk.value,
      riskId: activeRiskId.value,
      location: location.value,
      hotspots: displayHotspots.value,
      summary: summary.value,
      downwindDirection: downwindDirection.value,
      simulation: simulation.value,
      timezone: timezone.value,
      utcOffsetSeconds: utcOffsetSeconds.value,
      reference,
      localNowText: formatEmission(localNow),
      zuluNowText: formatEmission(zuluNow)
    })
  })

  const dataFreshness = computedRef(() => ({
    weather: freshnessLabel(api.weather.at, now.value),
    inpe: freshnessLabel(api.inpe.at, now.value),
    air: freshnessLabel(air.value && air.value.fetchedAt, now.value),
    anomaly: freshnessLabel(anomaly.value && anomaly.value.fetchedAt, now.value)
  }))
  const dataWarnings = computedRef(() => (simulation.value ? [] : suspectWarnings(displayWeather.value)))
  const highestRiskLevel = computedRef(() => highestLevel(risks.value))

  const computed = {
    displayWeather, displayHotspots, current, risks, activeRisk, summary,
    forecastTimeline, downwindDirection, nearestHotspot, bulletin,
    localClock, zuluClock, lastSyncLabel, timezone, utcOffsetSeconds, utcOffsetLabel,
    localDateShort, zuluDateShort, localDateLong, max72, sparkTemp, sparkHumidity,
    sparkGust, humidityStatus, humidityValueClass, coordinateDms, coordinateDecimal,
    timezoneCityLabel, fireRisk, gaugeCircumference, gaugeOffset, peakRiskLabel,
    peakRiskClass, operationalReading, riskContext,
    riskHistory, operationalContext, dataFreshness, dataWarnings, highestRiskLevel
  }

  async function loadWeather() {
    const seq = ++weatherSeq
    const lat = location.value.lat
    const lon = location.value.lon
    weatherLoading.value = true
    weatherError.value = ''
    api.weather.state = 'loading'
    api.weather.detail = 'consultando modelo'
    const started = monotonic()
    try {
      const weather = await fetchWeather(lat, lon)
      if (seq !== weatherSeq) return
      liveWeather.value = weather
      lastSync.value = clockNow(provider)
      api.weather.state = 'online'
      api.weather.latency = Math.round(monotonic() - started)
      api.weather.detail = 'modelo horário'
      api.weather.at = clockNow(provider)
      if (weather.timezone) {
        location.value = Object.assign({}, location.value, { timezone: weather.timezone })
      }
      saveWeatherCache(weather)
    } catch (error) {
      if (seq !== weatherSeq) return
      weatherError.value = 'Falha na API Open-Meteo: ' + (error && error.message ? error.message : 'erro de rede') + '.'
      api.weather.latency = null
      if (!liveWeather.value) {
        const cached = readWeatherCache()
        if (cached) {
          liveWeather.value = cached.weather
          api.weather.state = 'cache'
          api.weather.detail = 'cache local'
          api.weather.at = new Date(cached.savedAt)
          weatherError.value += ' Exibindo telemetria em cache local de ' + new Date(cached.savedAt).toLocaleString('pt-BR') + '.'
        } else {
          api.weather.state = 'error'
          api.weather.detail = 'sem resposta'
        }
      } else {
        api.weather.state = 'error'
        api.weather.detail = 'última leitura retida'
        weatherError.value += ' A última telemetria válida foi mantida no painel.'
      }
    } finally {
      if (seq === weatherSeq) weatherLoading.value = false
    }
  }

  async function loadHotspots() {
    const seq = ++inpeSeq
    const lat = location.value.lat
    const lon = location.value.lon
    inpeLoading.value = true
    inpeError.value = ''
    api.inpe.state = 'loading'
    api.inpe.detail = 'consultando WFS'
    const started = monotonic()
    try {
      const result = await fetchHotspots(lat, lon, MONITOR_RADIUS_KM)
      if (seq !== inpeSeq) return
      const hotspots = result.hotspots || []
      liveHotspots.value = hotspots
      lastInpeSync.value = clockNow(provider)
      api.inpe.latency = Math.round(monotonic() - started)
      api.inpe.at = clockNow(provider)
      if (hotspots.length) {
        api.inpe.state = 'online'
        api.inpe.detail = hotspots.length + ' focos / 48h'
      } else {
        api.inpe.state = 'empty'
        api.inpe.detail = '0 focos / 48h'
      }
    } catch (error) {
      if (seq !== inpeSeq) return
      liveHotspots.value = []
      inpeError.value = 'Falha na consulta ao INPE/BDQueimadas: ' + (error && error.message ? error.message : 'erro de rede') + '.'
      api.inpe.state = 'error'
      api.inpe.latency = null
      api.inpe.detail = 'sem acesso'
    } finally {
      if (seq === inpeSeq) inpeLoading.value = false
    }
  }

  async function loadContextSources() {
    const seq = ++contextSeq
    const lat = location.value.lat
    const lon = location.value.lon
    const date = localISOInZone(timezone.value, now.value).slice(0, 10)
    airState.value = 'loading'
    anomalyState.value = 'loading'
    const results = await Promise.allSettled([
      Promise.resolve().then(() => fetchAir(lat, lon)),
      Promise.resolve().then(() => fetchAnomaly(lat, lon, date))
    ])
    if (seq !== contextSeq) return
    if (results[0].status === 'fulfilled' && results[0].value) {
      air.value = results[0].value
      airState.value = 'online'
    } else {
      air.value = null
      airState.value = 'error'
    }
    if (results[1].status === 'fulfilled' && results[1].value) {
      anomaly.value = results[1].value
      anomalyState.value = 'online'
    } else {
      anomaly.value = null
      anomalyState.value = 'error'
    }
  }

  function loadAll() {
    const weather = loadWeather()
    const hotspots = loadHotspots()
    const context = loadContextSources()
    return Promise.all([weather, hotspots, context]).then(() => {
      publishRiskSnapshot()
    })
  }

  function refreshAll() {
    return loadAll()
  }

  async function requestAlerts() {
    if (alertSettings.denied) return 'denied'
    const permission = await notifications.requestPermission()
    const current = notificationPermission()
    const denied = permission === 'denied' || current === 'denied'
    alertSettings.permission = denied ? 'denied' : permission
    alertSettings.denied = denied
    alertSettings.available = !denied && (current !== 'unsupported' || permission === 'granted')
    alertEnabled.value = permission === 'granted' && !denied
    if (permission === 'granted') {
      notify('Alertas do navegador ativados para mudanças de risco.', 'success')
    } else if (denied) {
      notify('Notificações negadas pelo navegador. Ajuste a permissão para reativar os alertas.', 'error')
    } else {
      notify('Permissão de notificações não concedida neste navegador.', 'info')
    }
    return permission
  }

  async function searchCities() {
    const query = String(cityQuery.value || '').trim()
    searchError.value = ''
    if (query.length < 2) {
      searchError.value = 'Digite ao menos dois caracteres para buscar um município.'
      showCityResults.value = true
      return
    }
    searchLoading.value = true
    showCityResults.value = true
    try {
      const results = await fetchCities(query)
      cityResults.value = results.filter((item) => item.country_code === 'BR' || item.country === 'Brasil')
      if (!cityResults.value.length) {
        searchError.value = 'Nenhum município brasileiro encontrado para "' + query + '". Tente outro nome ou use coordenadas.'
      }
    } catch (error) {
      cityResults.value = []
      searchError.value = 'Busca geográfica indisponível: ' + (error && error.message ? error.message : 'erro de rede') + '. Use coordenadas manuais.'
    } finally {
      searchLoading.value = false
    }
  }

  function applyLocation(nextLocation) {
    const timezoneFallback = nextLocation.timezone || 'America/Sao_Paulo'
    location.value = Object.assign({}, nextLocation, { timezone: timezoneFallback })
    liveWeather.value = null
    liveHotspots.value = []
    air.value = null
    anomaly.value = null
    airState.value = 'loading'
    anomalyState.value = 'loading'
    contextSeq++
    weatherError.value = ''
    inpeError.value = ''
    lastSync.value = null
    lastInpeSync.value = null
    api.weather.state = 'loading'
    api.weather.detail = 'consultando modelo'
    api.inpe.state = 'loading'
    api.inpe.detail = 'consultando WFS'
    if (simulation.value) {
      scenario.value = buildScenario(location.value, now.value)
    }
    loadAll()
  }

  function selectCity(result) {
    const uf = stateToUF(result.admin1)
    cityQuery.value = result.name + (uf ? ' / ' + uf : '')
    showCityResults.value = false
    searchError.value = ''
    applyLocation({
      name: result.name,
      uf,
      state: result.admin1 || '',
      lat: result.latitude,
      lon: result.longitude,
      timezone: result.timezone || 'America/Sao_Paulo',
      population: result.population || null
    })
  }

  function toggleManual() {
    manual.open = !manual.open
    if (manual.open) {
      manual.lat = Number(location.value.lat).toFixed(5)
      manual.lon = Number(location.value.lon).toFixed(5)
      manual.label = location.value.name.indexOf('Coordenada') === 0 ? '' : location.value.name
      manual.error = ''
    }
  }

  function parseCoordinate(value) {
    const normalized = String(value || '').trim().replace(',', '.')
    if (!normalized) return NaN
    return Number(normalized)
  }

  function applyManualCoordinates() {
    const lat = parseCoordinate(manual.lat)
    const lon = parseCoordinate(manual.lon)
    manual.error = ''
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      manual.error = 'Informe latitude e longitude em graus decimais válidos.'
      return
    }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      manual.error = 'Latitude deve estar entre -90 e 90; longitude entre -180 e 180.'
      return
    }
    const label = String(manual.label || '').trim() || 'Coordenada operacional'
    manual.open = false
    applyLocation({
      name: label,
      uf: '',
      state: '',
      lat,
      lon,
      timezone: 'America/Sao_Paulo',
      population: null
    })
    notify('Área de vigilância reposicionada para ' + label + '.', 'info')
  }

  function toggleSimulation() {
    if (!simulation.value) {
      scenario.value = buildScenario(location.value, now.value)
      simulation.value = true
      activeTab.value = 'full'
      notify('Cenário crítico simulado ativado. Dados sintéticos para treinamento.', 'info')
    } else {
      simulation.value = false
      scenario.value = null
      notify('Cenário simulado encerrado. Retornando às fontes operacionais.', 'success')
    }
  }

  function setActiveRisk(id) {
    activeRiskId.value = id
  }

  function fallbackCopy(text) {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', 'readonly')
    area.style.position = 'fixed'
    area.style.left = '-9999px'
    area.style.top = '0'
    document.body.appendChild(area)
    area.focus()
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch (err) {
      ok = false
    }
    document.body.removeChild(area)
    if (!ok) throw new Error('cópia não autorizada pelo navegador')
  }

  async function copyText(text, label) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        fallbackCopy(text)
      }
      copyFeedback.value = 'Copiado'
      clearTimer(copyTimer)
      copyTimer = setTimer(() => { copyFeedback.value = '' }, 2300)
      notify((label || 'Texto') + ' copiado para a área de transferência.', 'success')
    } catch (error) {
      try {
        fallbackCopy(text)
        copyFeedback.value = 'Copiado'
        notify((label || 'Texto') + ' copiado para a área de transferência.', 'success')
      } catch (fallbackError) {
        notify('Não foi possível copiar automaticamente. Selecione o texto e use Ctrl+C.', 'error')
      }
    }
  }

  function copyActiveBulletin() {
    const isDispatch = activeTab.value === 'dispatch'
    return copyText(isDispatch ? bulletin.value.dispatch : bulletin.value.text, isDispatch ? 'Despacho' : 'Boletim')
  }

  function downloadBulletin() {
    try {
      const text = bulletin.value.text + '\n\n' + '--- DESPACHO SINTÉTICO ---' + '\n' + bulletin.value.dispatch
      const safeName = String(location.value.name).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
      const fileName = 'CLIMAXBR_' + bulletin.value.reference + '_' + safeName + '.txt'
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimer(() => { URL.revokeObjectURL(url) }, 1500)
      notify('Boletim exportado em formato .txt.', 'success')
    } catch (error) {
      notify('Falha ao exportar o boletim neste navegador.', 'error')
    }
  }

  const retryAttempts = { weather: 0, inpe: 0, context: 0 }

  async function retrySource(source) {
    if (!Object.prototype.hasOwnProperty.call(retryAttempts, source)) return
    const attempt = Math.min(retryAttempts[source], 3)
    retryAttempts[source] = attempt + 1
    const delayMs = Math.min(1000 * 2 ** attempt, 8000)
    notify('Tentando sincronizar ' + source + ' novamente...', 'info')
    if (deps.instantRetry) await Promise.resolve()
    else await new Promise((resolve) => setTimer(resolve, delayMs))
    if (source === 'weather') return loadWeather()
    if (source === 'inpe') return loadHotspots()
    return loadContextSources()
  }

  const actions = {
    loadWeather, loadHotspots, loadContextSources, loadAll, refreshAll, retrySource,
    requestAlerts, searchCities, selectCity, applyLocation, toggleManual,
    applyManualCoordinates, toggleSimulation, setActiveRisk, copyActiveBulletin,
    downloadBulletin, notify, tickClock: tick, startClock, stopClock
  }

  return { state, computed, actions }
}
