/* The demo collection the page draws. It is not fetched: the landing shows one fixed collection so
   the page can be prerendered, and the shapes below are the app's own (a record has a title, a
   status, stars, an optional heart, a season and an episode).

   `live` marks the rows whose status pulses. In the app that is the record being watched now; here
   it follows the drawn screens, which is why the same status can be live on one row and not on
   another. `stars` counts the lit stars out of five; `heart` draws a lit heart when true. */

export const statuses = {
  ongoing: {
    labelKey: 'store.labels.watching_ongoing',
    icon: 'i-tv' 
  },
  now: {
    labelKey: 'store.labels.watching_now',
    icon: 'i-eye' 
  },
  plan: {
    labelKey: 'store.labels.plan_to_watch',
    icon: 'i-bookmark' 
  },
  hold: {
    labelKey: 'store.labels.on_hold',
    icon: 'i-hourglass' 
  },
  watched: {
    labelKey: 'store.labels.watched_all',
    icon: 'i-checks' 
  },
  dropped: {
    labelKey: 'store.labels.dropped',
    icon: 'i-prohibit' 
  },
}

export const screens = [
  {
    id: 'collection',
    tabId: 'tab-collection',
    panelId: 'panel-collection',
    labelKey: 'landing.showcase.tabs.collection' 
  },
  {
    id: 'shows',
    tabId: 'tab-shows',
    panelId: 'panel-shows',
    labelKey: 'landing.showcase.tabs.shows' 
  },
  {
    id: 'lists',
    tabId: 'tab-lists',
    panelId: 'panel-lists',
    labelKey: 'landing.showcase.tabs.lists' 
  },
  {
    id: 'profile',
    tabId: 'tab-profile',
    panelId: 'panel-profile',
    labelKey: 'landing.showcase.tabs.profile' 
  },
  {
    id: 'activity',
    tabId: 'tab-activity',
    panelId: 'panel-activity',
    labelKey: 'landing.showcase.tabs.activity'
  },
]

/* The public profile example on the fourth screen: Mira's page as the cabinet draws it, at the
   landing's app scale. The counts and the Games shelf are fixed, like the rest of the demo. */
export const profile = {
  username: 'Mira',
  handle: 'mira_afterhours',
  avatar: '/assets/avatars/mira.svg',
  colour: 'var(--u-mira)',
  activeSlug: 'games',
  activeCount: 214,
  totals: {
    records: 3014,
    categories: 5,
    lists: 2,
  },
  categorySlugs: ['games', 'tvshows', 'films', 'anime', 'manga'],
}

export const extraProfileTabs = [
  {
    key: 'lists',
    labelKey: 'publicProfile.listsTitle',
    icon: 'i-list',
  },
  {
    key: 'activity',
    labelKey: 'publicProfile.activityTitle',
    icon: 'i-history',
  },
]

/* The public profile's activity feed: recent actions from the account, as the cabinet's timeline
   draws them. Each event names an app timeline action; the template supplies the entity, category,
   status and score that action expects, and the row borrows the category's own hue for its circle. */
export const profileActivity = [
  {
    id: 'episode',
    action: 'record_episode_incremented',
    entity: 'Severance',
    season: '02',
    episode: '07',
    category: 'tvshows',
    timeKey: 'landing.demo.activity.time.twoHours',
  },
  {
    id: 'liked',
    action: 'record_liked',
    entity: 'Blue Eye Samurai',
    category: 'anime',
    timeKey: 'landing.demo.activity.time.yesterday',
  },
  {
    id: 'added',
    action: 'record_created',
    entity: 'Piranesi',
    categoryKey: 'categories.books',
    category: 'books',
    timeKey: 'landing.demo.activity.time.threeDays',
  },
  {
    id: 'rated',
    action: 'record_score_updated',
    entity: 'Arcane',
    stars: 5,
    category: 'tvshows',
    timeKey: 'landing.demo.activity.time.fourDays',
  },
  {
    id: 'completed',
    action: 'record_status_updated',
    entity: 'Subnautica',
    statusKey: 'timeline.sentences.completed',
    category: 'games',
    timeKey: 'landing.demo.activity.time.lastWeek',
  },
  {
    id: 'list',
    action: 'custom_list_created',
    entityKey: 'landing.demo.lists.pcTitle',
    timeKey: 'landing.demo.activity.time.twoWeeks',
  },
]

