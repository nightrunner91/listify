/* The demo collection the page draws. It is not fetched: the landing shows one fixed collection so
   the page can be prerendered, and the shapes below are the app's own (a record has a title, a
   status, stars, an optional heart, a season and an episode).

   `live` marks the rows whose status pulses. In the app that is the record being watched now; here
   it follows the drawn screens, which is why the same status can be live on one row and not on
   another. `stars` counts the lit stars out of five; `heart` draws a lit heart when true. */

export const statuses = {
  ongoing: {
    label: 'Watching Ongoing',
    icon: 'i-tv' 
  },
  now: {
    label: 'Watching Now',
    icon: 'i-eye' 
  },
  plan: {
    label: 'Plan to Watch',
    icon: 'i-bookmark' 
  },
  hold: {
    label: 'On Hold',
    icon: 'i-hourglass' 
  },
  watched: {
    label: 'Watched All',
    icon: 'i-checks' 
  },
  dropped: {
    label: 'Dropped',
    icon: 'i-prohibit' 
  },
}

export const screens = [
  {
    id: 'collection',
    tabId: 'tab-collection',
    panelId: 'panel-collection',
    label: 'Dashboard' 
  },
  {
    id: 'shows',
    tabId: 'tab-shows',
    panelId: 'panel-shows',
    label: 'Collection' 
  },
  {
    id: 'lists',
    tabId: 'tab-lists',
    panelId: 'panel-lists',
    label: 'List' 
  },
]

export const shows = [
  {
    title: 'Severance',
    status: 'ongoing',
    stars: 4,
    heart: true,
    live: true,
    season: 2,
    episode: 7 
  },
  {
    title: 'Blue Eye Samurai',
    status: 'now',
    stars: 3,
    heart: true,
    live: true,
    season: 1,
    episode: 8 
  },
  {
    title: 'Fallout',
    status: 'plan',
    stars: 5,
    season: 2,
    episode: 8 
  },
  {
    title: 'House of the Dragon',
    status: 'plan',
    stars: 2,
    season: 3,
    episode: 8 
  },
  {
    title: 'The Leftovers',
    status: 'hold',
    stars: 4,
    heart: true,
    season: 2,
    episode: 4 
  },
  {
    title: '1899',
    status: 'watched',
    stars: 3,
    season: 1,
    episode: 6 
  },
  {
    title: 'Dark',
    status: 'watched',
    stars: 4,
    heart: true,
    season: 3,
    episode: 8 
  },
  {
    title: 'Arcane',
    status: 'watched',
    stars: 5,
    heart: true,
    season: 2,
    episode: 9 
  },
  {
    title: 'Breaking Bad',
    status: 'watched',
    stars: 4,
    season: 5,
    episode: 16 
  },
  {
    title: 'Chernobyl',
    status: 'watched',
    stars: 3,
    heart: true,
    season: 1,
    episode: 5 
  },
  {
    title: 'Vought Rising',
    status: 'dropped',
    stars: 0,
    season: 0,
    episode: 0 
  },
  {
    title: 'Slow Horses',
    status: 'ongoing',
    stars: 4,
    heart: true,
    live: true,
    season: 4,
    episode: 6 
  },
]

/* the four rows under the season-and-episode tile */
export const cardShows = [
  {
    title: 'Severance',
    status: 'ongoing',
    stars: 4,
    heart: true,
    live: true,
    season: 2,
    episode: 7 
  },
  {
    title: 'Fallout',
    status: 'plan',
    stars: 3,
    season: 2,
    episode: 8 
  },
  {
    title: '1899',
    status: 'watched',
    stars: 3,
    season: 1,
    episode: 6 
  },
  {
    title: 'Dark',
    status: 'watched',
    stars: 5,
    heart: true,
    season: 3,
    episode: 8 
  },
]

/* the titles the search tile types, one after another, each with the one TMDB result it finds */
export const searches = [
  {
    title: 'Severance',
    year: 2022 
  },
  {
    title: 'Shōgun',
    year: 2024 
  },
  {
    title: 'The Bear',
    year: 2022 
  },
]

