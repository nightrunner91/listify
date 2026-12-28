try {
  var storedTheme = localStorage.getItem('theme');
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var themeSetting = storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : 'system';
  var themeMode = themeSetting === 'dark' || (themeSetting === 'system' && prefersDark) ? 'dark' : 'light';
  document.documentElement.dataset.theme = themeMode;
  if (localStorage.getItem('motion') === 'off') document.documentElement.dataset.motion = 'off';
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var themePaper = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim();
  if (themeMeta && themePaper) themeMeta.setAttribute('content', themePaper);
} catch (e) { document.documentElement.dataset.theme = 'light'; }
