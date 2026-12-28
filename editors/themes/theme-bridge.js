(function () {
  function applyTheme(theme) {
    const mode = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.classList.toggle('dark', mode === 'dark');
    document.documentElement.classList.toggle('light', mode === 'light');
  }

  const params = new URLSearchParams(window.location.search);
  applyTheme(params.get('theme') || 'dark');

  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin) return;
    if (event.data && event.data.type === 'keebforge:theme') {
      applyTheme(event.data.theme);
    }
  });
})();
