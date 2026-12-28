(function () {
  function applyTheme(theme, accent) {
    const mode = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
    document.documentElement.classList.toggle('light', mode === 'light');
    if (accent) {
      document.documentElement.style.setProperty('--kn-accent', accent);
    }
  }

  const params = new URLSearchParams(window.location.search);
  applyTheme(params.get('theme') || 'dark', params.get('accent') || '#c48490');

  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin) return;
    if (
      event.data &&
      (event.data.type === 'keebnerd:theme' || event.data.type === 'keebforge:theme')
    ) {
      applyTheme(event.data.theme, event.data.accent);
    }
  });
})();
