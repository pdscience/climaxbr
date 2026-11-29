import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchJSON } from '../../src/services/http.js'
import { fetchGeocoding } from '../../src/services/geocoding.js'
import { fetchOpenMeteo, normalizeWeather, weatherDescription, WEATHER_CODES } from '../../src/services/openMeteo.js'

const weatherPayload = {
  timezone: 'America/Campo_Grande',
  utc_offset_seconds: -14400,
  elevation: 450,
  current: {
    time: '2026-11-28T12:00',
    temperature_2m: 31.2,
    apparent_temperature: 34.5,
    relative_humidity_2m: 18,
    precipitation: 0,
    weather_code: 0,
    cloud_cover: 5,
    wind_speed_10m: 12,
    wind_direction_10m: 270,
    wind_gusts_10m: 25,
    cape: 1800
  },
  hourly: {
    time: ['2026-11-28T12:00', '2026-11-28T13:00', '2026-11-28T14:00'],
    temperature_2m: [31.2, 33, 34],
    relative_humidity_2m: [18, 16, 14],
    precipitation: [0, 0, 0.2],
    precipitation_probability: [0, 10, 30],
    weather_code: [0, 1, 95],
    wind_speed_10m: [12, 14, 16],
    wind_direction_10m: [270, 280, 290],
    wind_gusts_10m: [25, 30, 40],
    apparent_temperature: [34.1, 36, 37],
    cape: [1800, 2100, 2400]
  },
  daily: {
    time: ['2026-11-28'],
    temperature_2m_max: [36],
    temperature_2m_min: [21],
    relative_humidity_2m_min: [14],
    wind_speed_10m_max: [31],
    wind_gusts_10m_max: [48],
    precipitation_sum: [2.4],
    wind_direction_10m_dominant: [280],
    uv_index_max: [10.5]
  }
}

function jsonResponse(data, ok = true, status = 200) {
  return { ok, status, json: async () => data }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fetchJSON', () => {
  it('faz GET CORS sem cache com cabeçalho Accept JSON', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ value: 7 }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await fetchJSON('https://example.test/data')).toEqual({ value: 7 })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://example.test/data')
    expect(init.method).toBe('GET')
    expect(init.mode).toBe('cors')
    expect(init.cache).toBe('no-store')
    expect(init.headers).toEqual({ Accept: 'application/json' })
    expect(init.signal.aborted).toBe(false)
  })

  it('rejeita resposta HTTP não-ok com o status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, false, 503)))

    await expect(fetchJSON('https://example.test/data')).rejects.toThrow('HTTP 503')
  })

  it('rejeita com mensagem de tempo limite quando o controller aborta', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn((url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      })
    })))

    const promise = fetchJSON('https://example.test/slow')
    const assertion = expect(promise).rejects.toThrow(/tempo limite/)
    await vi.advanceTimersByTimeAsync(12000)
    await assertion
  })
})

describe('WEATHER_CODES', () => {
  it('descreve os códigos conhecidos e fallbacks em pt-BR', () => {
    expect(WEATHER_CODES[95]).toBe('Trovoada')
    expect(weatherDescription(95)).toBe('Trovoada')
    expect(weatherDescription(999)).toBe('Condição não informada')
  })
})

