/*
  Motion budget for the landing page. It runs in <head>, before the entry and motion bootstraps,
  so a weak device or a tablet-width viewport never starts an animation at all.

  The browser exposes only coarse hints: navigator.hardwareConcurrency (logical CPU threads),
  navigator.deviceMemory (Chromium only, rounded and capped) and the pointer/media queries.
  There is no reliable GPU or CPU model, so the rules stay conservative:

    - a viewport at tablet width or below (1024px), or a touch tablet up to 1366px wide;
    - 2 or fewer logical cores, or 2 GB of memory or less;
    - 4 or fewer cores together with 4 GB of memory or less;
    - the runtime frame-rate guard's session flag (js/perfGuard.js), for hardware the hints miss.

  The same `data-motion="off"` switch the visitor can choose drives every stylesheet and script.
  An explicit stored choice ("on") wins over this gate; "off" is left to landing-theme.js.
  `data-motion-auto` records why the page went static so theme.js can keep that state while the
  visitor's own preference stays untouched.
*/
(() => {
  const root = document.documentElement;
  let setting = null;
  try { setting = localStorage.getItem('motion'); } catch (e) { /* private mode */ }
  if (setting === 'on') return;
  if (setting === 'off') {
    root.dataset.motion = 'off';
    return;
  }

  const nav = navigator;
  const cores = Number(nav.hardwareConcurrency) || 0;
  const memory = Number(nav.deviceMemory) || 0;
  const query = value => Boolean(window.matchMedia && window.matchMedia(value).matches);
  const narrow = query('(max-width: 1024px)');
  const coarse = query('(pointer: coarse)');
  const tablet = narrow || (coarse && query('(max-width: 1366px)'));
  const weakCpu = cores > 0 && cores <= 2;
  const weakMemory = memory > 0 && memory <= 2;
  const lowEnd = cores > 0 && memory > 0 && cores <= 4 && memory <= 4;

  let reason = '';
  if (tablet) reason = 'viewport';
  else if (weakCpu || weakMemory || lowEnd) reason = 'hardware';
  else {
    try {
      if (sessionStorage.getItem('listify:motion-lite') === '1') reason = 'frames';
    } catch (e) { /* private mode */ }
  }

  if (reason) {
    root.dataset.motionAuto = reason;
    root.dataset.motion = 'off';
  }
})();
