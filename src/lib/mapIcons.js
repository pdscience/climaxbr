import { formatEmission } from './datetime.js'
import { escapeHtml, formatCoordinate, formatDistance, formatNumber } from './format.js'

export function hotspotIconHtml(hotspot, showLabel) {
  const label = showLabel ? '<span class="hotspot-label">' + formatDistance(hotspot.distanceKm) + ' ' + hotspot.bearingLabel + '</span>' : ''
  return '<div class="hotspot-wrap">' +
    '<span class="hotspot-pulse"></span>' +
    '<span class="hotspot-pulse delay"></span>' +
    '<div class="hotspot-core"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22c4.5 0 7.2-2.7 7.2-6.3 0-2.6-1.4-5-4-7.8-.3 2.4-1.2 4.2-2.7 5.5.2-3.4-.8-6.2-3.1-8.5.2 4.3-4.6 6.4-4.6 10.9 0 3.6 2.7 6.2 7.2 6.2Z"/></svg></div>' +
    label +
    '</div>'
}

export function centerIconHtml(location = {}) {
  const tag = escapeHtml(location.name) + (location.uf ? ' / ' + escapeHtml(location.uf) : '')
  return '<div class="center-marker">' +
    '<div class="center-core"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.2"/></svg></div>' +
    '<span class="center-tag">' + tag + '</span>' +
    '</div>'
}

export function hotspotPopupHtml(hotspot) {
  const simulatedTag = hotspot.simulated ? '<div style="margin-top:8px;padding:5px 7px;border:1px solid rgba(251,113,133,.35);border-radius:4px;color:#fecdd3;font-family:monospace;font-size:8px;letter-spacing:.06em">FOCO SIMULADO — TREINAMENTO</div>' : ''
  const frp = hotspot.frp === null || hotspot.frp === undefined ? 'não informado' : formatNumber(hotspot.frp, 1) + ' MW'
  const detected = hotspot.detectedAt ? formatEmission(hotspot.detectedAt) : 'não informado'
  return '<div style="min-width:230px">' +
    '<div style="display:flex;align-items:center;gap:6px;color:#fdba74;font-family:monospace;font-size:8px;font-weight:700;letter-spacing:.1em;text-transform:uppercase"><span style="width:6px;height:6px;border-radius:99px;background:#f97316;box-shadow:0 0 8px #f97316"></span>Foco de calor</div>' +
    '<div style="margin-top:5px;color:#f8fafc;font-family:Bahnschrift,Arial Narrow,sans-serif;font-size:16px;font-weight:700;line-height:1.1">' + formatDistance(hotspot.distanceKm) + ' &bull; setor ' + hotspot.bearingLabel + '</div>' +
    '<div style="margin-top:2px;color:#64748b;font-family:monospace;font-size:8px;letter-spacing:.04em">' + formatCoordinate(hotspot.lat) + ', ' + formatCoordinate(hotspot.lon) + '</div>' +
    '<div style="margin-top:9px;display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;font-size:9px;color:#94a3b8">' +
    '<span>Satélite</span><b style="color:#cbd5e1;text-align:right">' + escapeHtml(hotspot.satellite) + '</b>' +
    '<span>FRP</span><b style="color:#fbbf24;text-align:right">' + frp + '</b>' +
    '<span>Detecção</span><b style="color:#cbd5e1;text-align:right">' + detected + '</b>' +
    '<span>Município</span><b style="color:#cbd5e1;text-align:right">' + escapeHtml(hotspot.municipality || '--') + '</b>' +
    '</div>' + simulatedTag +
    '</div>'
}
