export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

export function isPasswordTooLong(value) {
  return Array.from(String(value ?? '')).length > PASSWORD_MAX_LENGTH
}
