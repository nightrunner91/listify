/* Motion preference shared by the cabinet, public pages and the landing. The attribute
   `data-motion="off"` on <html> is the single switch CSS and every script read; localStorage
   mirrors it so the next page paints without animations, and the account setting syncs it between
   devices. */

export const MOTION_KEY = 'motion'
export const MOTION_OFF = 'off'
export const MOTION_ON = 'on'

export function readMotionSetting() {
  try {
    return localStorage.getItem(MOTION_KEY)
  } catch {
    return null
  }
}

export function readMotionPreference() {
  return readMotionSetting() === MOTION_OFF
}

export function writeMotionPreference(disabled) {
  try {
    localStorage.setItem(MOTION_KEY, disabled ? MOTION_OFF : MOTION_ON)
    return true
  } catch {
    return false
  }
}

export function isMotionOff() {
  if (typeof document === 'undefined') return false
  return document.documentElement?.dataset.motion === 'off'
}

export function applyMotionPreference(disabled) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const next = disabled ? 'off' : ''
  if (root.dataset.motion === next) return
  root.dataset.motion = next
  root.dispatchEvent(new CustomEvent('motionchange', {detail: { off: disabled }}))
}

export function prefersReducedMotion() {
  if (isMotionOff()) return true
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
