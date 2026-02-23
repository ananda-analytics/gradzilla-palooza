(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var USER_PHONE_KEY = 'gradzilla_user_phone';
  var LOGISTICS_KEY = 'gradzilla_logistics_access';
  var PASSWORD = 'UhNoNdAh';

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

  function getUserPhone() {
    try {
      return (typeof localStorage !== 'undefined' && localStorage.getItem(USER_PHONE_KEY)) || '';
    } catch (e) {
      return '';
    }
  }

  function getLogisticsAccess() {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LOGISTICS_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setLogisticsAccess() {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LOGISTICS_KEY, '1');
    } catch (e) {}
  }

  function redirectHome() {
    window.location.replace('/index.html');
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

  function showLogisticsPasswordPrompt(callback) {
    var pass = window.prompt('This page is locked. Enter the password to continue.');
    if (pass === PASSWORD) {
      setLogisticsAccess();
      callback(true);
    } else {
      callback(false);
    }
  }

  function checkAccessWithBackend() {
    var inviteKey = EVENT_PAGES[page];
    if (!inviteKey) return Promise.resolve(true);

    var phone = getUserPhone();
    if (!phone) return Promise.resolve(false);

    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
    var API_BASE = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;

    return fetch(API_BASE + '/api/check-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phone }),
    })
      .then(function (response) {
        return response.json().then(function (data) {
          if (data.hasAccess && data.permissions) {
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem('gradzilla_user_invites', JSON.stringify(data.permissions));
              }
            } catch (e) {}
            return data.permissions[inviteKey] === true;
          }
          return false;
        });
      })
      .catch(function (err) {
        console.error('Access check failed:', err);
        return false;
      });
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

    checkAccessWithBackend().then(function (hasAccess) {
      if (!hasAccess) {
        showNoAccessUI();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