/* The Games shelf's statuses: label and icon, per category status. */
export const profileStatuses = {
  completed: {
    labelKey: 'store.labels.completed',
    icon: 'i-checks',
  },
  plan: {
    labelKey: 'store.labels.plan_to_play',
    icon: 'i-bookmark',
  },
  playing: {
    labelKey: 'store.labels.playing_now',
    icon: 'i-eye',
  },
  dropped: {
    labelKey: 'store.labels.dropped',
    icon: 'i-prohibit',
  },
}

/* The first rows of Mira's Games shelf, as a public visitor sees them. */
export const profileRows = [
  {
    title: 'ANANTA',
    status: 'plan',
    stars: 4,
    heart: false,
  },
  {
    title: 'Hitman 2',
    status: 'completed',
    stars: 5,
    heart: true,
  },
  {
    title: 'Fallout 3',
    status: 'dropped',
    stars: 1,
    heart: false,
  },
  {
    title: 'Subnautica',
    status: 'completed',
    stars: 5,
    heart: true,
  },
  {
    title: 'Dishonored',
    status: 'completed',
    stars: 5,
    heart: true,
  },
  {
    title: 'Frostpunk',
    status: 'completed',
    stars: 4,
    heart: true,
  },
  {
    title: 'The Alters',
    status: 'completed',
    stars: 4,
    heart: true,
  },
  {
    title: 'Left 4 Dead 2',
    status: 'completed',
    stars: 5,
    heart: true,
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
    key: 'watchedEpisode',
    title: 'Severance',
    timeKey: 'landing.demo.activity.time.twoHours' 
  },
  {
    key: 'liked',
    title: 'Blue Eye Samurai',
    timeKey: 'landing.demo.activity.time.yesterday' 
  },
  {
    key: 'added',
    title: 'Piranesi',
    timeKey: 'landing.demo.activity.time.threeDays' 
  },
  {
    key: 'rated',
    title: 'Arcane',
    timeKey: 'landing.demo.activity.time.fourDays' 
  },
  {
    key: 'watchedAll',
    title: 'Dark',
    timeKey: 'landing.demo.activity.time.lastWeek' 
  },
]

export const customLists = [
  {
    titleKey: 'landing.demo.lists.pcTitle',
    count: 19,
    updatedKey: 'landing.demo.lists.time.months7' 
  },
  {
    titleKey: 'landing.demo.lists.subsTitle',
    count: 7,
    updatedKey: 'landing.demo.lists.time.months6' 
  },
]

/* the custom list opened in the third screen */
export const listRows = [
  {
    title: 'Fractal North',
    noteKey: 'landing.demo.notes.case' 
  },
  {
    title: 'Keychron Q1 HE',
    noteKey: 'landing.demo.notes.keyboard' 
  },
  {
    title: 'LG 27GP850',
    noteKey: 'landing.demo.notes.monitor' 
  },
  {
    title: 'Herman Miller Aeron',
    noteKey: 'landing.demo.notes.chair' 
  },
  {
    title: 'Samsung 990 Pro',
    noteKey: 'landing.demo.notes.ssd' 
  },
  {
    title: 'Audioengine A2+',
    noteKey: 'landing.demo.notes.speakers' 
  },
  {
    title: 'Philips Hue Play',
    noteKey: 'landing.demo.notes.lighting' 
  },
  {
    title: 'Stream Deck XL',
    noteKey: 'landing.demo.notes.controller' 
  },
  {
    title: 'MX Master 3S',
    noteKey: 'landing.demo.notes.mouse' 
  },
  {
    title: 'Elgato Key Light',
    noteKey: 'landing.demo.notes.lighting' 
  },
  {
    title: 'Secretlab Magnus Pro',
    noteKey: 'landing.demo.notes.desk' 
  },
  {
    title: 'NZXT Kraken 360',
    noteKey: 'landing.demo.notes.cooler' 
  },
  {
    titleKey: 'landing.demo.listSection.add',
    add: true 
  },
]

/* the quick start the source terminal types: a comment, the commands, then their output */
export const terminalLines = [
  {
    kind: 'note',
    textKey: 'landing.source.terminalComment' 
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
