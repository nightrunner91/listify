/* The landing's locales, in the order the switcher shows them.

   `code` must exist in src/i18n/locales/<code>.json with a `landing` namespace, and the build
   prerenders a page for every entry here. Adding a language is one object plus the catalog:
   scripts/check-locales.mjs fails until the catalog matches en key for key. */

export const LANDING_LOCALES = [
  {
    code: 'en',
    label: 'English',
    flag: 'gb',
    path: '/'
  },
  {
    code: 'ru',
    label: 'Русский',
    flag: 'ru',
    path: '/ru/'
  },
]

export const landingLocaleCodes = LANDING_LOCALES.map(locale => locale.code)
