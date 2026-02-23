(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var USER_INVITES_KEY = 'gradzilla_user_invites';
  var LOGISTICS_KEY = 'gradzilla_logistics_access';
  var PASSWORD = 'UhNoNdAh';

  var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
  var page = path.split('/').pop() || path;
  if (page === '' || page === 'index.html' || page === '/') {
    page = 'index.html';
  }

  var EVENT_PAGES = {
    'birthday-party.html': 'invitedToBirthday',
    'gradweek-boston.html': 'invitedToBoston',
    'ny-grad-party.html': 'invitedToNY',
    'ja-grad-party.html': 'invitedToJamaica',
    'grad-trip-zanzibar.html': 'invitedToZanzibar',
    'inauguration.html': 'invitedToInauguration',
  };

  var LOGISTICS_PAGES = [
    'grad-photoshoot.html',
    'birthday-photoshoot.html',
    'party-coordination.html',
    'trip-coordination.html',
    'neu-requirements.html',
  ];

  function getContactDone() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function getUserInvites() {
    try {
      if (typeof localStorage === 'undefined') return null;
      var raw = localStorage.getItem(USER_INVITES_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function getLogisticsAccess() {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LOGISTICS_KEY) === '1';
    } catch {
      return false;
    }
  }

  function setLogisticsAccess() {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LOGISTICS_KEY, '1');
    } catch (ignored) {}
  }

  function redirectHome() {
    var base = path.replace(/[^/]+$/, '') || '/';
    window.location.replace(base + (base.endsWith('/') ? 'index.html' : 'index.html'));
  }

  function showNoAccessUI() {
    var main = document.querySelector('main');
    var wrap = document.createElement('div');
    wrap.id = 'gradzilla-access-block';
    wrap.className = 'gradzilla-access-block';
    wrap.innerHTML =
      '<div class="gradzilla-access-box">' +
        '<p class="gradzilla-access-msg">You don\'t have access to this event</p>' +
        '<button type="button" id="gradzilla-request-access">Request Access</button>' +
        '<p id="gradzilla-request-thanks" class="gradzilla-request-thanks" hidden>Thank you for your interest in this event! Ananda will get back to you shortly about your invitation.</p>' +
      '</div>';
    if (main) {
      main.innerHTML = '';
      main.appendChild(wrap);
    } else {
      document.body.insertBefore(wrap, document.body.firstChild);
    }
    var btn = document.getElementById('gradzilla-request-access');
    var thanks = document.getElementById('gradzilla-request-thanks');
    if (btn && thanks) {
      btn.addEventListener('click', function () {
        thanks.hidden = false;
        btn.style.display = 'none';
      });
    }
  }

  function showLogisticsPasswordPrompt(callback) {
    var pass = window.prompt('This page is locked. Enter the password to continue.');
    if (pass === PASSWORD) {
      setLogisticsAccess();
      callback(true);
    } else {
      callback(false);
    }
  }

  function showLogisticsLockedUI() {
    var main = document.querySelector('main');
    var wrap = document.createElement('div');
    wrap.id = 'gradzilla-logistics-block';
    wrap.className = 'gradzilla-access-block';
    wrap.innerHTML =
      '<div class="gradzilla-access-box">' +
        '<p class="gradzilla-access-msg">This area is locked.</p>' +
        '<button type="button" id="gradzilla-logistics-unlock">Enter password</button>' +
      '</div>';
    if (main) {
      main.innerHTML = '';
      main.appendChild(wrap);
    } else {
      document.body.insertBefore(wrap, document.body.firstChild);
    }
    var btn = document.getElementById('gradzilla-logistics-unlock');
    if (btn) {
      btn.addEventListener('click', function () {
        showLogisticsPasswordPrompt(function (ok) {
          if (ok) window.location.reload();
        });
      });
    }
  }

  function run() {
    if (LOGISTICS_PAGES.indexOf(page) !== -1) {
      if (!getContactDone()) {
        redirectHome();
        return;
      }
      if (!getLogisticsAccess()) {
        showLogisticsLockedUI();
        return;
      }
      return;
    }

    var inviteKey = EVENT_PAGES[page];
    if (!inviteKey) return;

    if (!getContactDone()) {
      redirectHome();
      return;
    }

    var invites = getUserInvites();
    if (!invites || !invites[inviteKey]) {
      showNoAccessUI();
    }
  }

  run();
})();
