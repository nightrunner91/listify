/* One shared import for the cabinet frame. App renders it as an async component, while main.js and
   the router await the same module before a protected page replaces the preloader, so the frame and
   the page paint together instead of appearing one chunk later. */
let layoutPromise = null

export function loadCabinetLayout() {
  if (!layoutPromise) {
    layoutPromise = import('./LyCabinetLayout.vue').catch(error => {
      layoutPromise = null
      throw error
    })
  }
  return layoutPromise
}
