(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var USER_INVITES_KEY = 'gradzilla_user_invites';

  var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
  var pathNormalized = path.replace(/\/$/, '') || '/';
  var page = pathNormalized.split('/').pop() || 'index.html';
  if (page === '' || page === '/') page = 'index.html';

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
    } catch (e) {
      return false;
    }
  }

  function getUserInvites() {
    try {
      if (typeof localStorage === 'undefined') return null;
      var raw = localStorage.getItem(USER_INVITES_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function redirectHome() {
    window.location.replace('/index.html');
  }

  function showNoAccessUI(isLogistics) {
    var main = document.querySelector('main');
    var msg = isLogistics
      ? 'You don\'t have access to this area.'
      : 'You don\'t have access to this event';
    var wrap = document.createElement('div');
    wrap.id = 'gradzilla-access-block';
    wrap.className = 'gradzilla-access-block';
    wrap.innerHTML =
      '<div class="gradzilla-access-box">' +
        '<p class="gradzilla-access-msg">' + msg + '</p>' +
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

  function run() {
    var isLogistics = LOGISTICS_PAGES.indexOf(page) !== -1;
    var isEventPage = EVENT_PAGES.hasOwnProperty(page);

    if (isLogistics) {
      if (!getContactDone()) {
        redirectHome();
        return;
      }
      showNoAccessUI(true);
      return;
    }

    if (!isEventPage) return;

    if (!getContactDone()) {
      redirectHome();
      return;
    }

    var invites = getUserInvites();
    var inviteKey = EVENT_PAGES[page];
    var hasInvite = invites && inviteKey && invites[inviteKey] === true;
    if (!hasInvite) {
      showNoAccessUI(false);
    }
  }

  run();
})();