describe('normalizeWeather', () => {
  it('normaliza current com cape e descrição do código', () => {
    const weather = normalizeWeather(weatherPayload)

    expect(weather.current.temp).toBe(31.2)
    expect(weather.current.cape).toBe(1800)
    expect(weather.current.apparent).toBe(34.5)
    expect(weather.current.description).toBe('Céu limpo')
    expect(weather.current.humidity).toBe(18)
    expect(weather.current.gust).toBe(25)
  })

  it('normaliza os três horários com apparent e cape', () => {
    const weather = normalizeWeather(weatherPayload)

    expect(weather.hourly).toHaveLength(3)
    expect(weather.hourly[0].apparent).toBe(34.1)
    expect(weather.hourly[0].cape).toBe(1800)
    expect(weather.hourly[2].code).toBe(95)
    expect(weather.hourly[2].windDir).toBe(290)
  })

  it('preserva metadados e resumo diário', () => {
    const weather = normalizeWeather(weatherPayload)

    expect(weather).toMatchObject({
      source: 'Open-Meteo',
      simulated: false,
      timezone: 'America/Campo_Grande',
      utcOffsetSeconds: -14400,
      elevation: 450
    })
    expect(typeof weather.fetchedAt).toBe('number')
    expect(weather.daily[0]).toEqual({
      date: '2026-11-28',
      tempMax: 36,
      tempMin: 21,
      humidityMin: 14,
      windMax: 31,
      gustMax: 48,
      precipSum: 2.4,
      windDir: 280,
      uvMax: 10.5
    })
  })

  it('devolve cape e apparent nulos quando a API omite os campos', () => {
    const payload = structuredClone(weatherPayload)
    delete payload.current.cape
    delete payload.current.apparent_temperature
    delete payload.hourly.cape
    delete payload.hourly.apparent_temperature

    const weather = normalizeWeather(payload)

    expect(weather.current.cape).toBeNull()
    expect(weather.current.apparent).toBe(31.2)
    weather.hourly.forEach((hour) => {
      expect(hour.cape).toBeNull()
      expect(hour.apparent).toBeNull()
    })
  })

  it('trata cape e apparent explicitamente nulos como ausentes', () => {
    const payload = structuredClone(weatherPayload)
    payload.current.cape = null
    payload.hourly.cape = [null, null, null]
    payload.hourly.apparent_temperature = [null, null, null]

    const weather = normalizeWeather(payload)

    expect(weather.current.cape).toBeNull()
    weather.hourly.forEach((hour) => {
      expect(hour.cape).toBeNull()
      expect(hour.apparent).toBeNull()
    })
  })

  it('devolve nulos nos campos diários ausentes em vez de zeros fabricados', () => {
    const payload = structuredClone(weatherPayload)
    payload.daily = {
      time: ['2026-11-28', '2026-11-29'],
      temperature_2m_max: [36, null],
      relative_humidity_2m_min: [null, 20]
    }

    const weather = normalizeWeather(payload)

    expect(weather.daily).toEqual([
      {
        date: '2026-11-28', tempMax: 36, tempMin: null, humidityMin: null,
        windMax: null, gustMax: null, precipSum: null, windDir: null, uvMax: null
      },
      {
        date: '2026-11-29', tempMax: null, tempMin: null, humidityMin: 20,
        windMax: null, gustMax: null, precipSum: null, windDir: null, uvMax: null
      }
    ])
  })

  it('rejeita payload sem current ou hourly', () => {
    expect(() => normalizeWeather({ current: {} })).toThrow('resposta meteorológica incompleta')
  })
})

describe('fetchOpenMeteo', () => {
  it('monta URL com cape em current e cape,apparent_temperature em hourly', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(weatherPayload))
    vi.stubGlobal('fetch', fetchMock)

    const weather = await fetchOpenMeteo(-22.22, -54.8)

    expect(weather.current.cape).toBe(1800)
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast')
    expect(url.searchParams.get('latitude')).toBe('-22.22')
    expect(url.searchParams.get('longitude')).toBe('-54.8')
    expect(url.searchParams.get('current')).toContain('cape')
    expect(url.searchParams.get('hourly')).toContain('cape,apparent_temperature')
    expect(url.searchParams.get('daily')).toBe('temperature_2m_max,temperature_2m_min,relative_humidity_2m_min,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum,wind_direction_10m_dominant,uv_index_max')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      timezone: 'auto',
      forecast_days: '4',
      temperature_unit: 'celsius',
      wind_speed_unit: 'kmh',
      precipitation_unit: 'mm'
    })
  })
})

describe('fetchGeocoding', () => {
  it('monta URL de busca em pt-BR e devolve os resultados', async () => {
    const results = [{ id: 1, name: 'Dourados', country_code: 'BR', admin1: 'Mato Grosso do Sul' }]
    const fetchMock = vi.fn(async () => jsonResponse({ results }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await fetchGeocoding('Dourados')).toEqual(results)

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://geocoding-api.open-meteo.com/v1/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      name: 'Dourados',
      count: '6',
      language: 'pt',
      format: 'json',
      countryCode: 'BR'
    })
  })

  it('devolve lista vazia quando a resposta não traz results', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({})))

    expect(await fetchGeocoding('inexistente')).toEqual([])
  })
})
