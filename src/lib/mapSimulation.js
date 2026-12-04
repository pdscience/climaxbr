const KEYED_OR_NETWORK_SOURCES = ['rainviewer', 'firms']

export function externalLayerAllowed(simulation, source) {
  if (!simulation) return true
  return !KEYED_OR_NETWORK_SOURCES.includes(source)
}
