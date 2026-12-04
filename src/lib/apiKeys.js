export const FIRMS_KEY_STORAGE = 'climaxbr:firms:mapKey'

export function readApiKey(storage, key) {
  try {
    if (!storage || typeof storage.getItem !== 'function') return ''
    const value = storage.getItem(key)
    if (typeof value !== 'string') return ''
    return value.trim()
  } catch (err) {
    return ''
  }
}

export function writeApiKey(storage, key, value) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return
    const text = String(value == null ? '' : value).trim()
    if (text) storage.setItem(key, text)
    else if (typeof storage.removeItem === 'function') storage.removeItem(key)
  } catch (err) {}
}

export function clearApiKey(storage, key) {
  try {
    if (!storage || typeof storage.removeItem !== 'function') return
    storage.removeItem(key)
  } catch (err) {}
}
