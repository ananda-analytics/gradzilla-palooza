(function () {
  var PAGE_ACCESS_PREFIX = 'gradzilla_page_';

  var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
  var pathNormalized = path.replace(/\/$/, '') || '/';
  var page = pathNormalized.split('/').pop() || '';
  if (page === '' || page === '/') page = 'index.html';

  var pageKey = (page.indexOf('.html') !== -1) ? page : page + '.html';
  if (pageKey === 'index.html') return;

  var PAGE_PASSWORDS = {
    'gradweek-boston.html': 'Husky Pride',
    'grad-trip-zanzibar.html': 'We Going to Africa',
    'birthday-party.html': 'Golden Girl Bashment',
    'ny-grad-party.html': 'Let the Games Begin',
    'ja-grad-party.html': 'Party Shot',
    'inauguration.html': 'We Did It Joe',
    'grad-photoshoot.html': 'Mind Your Business',
    'birthday-photoshoot.html': 'Mind Your Business',
    'party-coordination.html': 'Mind Your Business',
    'trip-coordination.html': 'Mind Your Business',
    'neu-requirements.html': 'Mind Your Business',
    'grad-trip.html': 'We Going to Africa',
    'logistics.html': 'Mind Your Business',
  };

  var expectedPassword = PAGE_PASSWORDS[pageKey];
  if (!expectedPassword) return;

  function getStoredAccess() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(PAGE_ACCESS_PREFIX + pageKey) === '1';
    } catch (e) {
      return false;
    }
  }

  function setStoredAccess() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PAGE_ACCESS_PREFIX + pageKey, '1');
      }
    } catch (e) {}
  }

  function showPasswordUI(wrongAttempt) {
    var overlay = document.createElement('div');
    overlay.id = 'gradzilla-password-overlay';
    overlay.className = 'gradzilla-password-overlay';
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    var wrongMsg = wrongAttempt ? '<p class="gradzilla-password-wrong" role="alert">Wrong password. Try again.</p>' : '';
    overlay.innerHTML =
      '<div class="gradzilla-access-box gradzilla-password-box">' +
        '<p class="gradzilla-access-msg">This page is locked. Enter the password to continue.</p>' +
        wrongMsg +
        '<input type="password" id="gradzilla-page-password" placeholder="Password" autocomplete="off" />' +
        '<button type="button" id="gradzilla-page-unlock">Unlock</button>' +
      '</div>';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    var input = document.getElementById('gradzilla-page-password');
    var btn = document.getElementById('gradzilla-page-unlock');
    function submit() {
      var value = (input && input.value) ? input.value.trim() : '';
      if (value === expectedPassword) {
        setStoredAccess();
        overlay.remove();
        document.body.style.overflow = '';
      } else {
        overlay.remove();
        showPasswordUI(true);
      }
    }
    if (btn) btn.addEventListener('click', submit);
    if (input) {
      input.focus();
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') submit();
      });
    }
  }

  function run() {
    if (!getStoredAccess()) {
      showPasswordUI(false);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
