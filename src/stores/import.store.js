import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api/client'

function normalizeError(error) {
  return {
    code: error?.code || 'UNKNOWN',
    message: error?.message || '',
    status: error?.status ?? null,
  }
}

export const useImportStore = defineStore('import', () => {
  const source = ref(null)       // 'steam' | 'letterboxd' | 'spotify' | 'apple_music' | 'goodreads' | 'storygraph' | 'mal' | 'imdb' | 'shikimori' | 'hltb' | 'mvgl' | 'myshows' | null
  const preview = ref(null)
  const loading = ref(false)
  const committing = ref(false)
  const error = ref(null)

  function openSource(nextSource) {
    source.value = nextSource
    preview.value = null
    error.value = null
  }

  function backToInput() {
    preview.value = null
    error.value = null
  }

  function backToSources() {
    reset()
  }

  function reset() {
    source.value = null
    preview.value = null
    loading.value = false
    committing.value = false
    error.value = null
  }

  async function runPreview(request) {
    loading.value = true
    preview.value = null
    error.value = null
    try {
      const data = await request()
      preview.value = data
      return data
    } catch (err) {
      error.value = normalizeError(err)
      return null
    } finally {
      loading.value = false
    }
  }

  function previewSteam(profile) {
    source.value = 'steam'
    return runPreview(() => api.post('/import/steam/preview', { profile }))
  }

  function previewLetterboxd(file) {
    source.value = 'letterboxd'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/letterboxd/preview', formData))
  }

  function previewSpotify(file) {
    source.value = 'spotify'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/spotify/preview', formData))
  }

  function previewAppleMusic(file) {
    source.value = 'apple_music'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/apple-music/preview', formData))
  }

  function previewGoodreads(file) {
    source.value = 'goodreads'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/goodreads/preview', formData))
  }

  function previewStorygraph(file) {
    source.value = 'storygraph'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/storygraph/preview', formData))
  }

  function previewMal(file) {
    source.value = 'mal'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/mal/preview', formData))
  }

  function previewImdb(file) {
    source.value = 'imdb'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/imdb/preview', formData))
  }

  function previewShikimori(file) {
    source.value = 'shikimori'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/shikimori/preview', formData))
  }

  function previewHltb(file) {
    source.value = 'hltb'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/hltb/preview', formData))
  }

  function previewMvgl(file) {
    source.value = 'mvgl'
    const formData = new FormData()
    formData.append('file', file)
    return runPreview(() => api.post('/import/mvgl/preview', formData))
  }

  function previewMyShows(profile) {
    source.value = 'myshows'
    return runPreview(() => api.post('/import/myshows/preview', { profile }))
  }

  async function commit() {
    if (!source.value || !preview.value) return null
    const records = preview.value.toAdd || []
    if (records.length === 0) return 0

    committing.value = true
    error.value = null
    try {
      const result = await api.post('/import/external/commit', {
        source: source.value,
        records,
      })
      return result?.imported?.records ?? 0
    } catch (err) {
      error.value = normalizeError(err)
      return null
    } finally {
      committing.value = false
    }
  }

  return {
    source,
    preview,
    loading,
    committing,
    error,
    openSource,
    backToInput,
    backToSources,
    reset,
    previewSteam,
    previewLetterboxd,
    previewSpotify,
    previewAppleMusic,
    previewGoodreads,
    previewStorygraph,
    previewMal,
    previewImdb,
    previewShikimori,
    previewHltb,
    previewMvgl,
    previewMyShows,
    commit,
  }
})