/* the four rows under the status tile: the first one is the row whose status the tile changes */
export const statusShows = [
  {
    title: 'Severance',
    status: 'ongoing',
    stars: 4,
    heart: true,
    live: true,
    season: 2,
    episode: 7 
  },
  {
    title: 'Fallout',
    status: 'plan',
    stars: 3,
    season: 2,
    episode: 8 
  },
  {
    title: 'The Leftovers',
    status: 'hold',
    stars: 4,
    heart: true,
    season: 2,
    episode: 4 
  },
  {
    title: 'Arcane',
    status: 'watched',
    stars: 5,
    heart: true,
    season: 2,
    episode: 9 
  },
]

/* the two rows under the search tile */
export const foundShows = [
  {
    title: 'Blue Eye Samurai',
    status: 'now',
    stars: 5,
    heart: true,
    season: 1,
    episode: 8 
  },
  {
    title: 'Fallout',
    status: 'plan',
    stars: 4,
    season: 2,
    episode: 8 
  },
]

export const activity = [
  {
    text: 'Watched S02E07 of ',
    title: 'Severance',
    time: '2 hours ago' 
  },
  {
    text: 'Liked ',
    title: 'Blue Eye Samurai',
    time: 'Yesterday' 
  },
  {
    text: 'Added ',
    title: 'Piranesi',
    suffix: ' to Books',
    time: '3 days ago' 
  },
  {
    text: 'Rated ',
    title: 'Arcane',
    suffix: ' 5 stars',
    time: '4 days ago' 
  },
  {
    text: 'Watched all of ',
    title: 'Dark',
    time: 'Last week' 
  },
]

export const customLists = [
  {
    title: 'My PC Setup 2025',
    meta: '19 items · Updated 7 months ago' 
  },
  {
    title: 'My Subscriptions',
    meta: '7 items · Updated 6 months ago' 
  },
]

/* the custom list opened in the third screen */
export const listRows = [
  {
    title: 'Fractal North',
    note: 'Case' 
  },
  {
    title: 'Keychron Q1 HE',
    note: 'Keyboard' 
  },
  {
    title: 'LG 27GP850',
    note: 'Monitor' 
  },
  {
    title: 'Herman Miller Aeron',
    note: 'Chair' 
  },
  {
    title: 'Samsung 990 Pro',
    note: 'SSD' 
  },
  {
    title: 'Audioengine A2+',
    note: 'Speakers' 
  },
  {
    title: 'Philips Hue Play',
    note: 'Lighting' 
  },
  {
    title: 'Stream Deck XL',
    note: 'Controller' 
  },
  {
    title: 'MX Master 3S',
    note: 'Mouse' 
  },
  {
    title: 'Elgato Key Light',
    note: 'Lighting' 
  },
  {
    title: 'Secretlab Magnus Pro',
    note: 'Desk' 
  },
  {
    title: 'NZXT Kraken 360',
    note: 'Cooler' 
  },
  {
    title: 'Add a record',
    add: true 
  },
]

/* the quick start the source terminal types: a comment, the commands, then their output */
export const terminalLines = [
  {
    kind: 'note',
    text: '# clone, then add RAWG and TMDB keys to api/.env' 
  },
  {
    kind: 'cmd',
    text: 'git clone https://github.com/nightrunner91/listify.git' 
  },
  {
    kind: 'cmd',
    text: 'cd listify' 
  },
  {
    kind: 'cmd',
    text: 'cp api/.env.example api/.env' 
  },
  {
    kind: 'cmd',
    text: 'docker compose up --build' 
  },
  {
    kind: 'out',
    text: 'api  | migrations applied' 
  },
  {
    kind: 'out',
    text: 'api  | listening on http://localhost:3001' 
  },
  {
    kind: 'out',
    text: 'web  | VITE ready in 412 ms' 
  },
  {
    kind: 'out',
    text: 'web  | Local: http://localhost:5173' 
  },
  {
    kind: 'dim',
    text: 'db   | postgres 16 on localhost:5433' 
  },
  {
    kind: 'cmd',
    text: 'docker compose logs -f' 
  },
]
