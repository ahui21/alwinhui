// Dark by default (the site's own look); a saved choice wins. Runs in <head> so the page never flashes the wrong theme.
(function () {
  var root = document.documentElement, saved = null;
  try { saved = localStorage.getItem('elections-theme') } catch (e) {}
  if (saved === 'light') root.dataset.theme = 'light';
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.querySelector('[data-theme-toggle]'); if (!b) return;
    var label = function () { b.textContent = root.dataset.theme === 'light' ? 'Dark' : 'Light'; b.setAttribute('aria-label', 'Switch to ' + b.textContent.toLowerCase() + ' theme') };
    label();
    b.addEventListener('click', function () {
      if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
      try { localStorage.setItem('elections-theme', root.dataset.theme || 'dark') } catch (e) {}
      label();
    });
  });
})();
