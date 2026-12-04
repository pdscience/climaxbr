export const FIRMS_WMS_BASE = 'https://firms.modaps.eosdis.nasa.gov/mapserver/wms/fires/'

export const FIRMS_LAYERS = {
  viirs24: 'fires_viirs_24',
  viirs48: 'fires_viirs_48',
  viirs7: 'fires_viirs_7'
}

export function firmsWmsUrl(mapKey) {
  if (!mapKey) return ''
  return FIRMS_WMS_BASE + encodeURIComponent(mapKey) + '/'
}

export function firmsWmsOptions(layer) {
  return {
    layers: FIRMS_LAYERS[layer] || FIRMS_LAYERS.viirs24,
    format: 'image/png',
    transparent: true,
    version: '1.1.1',
    attribution: 'NASA FIRMS'
  }
}
