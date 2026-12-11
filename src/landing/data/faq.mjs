/* The landing's questions. FaqSection renders them through the landing catalog, and
   scripts/prerender.mjs reads the same list to emit each page's FAQPage schema, so the structured
   data cannot drift from the visible answers. `key` is the entry under landing.faq.items. */
export const faqItems = [
  {
    no: '01',
    key: 'keep' 
  },
  {
    no: '02',
    key: 'free' 
  },
  {
    no: '03',
    key: 'export' 
  },
  {
    no: '04',
    key: 'selfHost' 
  },
  {
    no: '05',
    key: 'account' 
  },
  {
    no: '06',
    key: 'metadata' 
  },
  {
    no: '07',
    key: 'languages' 
  },
]
