(function () {
  var PAGE_ACCESS_PREFIX = 'gradzilla_page_';

  var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
  var pathNormalized = path.replace(/\/$/, '') || '/';
  var page = pathNormalized.split('/').pop() || '';
  if (page === '' || page === '/') page = 'index.html';

  if (page === 'index.html') return;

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

  var expectedPassword = PAGE_PASSWORDS[page];
  if (!expectedPassword) return;

  function getStoredAccess() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(PAGE_ACCESS_PREFIX + page) === '1';
    } catch (e) {
      return false;
    }
  }

  function setStoredAccess() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PAGE_ACCESS_PREFIX + page, '1');
      }
    } catch (e) {}
  }

  function showPasswordUI(wrongAttempt) {
    var main = document.querySelector('main');
    var wrap = document.createElement('div');
    wrap.id = 'gradzilla-password-block';
    wrap.className = 'gradzilla-access-block';
    var wrongMsg = wrongAttempt ? '<p class="gradzilla-password-wrong" role="alert">Wrong password. Try again.</p>' : '';
    wrap.innerHTML =
      '<div class="gradzilla-access-box gradzilla-password-box">' +
        '<p class="gradzilla-access-msg">This page is locked. Enter the password to continue.</p>' +
        wrongMsg +
        '<input type="password" id="gradzilla-page-password" placeholder="Password" autocomplete="off" />' +
        '<button type="button" id="gradzilla-page-unlock">Unlock</button>' +
      '</div>';
    if (main) {
      main.innerHTML = '';
      main.appendChild(wrap);
    } else {
      document.body.insertBefore(wrap, document.body.firstChild);
    }
    var input = document.getElementById('gradzilla-page-password');
    var btn = document.getElementById('gradzilla-page-unlock');
    function submit() {
      var value = (input && input.value) ? input.value.trim() : '';
      if (value === expectedPassword) {
        setStoredAccess();
        window.location.reload();
      } else {
        wrap.remove();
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

  if (!getStoredAccess()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        showPasswordUI(false);
      });
    } else {
      showPasswordUI(false);
    }
  }
})();
