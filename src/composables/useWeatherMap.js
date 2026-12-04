import { unref } from 'vue'
import * as L from 'leaflet'
import { MONITOR_RADIUS_KM } from '../lib/constants.js'
import { formatDistance } from '../lib/format.js'
import { heatmapDataUrl } from '../lib/heatmap.js'
import { externalLayerAllowed } from '../lib/mapSimulation.js'
import { centerIconHtml, hotspotIconHtml, hotspotPopupHtml } from '../lib/mapIcons.js'
import { sampledWindPoints, windColor } from '../lib/weatherGrid.js'
import { rainViewerTileUrl } from '../services/rainViewer.js'

export function useWeatherMap({
  mapEl,
  location,
  activeLayer,
  source,
  grid,
  hotspots,
  showFire,
  rainHost,
  rainFrame,
  simulation,
  onError
} = {}) {
  let map = null
  let contextGroup = null
  let weatherGroup = null
  let fireGroup = null
  let weatherTileLayer = null
  let weatherImageLayer = null
  let resizeObserver = null
  let invalidateTimer = null
  let mapKey = ''

  function fail(message) {
    if (typeof onError === 'function') onError(message)
  }

  function clearWeather() {
    if (weatherTileLayer) {
      map.removeLayer(weatherTileLayer)
      weatherTileLayer = null
    }
    if (weatherImageLayer) {
      map.removeLayer(weatherImageLayer)
      weatherImageLayer = null
    }
    if (weatherGroup) weatherGroup.clearLayers()
  }

  function createPane(name, zIndex) {
    if (!map.getPane(name)) {
      map.createPane(name)
      map.getPane(name).style.zIndex = String(zIndex)
      map.getPane(name).style.pointerEvents = 'none'
    }
  }

  function initMap() {
    if (!mapEl || !mapEl.value) return
    try {
      map = L.map(mapEl.value, {
        zoomControl: false,
        attributionControl: true,
        preferCanvas: true,
        minZoom: 5,
        maxZoom: 15,
        worldCopyJump: true
      }).setView([unref(location).lat, unref(location).lon], 9)
      map.attributionControl.setPrefix(false)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap contributors'
      }).addTo(map)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19
      }).addTo(map)
      L.control.zoom({ position: 'topright' }).addTo(map)
      createPane('weatherPane', 360)
      contextGroup = L.layerGroup().addTo(map)
      weatherGroup = L.layerGroup().addTo(map)
      fireGroup = L.layerGroup().addTo(map)
      updateMap(true)
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => { if (map) map.invalidateSize() })
        resizeObserver.observe(mapEl.value)
      }
    } catch (error) {
      fail('Não foi possível inicializar o mapa meteorológico: ' +
        (error && error.message ? error.message : 'erro desconhecido') + '.')
    }
  }

  function updateContext() {
    if (!map || !contextGroup) return
    contextGroup.clearLayers()
    const center = unref(location) || {}
    const lat = Number(center.lat)
    const lon = Number(center.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    L.circle([lat, lon], {
      radius: MONITOR_RADIUS_KM * 1000,
      color: '#38bdf8', weight: 1, opacity: 0.48,
      fill: false, dashArray: '5 7', interactive: false
    }).addTo(contextGroup)
    L.marker([lat, lon], {
      icon: L.divIcon({
        className: '',
        html: centerIconHtml(center),
        iconSize: [170, 30],
        iconAnchor: [11, 15]
      }),
      zIndexOffset: 900,
      interactive: false
    }).addTo(contextGroup)
  }

  function updateRainLayer() {
    const host = unref(rainHost)
    const frame = unref(rainFrame)
    if (!host || !frame) return
    weatherTileLayer = L.tileLayer(rainViewerTileUrl(host, frame), {
      pane: 'weatherPane',
      opacity: 0.72,
      maxNativeZoom: 7,
      maxZoom: 15,
      attribution: 'RainViewer'
    })
    weatherTileLayer.addTo(map)
  }

  function updateHeatLayer() {
    const data = unref(grid)
    if (!data || !data.bounds) return
    const url = heatmapDataUrl(data, { key: 'temp' })
    if (!url) return
    weatherImageLayer = L.imageOverlay(url, data.bounds, {
      pane: 'weatherPane',
      opacity: 0.62,
      interactive: false,
      attribution: 'Open-Meteo'
    })
    weatherImageLayer.addTo(map)
  }

  function updateWindLayer() {
    const data = unref(grid)
    if (!data || !Array.isArray(data.points)) return
    sampledWindPoints(data).forEach((point) => {
      const speed = Number(point.wind)
      const direction = Number(point.windDir)
      if (!Number.isFinite(speed) || !Number.isFinite(direction)) return
      const color = windColor(speed)
      const html = '<div class="owm-wind-arrow" style="--arrow-color:' + color + ';transform:rotate(' + ((direction + 180) % 360) + 'deg)">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V4"/><path d="m6 10 6-6 6 6"/></svg>' +
        '<span>' + Math.round(speed) + '</span></div>'
      L.marker([point.lat, point.lon], {
        icon: L.divIcon({ className: '', html, iconSize: [36, 36], iconAnchor: [18, 18] }),
        interactive: false
      }).addTo(weatherGroup)
    })
  }

  function updateFireLayer() {
    if (!map || !fireGroup) return
    fireGroup.clearLayers()
    if (!unref(showFire)) return
    const list = unref(hotspots) || []
    list.forEach((hotspot, index) => {
      L.marker([hotspot.lat, hotspot.lon], {
        icon: L.divIcon({
          className: '',
          html: hotspotIconHtml(hotspot, index < 5),
          iconSize: [44, 44],
          iconAnchor: [22, 22],
          popupAnchor: [0, -18]
        }),
        title: formatDistance(hotspot.distanceKm) + ' — ' + hotspot.bearingLabel
      })
        .bindPopup(hotspotPopupHtml(hotspot), { maxWidth: 300, className: 'tactical-popup' })
        .addTo(fireGroup)
    })
  }

  function updateMap(forceRecenter) {
    if (!map || !contextGroup) return
    const center = unref(location) || {}
    const lat = Number(center.lat)
    const lon = Number(center.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    clearWeather()
    updateContext()
    const layer = unref(activeLayer)
    const from = unref(source)
    if (!externalLayerAllowed(unref(simulation), from)) {
      // simulação não consome fontes externas
    } else if (layer === 'rain' && from === 'rainviewer') updateRainLayer()
    else if (layer === 'heat' && from === 'open-meteo') updateHeatLayer()
    else if (layer === 'wind' && from === 'open-meteo') updateWindLayer()
    updateFireLayer()
    const currentKey = lat.toFixed(4) + ':' + lon.toFixed(4)
    if (forceRecenter || currentKey !== mapKey) {
      mapKey = currentKey
      map.flyTo([lat, lon], 9, { duration: 0.75 })
    }
    if (invalidateTimer) {
      clearTimeout(invalidateTimer)
      invalidateTimer = null
    }
    invalidateTimer = setTimeout(() => { if (map) map.invalidateSize() }, 120)
  }

  function dispose() {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
    if (invalidateTimer) {
      clearTimeout(invalidateTimer)
      invalidateTimer = null
    }
    if (map) {
      map.remove()
      map = null
    }
    contextGroup = null
    weatherGroup = null
    fireGroup = null
    weatherTileLayer = null
    weatherImageLayer = null
    mapKey = ''
  }

  return { initMap, updateMap, dispose }
}
