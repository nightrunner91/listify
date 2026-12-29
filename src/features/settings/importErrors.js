import { errorMessage } from '@/utils/error-message'

export function importErrorMessage(t, error) {
  return errorMessage(error, t, 'errors.UNKNOWN')
}

export function importWarningMessage(t, te, warning) {
  const key = `settings.external.warnings.${warning}`
  return te(key) ? t(key) : null
}
