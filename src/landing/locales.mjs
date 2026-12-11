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
    code: 'de',
    label: 'Deutsch',
    flag: 'de',
    path: '/de/'
  },
  {
    code: 'es',
    label: 'Español',
    flag: 'es',
    path: '/es/'
  },
  {
    code: 'fr',
    label: 'Français',
    flag: 'fr',
    path: '/fr/'
  },
  {
    code: 'pl',
    label: 'Polski',
    flag: 'pl',
    path: '/pl/'
  },
  {
    code: 'ro',
    label: 'Română',
    flag: 'ro',
    path: '/ro/'
  },
  {
    code: 'ru',
    label: 'Русский',
    flag: 'ru',
    path: '/ru/'
  },
  {
    code: 'uk',
    label: 'Українська',
    flag: 'ua',
    path: '/uk/'
  },
]

export const landingLocaleCodes = LANDING_LOCALES.map(locale => locale.code)
