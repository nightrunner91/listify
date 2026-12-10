<template>
  <header class="nav nav--centre">
    <div class="wrap nav__bar">
      <a class="skip-link" href="#top">Skip to content</a>
      <a class="nav__logo" href="#top"><span class="nav__logo__pre">Li</span>stify</a>
      <nav class="nav__links" aria-label="Sections">
        <a class="nav__link" href="#categories">Categories</a>
        <a class="nav__link nav__link--people" href="#people">People</a>
        <a class="nav__link" href="#features">Features</a>
        <a class="nav__link" href="#faq">FAQ</a>
      </nav>
      <div class="nav__actions">
        <button
          class="theme-toggle"
          type="button"
          data-theme-toggle
          aria-label="Theme: system. Switch to light"
        >
          <svg class="theme-toggle__ic theme-toggle__sun" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-sun" /></svg>
          <svg class="theme-toggle__ic theme-toggle__moon" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-moon" /></svg>
        </button>
        <a class="nav__link" href="/cabinet/#/login">Sign in</a>
        <a class="btn btn--primary" href="/cabinet/#/register">Create an account</a>
      </div>
    </div>
  </header>
</template>
