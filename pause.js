(function () {
  window.GRADZILLA_PAUSED = true;
  if (!window.GRADZILLA_PAUSED) return;

  var path = (window.location.pathname || '').replace(/\/$/, '') || '/';
  var page = path.split('/').pop() || '';
  var isHome = path === '/' || page === '' || page === 'index.html';

  if (!isHome) {
    window.location.replace('/');
  }
})();
