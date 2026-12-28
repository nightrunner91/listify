try {
  var root = document.documentElement;
  var storedTheme = localStorage.getItem('theme');
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var themeSetting = storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : 'system';
  root.dataset.theme = themeSetting === 'dark' || (themeSetting === 'system' && prefersDark) ? 'dark' : 'light';
  if (localStorage.getItem('motion') === 'off') root.dataset.motion = 'off';
} catch (e) { /* storage unavailable in private mode */ }
