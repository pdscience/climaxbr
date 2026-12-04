import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import MapLegend from '../../src/components/MapLegend.vue'
import WeatherInfoCards from '../../src/components/WeatherInfoCards.vue'
import WeatherLayerControls from '../../src/components/WeatherLayerControls.vue'

const current = {
  time: '2026-12-02T12:00',
  temp: 41, apparent: 46, humidity: 12, precip: 2.4,
  wind: 43, windDir: 64, gust: 67, code: 61, description: 'Chuva'
}

const hours = [
  { time: '2026-12-02T12:00', temp: 41, humidity: 12, precip: 2.4, probability: 80, wind: 43, gust: 67, windDir: 64 },
  { time: '2026-12-02T13:00', temp: 38, humidity: 18, precip: 0.8, probability: 40, wind: 40, gust: 60, windDir: 70 }
]

const daily = [{ uvMax: 10.5, tempMax: 42 }]

function render(component, props) {
  return renderToString(createSSRApp(component, props))
}

describe('interface dos mapas meteorológicos', () => {
  it('mostra métricas de chuva, calor e vento', async () => {
    const rain = await render(WeatherInfoCards, { layer: 'rain', current, hours, daily, hotspots: [] })
    expect(rain).toContain('Chuva agora')
    expect(rain).toContain('2,4 mm')

    const heat = await render(WeatherInfoCards, { layer: 'heat', current, hours, daily, hotspots: [] })
    expect(heat).toContain('Temperatura')
    expect(heat).toContain('41,0 °C')
    expect(heat).toContain('Sensação térmica')

    const wind = await render(WeatherInfoCards, { layer: 'wind', current, hours, daily, hotspots: [] })
    expect(wind).toContain('Vento')
    expect(wind).toContain('43 km/h')
    expect(wind).toContain('NE')
  })

  it('renderiza placeholders quando current é null (dados carregando)', async () => {
    const rain = await render(WeatherInfoCards, { layer: 'rain', current: null, hours: [], daily: [] })
    expect(rain).toContain('Chuva agora')
    expect(rain).toContain('--')

    const heat = await render(WeatherInfoCards, { layer: 'heat', current: null, hours: [], daily: [] })
    expect(heat).toContain('Temperatura')

    const wind = await render(WeatherInfoCards, { layer: 'wind', current: null, hours: [], daily: [] })
    expect(wind).toContain('Vento')
  })

  it('mostra a legenda do radar RainViewer com previsão quando disponível', async () => {
    const html = await render(MapLegend, { layer: 'rain', source: 'rainviewer' })
    expect(html).toContain('RainViewer')
    expect(html).toContain('previsão')
  })

  it('mostra a legenda de vento do Open-Meteo em km/h', async () => {
    const html = await render(MapLegend, { layer: 'wind', source: 'open-meteo' })
    expect(html).toContain('km/h')
    expect(html).toContain('Open-Meteo')
  })

  it('mostra a legenda de calor do Open-Meteo em °C', async () => {
    const html = await render(MapLegend, { layer: 'heat', source: 'open-meteo' })
    expect(html).toContain('°C')
    expect(html).toContain('Open-Meteo')
  })

  it('marca o limite do radar observado quando há previsão', async () => {
    const comPrevisao = await render(WeatherLayerControls, { layer: 'rain', pastCount: 13, frameCount: 14 })
    expect(comPrevisao).toContain('agora')
    expect(comPrevisao).toContain('inclui previsão +30 min')

    const semPrevisao = await render(WeatherLayerControls, { layer: 'rain', pastCount: 13, frameCount: 13 })
    expect(semPrevisao).not.toContain('agora')
    expect(semPrevisao).not.toContain('inclui previsão')

    const calor = await render(WeatherLayerControls, { layer: 'heat', pastCount: 13, frameCount: 14 })
    expect(calor).not.toContain('radar-slider')
  })
})
