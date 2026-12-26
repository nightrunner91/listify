/**
 * @module useGridStore
 * @description This store is used to save, update and get grid parameters
 */

import { prefersReducedMotion } from '@/utils/motion'
import {
  ref,
  computed,
  nextTick
} from 'vue'
import { defineStore } from 'pinia'
import { breakpoints } from '@/theme.config'

export const useGridStore = defineStore('grid', () => {

  /**
   * @constant windowSizes [mutable]
   * @type {Object}
   * @description Variable containing realtime window width and height
   * @param {Number} width - window width in px
   * @param {Number} height - window width in px
   */
  const windowSizes = ref({
    width: 0,
    height: 0
  })


  /**
   * @constant gridBreakpoints [declarable]
   * @type {Object}
   * @description
   * Variable with breakpoints used in project.
   * @see {@link https://www.naiveui.com/en-US/dark/docs/customize-theme}
   * @see {@link https://www.naiveui.com/en-US/dark/components/config-provider}
   */
  const gridBreakpoints = breakpoints


  /**
   * @constant currentBreakpoint [computable]
   * @type {String}
   * @description Reactively updates with window resize event
   * @returns
   * String corresponding to the current window width.
   * 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl'
   * @default 'xs'
   * @example
   * <div v-if="configState.currentBreakpoint == 'md'">Visible on MD</div>
   */
  const currentBreakpoint = computed(() => {
    let result = 'xs'
    Object.entries(gridBreakpoints).forEach(entry => {
      if (windowSizes.value.width >= entry[1]) {
        result = entry[0]
      }
    })
    return result
  })


  /**
   * @constant scrollPosition [mutable]
   * @type {Number}
   * @description Current window scroll position in px
   */
  const scrollPosition = ref(0)


  /**
   * @constant showScroller [computable]
   * @type {Boolean}
   * @description Controls visibility of the scroll-to-top button
   */
  const showScroller = computed(() => {
    return scrollPosition.value >= windowSizes.value.height / 2 && screenLargerThen('l')
  })


  /**
   * @function screenLargerThen
   * @description Helps to detect if window reached specific breakpoint
   * @param {String} breakpoint - value based on gridBreakpoints
   * @returns {Boolean}
   * @example
   * <div v-if="configStore.screenLargerThen('lg')">Visible on LG+</div>
   */
  function screenLargerThen(breakpoint) {
    return windowSizes.value.width >= gridBreakpoints[breakpoint]
  }


  /**
   * @function saveWindowSizes
   * @description Reactively saves current window width and height
   */
  function saveWindowSizes() {
    windowSizes.value.width = window.innerWidth
    windowSizes.value.height = window.innerHeight
  }


  /**
   * @function watchWindowSizes
   * @event resize
   * @description Continously watches for window resize event and saves window sizes
   */
  function watchWindowSizes() {
    saveWindowSizes()
    window.addEventListener('resize', saveWindowSizes)
  }


  /**
   * @function handleScrollBottom
   * @async
   * @description Smoothly scrolls the window to the bottom after a short delay
   */
  // PERF: Reduced setTimeout from 300ms to 100ms and use requestAnimationFrame for
  // smoother timing. The original 300ms delay caused a noticeable UI freeze when adding
  // records. 100ms is enough for the DOM to update while keeping the interaction snappy.
  async function handleScrollBottom() {
    await new Promise(resolve => setTimeout(resolve, 100))
    await nextTick()
    requestAnimationFrame(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
      })
    })
  }

  return {
    windowSizes,
    gridBreakpoints,
    currentBreakpoint,
    scrollPosition,
    showScroller,
    watchWindowSizes,
    screenLargerThen,
    handleScrollBottom,
  }
})
