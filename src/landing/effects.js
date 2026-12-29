/* The landing's behaviour. Import order is the registration order of the shared scroll frame:
   the hero reads and writes first, then the bar, then the footer, then the terminal's start check.
   Nothing here has to be called — every module runs on import. main.js imports this file after
   the app has mounted, so each module finds the rendered markup. */
import './js/theme.js'
import './js/heroTabs.js'
import './js/navTuck.js'
import './js/footerRadius.js'
import './js/wordReveal.js'
import './js/categoryRows.js'
import './js/promptCards.js'
import './js/cardSpotlight.js'
import './js/faqAccordion.js'
import './js/terminalTyping.js'
import './js/categoryTint.js'
import './js/peopleRows.js'
import './js/scrollCue.js'
import './js/featureDemos.js'
import './js/perfGuard.js'
