try {
  var root = document.documentElement;
  var storedTheme = localStorage.getItem('theme');
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = storedTheme === 'dark' || (storedTheme === 'system' && prefersDark) ? 'dark' : 'light';
  if (localStorage.getItem('motion') === 'off') root.dataset.motion = 'off';
} catch (e) { /* storage unavailable in private mode */ }
