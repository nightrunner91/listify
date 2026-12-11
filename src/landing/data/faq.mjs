/* The landing's questions. FaqSection renders them; scripts/prerender.mjs reads the same list to
   emit the FAQPage schema, so the structured data cannot drift from the visible answers. */
export const faqItems = [
  {
    no: '01',
    question: 'What can I keep in one list?',
    answer: 'Games, TV shows, films, anime, manga, books and music, with a season and episode for TV.',
  },
  {
    no: '02',
    question: 'Is Listify free?',
    answer: 'The hosted version is free to use. Create an account and add your first title.',
  },
  {
    no: '03',
    question: 'Can I export my media?',
    answer: 'Export as JSON or CSV at any time. Importing merges a file into your collection.',
  },
  {
    no: '04',
    question: 'Can I self-host it?',
    answer: 'Yes. It is AGPL-3.0 and starts with Docker Compose.',
  },
  {
    no: '05',
    question: 'Do I need an account to use it?',
    answer: 'Yes. One account holds your collection, ratings and lists, and the same sign-in works on every device. A self-hosted instance keeps the account on your own server.',
  },
  {
    no: '06',
    question: 'Where does the metadata come from?',
    answer: 'Games, films and TV come from RAWG and TMDB, anime from Jikan, music from iTunes. The API keys stay on the server, never in the browser.',
  },
  {
    no: '07',
    question: 'Which languages does it speak?',
    answer: 'The interface ships in English, German, Spanish, French, Polish, Romanian, Russian and Ukrainian.',
  },
]
