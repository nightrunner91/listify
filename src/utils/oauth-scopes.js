const WRITE_SCOPE_KEYS = [
  'writeCreate',
  'writeEdit',
  'writeDelete',
]

function scopesToArray(scopes) {
  if (Array.isArray(scopes)) return scopes
  return String(scopes || '').split(/\s+/).filter(Boolean)
}

export function scopeItems(scopes, t, namespace) {
  return scopesToArray(scopes).flatMap((scope) => {
    const keys = scope === 'write' ? WRITE_SCOPE_KEYS : [scope]
    return keys.map((key) => {
      const path = `${namespace}.${key}`
      const label = t(path)
      return {
        key: `${scope}:${key}`,
        label: label === path ? scope : label,
      }
    })
  })
}
