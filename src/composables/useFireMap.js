import { unref } from 'vue'
import * as L from 'leaflet'
import { buildCone, destinationPoint } from '../lib/geo.js'
import { compass16, formatDistance } from '../lib/format.js'
import { externalLayerAllowed } from '../lib/mapSimulation.js'
import { centerIconHtml, hotspotIconHtml, hotspotPopupHtml } from '../lib/mapIcons.js'
import { firmsWmsOptions, firmsWmsUrl } from '../services/firms.js'

export function useFireMap({
  mapEl,
  location,
  hotspots,
  downwindDirection,
  radiusKm,
  firmsMapKey,
  firmsLayer,
  showPlume,
  simulation,
  onError
} = {}) {
  let map = null
  let contextGroup = null
  let hotspotGroup = null
  let firmsTileLayer = null
  let resizeObserver = null
  let invalidateTimer = null
  let mapKey = ''

  function fail(message) {
    if (typeof onError === 'function') onError(message)
  }

  function createPane() {
    if (!map.getPane('firmsPane')) {
      map.createPane('firmsPane')
      map.getPane('firmsPane').style.zIndex = '355'
      map.getPane('firmsPane').style.pointerEvents = 'none'
    }
  }

  function initMap() {
    if (!mapEl || !mapEl.value) return
    try {
      const center = unref(location) || {}
      map = L.map(mapEl.value, {
        zoomControl: false,
        attributionControl: true,
        preferCanvas: true,
        minZoom: 5,
        maxZoom: 15,
        worldCopyJump: true
      }).setView([center.lat, center.lon], 8)
      map.attributionControl.setPrefix(false)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap contributors'
      }).addTo(map)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19
      }).addTo(map)
      L.control.zoom({ position: 'topright' }).addTo(map)
      createPane()
      contextGroup = L.layerGroup().addTo(map)
      hotspotGroup = L.layerGroup().addTo(map)
      updateMap(true)
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => { if (map) map.invalidateSize() })
        resizeObserver.observe(mapEl.value)
      }
    } catch (error) {
      fail('Não foi possível inicializar o mapa de focos: ' +
        (error && error.message ? error.message : 'erro desconhecido') + '.')
    }
  }

  function clearFirms() {
    if (firmsTileLayer && map) {
      map.removeLayer(firmsTileLayer)
      firmsTileLayer = null
    }
  }

  function updateContext() {
    if (!map || !contextGroup) return
    contextGroup.clearLayers()
    const center = unref(location) || {}
    const lat = Number(center.lat)
    const lon = Number(center.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    const radius = Number(unref(radiusKm)) || 60
    L.circle([lat, lon], {
      radius: radius * 1000,
      color: '#38bdf8', weight: 1, opacity: 0.48,
      fill: false, dashArray: '5 7', interactive: false
    }).addTo(contextGroup)
    const direction = Number(unref(downwindDirection)) || 0
    if (unref(showPlume)) {
      L.polygon(buildCone(lat, lon, direction, 55, 26, 20), {
        color: '#f59e0b', weight: 1, opacity: 0.26,
        fillColor: '#f59e0b', fillOpacity: 0.055,
        dashArray: '4 8', interactive: false
      }).addTo(contextGroup)
      const end = destinationPoint(lat, lon, direction, 30)
      L.polyline([[lat, lon], [end.lat, end.lon]], {
        color: '#fbbf24', weight: 1.5, opacity: 0.6,
        dashArray: '3 6', interactive: false
      }).addTo(contextGroup)
      L.marker([end.lat, end.lon], {
        icon: L.divIcon({
          className: '',
          html: '<div class="plume-label">PLUMA ' + compass16(direction) + ' (EST.)</div>',
          iconSize: [110, 18], iconAnchor: [55, 9]
        }),
        interactive: false
      }).addTo(contextGroup)
    }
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

  function updateHotspots() {
    if (!map || !hotspotGroup) return
    hotspotGroup.clearLayers()
    const list = unref(hotspots) || []
    list.forEach((hotspot, index) => {
      L.marker([hotspot.lat, hotspot.lon], {
        icon: L.divIcon({
          className: '',
          html: hotspotIconHtml(hotspot, index < 8),
          iconSize: [44, 44],
          iconAnchor: [22, 22],
          popupAnchor: [0, -18]
        }),
        title: (hotspot.simulated ? 'Foco simulado' : 'Foco de calor') + ' a ' +
          formatDistance(hotspot.distanceKm) + ' — setor ' + hotspot.bearingLabel
      })
        .bindTooltip(formatDistance(hotspot.distanceKm) + ' · ' + hotspot.bearingLabel, {
          direction: 'top', offset: [0, -15], className: 'tactical-tooltip hotspot-tip'
        })
        .bindPopup(hotspotPopupHtml(hotspot), { maxWidth: 300, className: 'tactical-popup' })
        .addTo(hotspotGroup)
    })
  }

  function updateFirms() {
    clearFirms()
    const key = unref(firmsMapKey)
    if (!externalLayerAllowed(unref(simulation), 'firms') || !key || !firmsWmsUrl(key)) return
    firmsTileLayer = L.tileLayer.wms(firmsWmsUrl(key), {
      ...firmsWmsOptions(unref(firmsLayer)),
      pane: 'firmsPane',
      opacity: 0.85,
      maxZoom: 15,
      tileSize: 256
    })
    firmsTileLayer.on('tileerror', () => {
      fail('Camada NASA FIRMS indisponível. Verifique a MAP_KEY ou o limite de transações.')
    })
    firmsTileLayer.addTo(map)
  }

  function updateMap(forceRecenter) {
    if (!map || !contextGroup) return
    updateContext()
    updateHotspots()
    updateFirms()
    const center = unref(location) || {}
    const lat = Number(center.lat)
    const lon = Number(center.lon)
    const currentKey = lat.toFixed(4) + ':' + lon.toFixed(4) + ':' + unref(radiusKm)
    if (forceRecenter || currentKey !== mapKey) {
      mapKey = currentKey
      focus()
    }
    if (invalidateTimer) {
      clearTimeout(invalidateTimer)
      invalidateTimer = null
    }
    invalidateTimer = setTimeout(() => { if (map) map.invalidateSize() }, 120)
  }

  function focus() {
    if (!map) return
    const center = unref(location) || {}
    const radius = Number(unref(radiusKm)) || 60
    const zoom = radius <= 60 ? 9 : radius <= 120 ? 8 : 7
    map.flyTo([Number(center.lat), Number(center.lon)], zoom, { duration: 0.75 })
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
    clearFirms()
    if (map) {
      map.remove()
      map = null
    }
    contextGroup = null
    hotspotGroup = null
    mapKey = ''
  }

  return { initMap, updateMap, focus, dispose }
}
