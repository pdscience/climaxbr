import * as L from 'leaflet'
import { MONITOR_RADIUS_KM } from '../lib/constants.js'
import { compass16, formatDistance } from '../lib/format.js'
import { buildCone, destinationPoint } from '../lib/geo.js'
import { centerIconHtml, hotspotIconHtml, hotspotPopupHtml } from '../lib/mapIcons.js'

export function useTacticalMap({ mapEl, location, weather, hotspots, downwindDirection, onError } = {}) {
  let map = null
  let overlays = null
  let resizeObserver = null
  let mapKey = ''
  let invalidateTimer = null

  function fail(message) {
    if (typeof onError === 'function') onError(message)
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
      }).setView([location.value.lat, location.value.lon], 9)
      map.attributionControl.setPrefix(false)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap contributors'
      }).addTo(map)
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19
      }).addTo(map)
      L.control.zoom({ position: 'bottomright' }).addTo(map)
      L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map)
      overlays = L.layerGroup().addTo(map)
      updateMap(true)
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(function () {
          if (map) map.invalidateSize()
        })
        resizeObserver.observe(mapEl.value)
      }
    } catch (error) {
      fail('Não foi possível inicializar o mapa tático: ' + (error && error.message ? error.message : 'erro desconhecido') + '.')
    }
  }

  function updateMap(forceRecenter) {
    if (!map || !overlays) return
    const center = location.value
    const lat = Number(center.lat)
    const lon = Number(center.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    overlays.clearLayers()
    const wind = weather.value
    const direction = downwindDirection.value

    if (wind) {
      const outerCone = buildCone(lat, lon, direction, 55, 26, 20)
      const innerCone = buildCone(lat, lon, direction, 24, 14, 16)
      L.polygon(outerCone, {
        color: '#f59e0b', weight: 1, opacity: .26, fillColor: '#f59e0b', fillOpacity: .055,
        dashArray: '4 8', interactive: false
      }).addTo(overlays)
      L.polygon(innerCone, {
        color: '#fb923c', weight: 1, opacity: .38, fillColor: '#f97316', fillOpacity: .105,
        interactive: false
      }).addTo(overlays)
    }

    L.circle([lat, lon], {
      radius: MONITOR_RADIUS_KM * 1000, color: '#38bdf8', weight: 1, opacity: .48,
      fill: false, dashArray: '5 7', interactive: false
    }).addTo(overlays)
    L.circle([lat, lon], {
      radius: 30000, color: '#38bdf8', weight: 1, opacity: .25,
      fill: false, dashArray: '3 8', interactive: false
    }).addTo(overlays)
    L.circle([lat, lon], {
      radius: 10000, color: '#38bdf8', weight: 1, opacity: .16,
      fill: false, dashArray: '2 7', interactive: false
    }).addTo(overlays)

    ;[10, 30, 60].forEach(function (km) {
      const point = destinationPoint(lat, lon, 92, km)
      L.marker([point.lat, point.lon], {
        icon: L.divIcon({ className: '', html: '<div class="ring-label">' + km + ' km</div>', iconSize: [42, 16], iconAnchor: [21, 8] }),
        interactive: false
      }).addTo(overlays)
    })

    if (wind) {
      const windEnd = destinationPoint(lat, lon, direction, 19)
      L.polyline([[lat, lon], [windEnd.lat, windEnd.lon]], {
        color: '#fbbf24', weight: 1.5, opacity: .6, dashArray: '3 6', interactive: false
      }).addTo(overlays)
      L.marker([windEnd.lat, windEnd.lon], {
        icon: L.divIcon({
          className: '',
          html: '<div class="wind-vector" style="transform:rotate(' + direction + 'deg)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5"></path><path d="m6 11 6-6 6 6"></path></svg></div>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        }),
        interactive: false
      }).addTo(overlays)
      const plumePoint = destinationPoint(lat, lon, direction, 44)
      L.marker([plumePoint.lat, plumePoint.lon], {
        icon: L.divIcon({
          className: '',
          html: '<div class="plume-label">PLUMA ' + compass16(direction) + ' (EST.)</div>',
          iconSize: [110, 18],
          iconAnchor: [55, 9]
        }),
        interactive: false
      }).addTo(overlays)
    }

    const list = hotspots.value || []
    list.forEach(function (hotspot, index) {
      const marker = L.marker([hotspot.lat, hotspot.lon], {
        icon: L.divIcon({
          className: '',
          html: hotspotIconHtml(hotspot, index < 5),
          iconSize: [44, 44],
          iconAnchor: [22, 22],
          popupAnchor: [0, -18]
        }),
        title: (hotspot.simulated ? 'Foco simulado' : 'Foco de calor') + ' a ' + formatDistance(hotspot.distanceKm) + ' — setor ' + hotspot.bearingLabel
      })
      marker.bindTooltip((hotspot.simulated ? 'SIM · ' : '') + formatDistance(hotspot.distanceKm) + ' · ' + hotspot.bearingLabel, {
        direction: 'top', offset: [0, -15], className: 'tactical-tooltip hotspot-tip'
      })
      marker.bindPopup(hotspotPopupHtml(hotspot), { maxWidth: 300, className: 'tactical-popup', closeButton: true })
      marker.addTo(overlays)
    })

    L.marker([lat, lon], {
      icon: L.divIcon({
        className: '',
        html: centerIconHtml(center),
        iconSize: [170, 30],
        iconAnchor: [11, 15]
      }),
      zIndexOffset: 900,
      interactive: false
    }).addTo(overlays)

    const key = lat.toFixed(4) + ':' + lon.toFixed(4)
    if (forceRecenter || key !== mapKey) {
      mapKey = key
      map.flyTo([lat, lon], 9, { duration: 0.75 })
    }
    invalidateTimer = setTimeout(function () { if (map) map.invalidateSize() }, 120)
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
    overlays = null
    mapKey = ''
  }

  return { initMap, updateMap, dispose }
}
