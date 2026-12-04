export const LAYER_TO_QUERY = {
  rain: 'chuva',
  heat: 'calor',
  wind: 'vento'
}

export const SOURCE_OPTIONS = {
  rain: ['rainviewer'],
  heat: ['open-meteo'],
  wind: ['open-meteo']
}

export function sourceOptions(layer) {
  return SOURCE_OPTIONS[layer] || []
}

export function defaultSource(layer) {
  return sourceOptions(layer)[0] || ''
}

export function resolveSource(layer, source) {
  const options = sourceOptions(layer)
  if (options.includes(source)) return source
  return defaultSource(layer)
}
