const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MONTH = 30 * DAY
const YEAR = 365 * DAY

/**
 * Formats a date relative to now in the active interface language, approximating moment's
 * `fromNow()` thresholds without bundling the library and its locales.
 * @param {string|number|Date} value
 * @param {string} locale
 * @returns {string}
 */
export function formatRelativeTime(value, locale = 'en') {
  if (!value) return ''

  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return ''

  const seconds = Math.round((timestamp - Date.now()) / 1000)
  const abs = Math.abs(seconds)
  const sign = Math.sign(seconds)
  const formatter = new Intl.RelativeTimeFormat(locale || 'en', { numeric: 'auto' })

  if (abs < 45) return formatter.format(0, 'second')
  if (abs < 90) return formatter.format(sign, 'minute')
  if (abs < 45 * MINUTE) return formatter.format(Math.round(seconds / MINUTE), 'minute')
  if (abs < 90 * MINUTE) return formatter.format(sign, 'hour')
  if (abs < 22 * HOUR) return formatter.format(Math.round(seconds / HOUR), 'hour')
  if (abs < 36 * HOUR) return formatter.format(sign, 'day')
  if (abs < 26 * DAY) return formatter.format(Math.round(seconds / DAY), 'day')
  if (abs < 45 * DAY) return formatter.format(sign, 'month')
  if (abs < 320 * DAY) return formatter.format(Math.round(seconds / MONTH), 'month')
  if (abs < 548 * DAY) return formatter.format(sign, 'year')
  return formatter.format(Math.round(seconds / YEAR), 'year')
}

/**
 * Builds the `DD-MM-YYYY-HH-mm` timestamp used in exported collection file names.
 * @param {Date} date
 * @returns {string}
 */
export function formatFileTimestamp(date = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  return [
    pad(date.getDate()),
    pad(date.getMonth() + 1),
    date.getFullYear(),
    pad(date.getHours()),
    pad(date.getMinutes()),
  ].join('-')
}
