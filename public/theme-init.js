// Applies the saved (or system) theme before first paint to avoid a flash.
// Kept as a separate file so the Content-Security-Policy can forbid inline scripts.
// Keep the storage key in sync with src/constants/config.js.
(function () {
  try {
    var theme = localStorage.getItem('pexuno-theme');
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch (e) {}
})();
