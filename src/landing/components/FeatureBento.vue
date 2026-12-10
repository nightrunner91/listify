<template>
  <section id="features" class="section" aria-labelledby="features-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="features-h">
          Everything in one list. <span class="muted">Add, track, share.</span>
        </h2>
        <p>Search a catalog, set where you are, then keep it in your collection.</p>
      </div>
      <div class="grid bento">
        <FeatureCard
          demo="search"
          title="Find the title in 4 catalogs."
          text="Type a name. Results come from RAWG, TMDB, Jikan and iTunes as you type."
          label="The TV Shows list adding a record: the title Severance typed into a new row and one autocomplete result from TMDB, Severance (2022)"
        >
          <AppTopBar />
          <div class="lf-frag__body">
            <div class="lf-minirow">
              <span class="lf-minirow__idx">117</span>
              <div class="lf-minirow__main">
                <div class="lf-input is-focused">
                  <span class="lf-typed">Severance</span><span class="lf-caret" />
                </div>
                <div class="lf-suggest">
                  <div class="lf-suggest__item is-on">
                    Severance <small>(2022)</small>
                  </div>
                </div>
                <div class="lf-row__under">
                  <StarsCell :stars="0" /><svg class="lf-heart" viewBox="0 0 256 256"><use href="#i-heart" /></svg>
                </div>
              </div>
              <div class="lf-minirow__right">
                <span class="lf-se"><span class="lf-se__l">S</span><span class="lf-se__v">0</span><span class="lf-se__l">E</span><span class="lf-se__v">0</span><span class="lf-se__plus"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span></span><span class="lf-status is-live"><svg viewBox="0 0 256 256"><use href="#i-tv" /></svg>Watching Ongoing</span>
              </div>
            </div>
            <RecordRow
              v-for="(show, i) in foundShows"
              :key="show.title"
              :record="show"
              :index="i + 1"
              variant="frag"
            />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="status"
          title="Set the status and season."
          text="Pick a status, rate the title, and type the season and episode on the row."
          label="A record row for Severance with four stars, season 2 episode 7 and the status menu open on Watching Ongoing, Watching Now, Plan to Watch, On Hold, Watched All and Dropped"
        >
          <AppTopBar />
          <div class="lf-frag__body">
            <div class="lf-minirow">
              <span class="lf-minirow__idx">1</span>
              <div class="lf-minirow__main">
                <div class="lf-row__title">
                  Severance
                </div>
                <div class="lf-row__under">
                  <StarsCell :stars="4" /><svg class="lf-heart is-on" viewBox="0 0 256 256"><use href="#i-heart" /></svg>
                </div>
              </div>
              <div class="lf-minirow__right">
                <span class="lf-se"><span class="lf-se__l">S</span><span class="lf-se__v">2</span><span class="lf-se__l">E</span><span class="lf-se__v">7</span><span class="lf-se__plus"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span></span><StatusCycle />
              </div>
            </div>
            <StatusMenu />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="export"
          title="Take your media with you."
          text="Export the collection as JSON or CSV. An import merges into what you have."
          label="The Export Collection dialog with all seven categories and two custom lists selected, and JSON or CSV as the format"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight lf-frag__body--center">
            <ExportModal />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="lists"
          title="Anything else gets its own list."
          text="A shelf, a setup, a trip: add rows by hand or from search."
          label="The My PC Setup 2025 custom list with five rows and an add-a-record row"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight">
            <div class="lf-customlist__head">
              My PC Setup 2025<span class="lf-h1__count">19</span>
            </div>
            <div class="lf-box lf-listbox lf-customlist__box">
              <div
                v-for="(row, i) in setupRows"
                :key="row.title"
                class="lf-crow"
              >
                <span class="lf-crow__idx">{{ i + 1 }}</span><span class="lf-crow__title">{{ row.title }}</span><span class="lf-crow__note">{{ row.note }}</span>
              </div>
              <div class="lf-crow lf-crow--add">
                <span class="lf-crow__idx" /><span class="lf-crow__title">Add a record</span><span class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
              </div>
            </div>
          </div>
        </FeatureCard>

        <FeatureCard
          demo="episode"
          title="Track every season and episode."
          text="Season and episode fields for TV shows and anime, one click from the list."
          label="Four TV show rows with season and episode controls and different statuses"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight">
            <RecordRow
              v-for="(show, i) in cardShows"
              :key="show.title"
              :record="show"
              :index="i + 1"
              :roll="i === 0"
              variant="frag"
            />
          </div>
        </FeatureCard>

        <FeatureCard
          demo="share"
          title="Share a profile, or keep it private."
          text="A read-only public profile when you want one. Turn it off again at any time."
          label="The Share profile dialog with public visibility on, the handle reader and a link to view the public profile"
        >
          <AppTopBar />
          <div class="lf-frag__body lf-frag__body--tight lf-frag__body--center">
            <ShareModal />
          </div>
        </FeatureCard>
      </div>
    </div>
  </section>
</template>

<script setup>
import FeatureCard from './FeatureCard.vue'
import AppTopBar from './app/AppTopBar.vue'
import StarsCell from './app/StarsCell.vue'
import RecordRow from './app/RecordRow.vue'
import StatusMenu from './app/StatusMenu.vue'
import StatusCycle from './app/StatusCycle.vue'
import ExportModal from './app/ExportModal.vue'
import ShareModal from './app/ShareModal.vue'
import {
  cardShows, foundShows, listRows
} from '../data/demo.js'

const setupRows = listRows.slice(0, 5)

/* Six tiles in one bento, each a screen of the app. The tiles' grounds and edge colours are bound in
   styles/07-features.css by position, so the order here is the order of that palette. Each tile names
   the loop featureDemos.js plays on it while the pointer is on the card. */
</script>
