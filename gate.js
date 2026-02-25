(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var USER_ID_KEY = 'gradzilla_user_id';
  var INVITE_CODES_KEY = 'gradzilla_invite_codes';
  var USER_INVITES_KEY = 'gradzilla_user_invites';
  var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
  var API_BASE = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  var API_URL = API_BASE + '/api/register';
  var PUSH_SUBSCRIBED_KEY = 'gradzilla_push_subscribed';

  function urlBase64ToUint8Array(base64String) {
    var padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    var rawData = atob(base64);
    var outputArray = new Uint8Array(rawData.length);
    for (var i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  function subscribeAndSendWelcome(apiBase, userId, email) {
    if (!apiBase) return;
    Promise.resolve()
      .then(function () { return Notification.requestPermission(); })
      .then(function (permission) {
        if (permission !== 'granted') return null;
        return navigator.serviceWorker.register('/sw.js');
      })
      .then(function (reg) { return reg ? reg.ready : null; })
      .then(function (reg) {
        if (!reg) return null;
        return fetch(apiBase + '/api/push-vapid-public').then(function (r) { return r.json(); }).then(function (data) {
          return { reg: reg, data: data };
        });
      })
      .then(function (out) {
        if (!out || !out.data || !out.data.ok || !out.data.publicKey) return null;
        return out.reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(out.data.publicKey),
        }).then(function (subscription) {
          return { subscription: subscription, out: out };
        });
      })
      .then(function (result) {
        if (!result || !result.subscription) return null;
        var sub = result.subscription.toJSON ? result.subscription.toJSON() : {
          endpoint: result.subscription.endpoint,
          keys: (result.subscription.getKey && result.subscription.getKey('p256dh')) ? { p256dh: btoa(String.fromCharCode.apply(null, new Uint8Array(result.subscription.getKey('p256dh')))), auth: btoa(String.fromCharCode.apply(null, new Uint8Array(result.subscription.getKey('auth')))) } : {},
        };
        if (!sub.keys) sub.keys = {};
        return fetch(apiBase + '/api/push-subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub, userId: userId, email: email }),
        }).then(function (r) { return r.json(); });
      })
      .then(function (result) {
        if (result && result.ok && typeof localStorage !== 'undefined') {
          try { localStorage.setItem(PUSH_SUBSCRIBED_KEY, '1'); } catch (e) {}
        }
      })
      .catch(function () {});
  }

  function parseInviteCode(codeString) {
    if (!codeString || typeof codeString !== 'string') {
      return {
        invitedToBirthday: false,
        invitedToBoston: false,
        invitedToNY: false,
        invitedToJamaica: false,
        invitedToZanzibar: false,
        invitedToInauguration: false,
      };
    }
    var codes = codeString.split('-');
    return {
      invitedToBirthday: codes.includes('bday'),
      invitedToBoston: codes.includes('bos'),
      invitedToNY: codes.includes('ny'),
      invitedToJamaica: codes.includes('ja'),
      invitedToZanzibar: codes.includes('isla'),
      invitedToInauguration: codes.includes('xae'),
    };
  }

  function parseInviteFromUrl() {
    if (typeof window === 'undefined' || !window.location || !window.location.pathname) return null;
    var pathname = window.location.pathname;
    var match = pathname.match(/^\/invite\/([a-zA-Z0-9\-]+)/);
    if (match && match[1]) {
      var codeString = match[1];
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(INVITE_CODES_KEY, codeString);
        }
        return codeString;
      } catch (e) {}
    }
    return null;
  }

  function runWhenReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  runWhenReady(function () {
    parseInviteFromUrl();
  });

  function getCurrentPageId() {
    var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
    var normalized = path.replace(/\/$/, '') || '/';
    var page = normalized.split('/').pop() || '';
    if (page === '' || page === '/') return 'index.html';
    return page.indexOf('.html') !== -1 ? page : page + '.html';
  }

  function recordPageUnlock(userId, phone) {
    var base = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
    if (base === '{{GRADZILLA_API_URL}}' || base === '') base = '';
    var url = base + '/api/record-page-unlock';
    var body = { pageId: getCurrentPageId() };
    if (userId) body.userId = userId;
    else if (phone) body.phone = phone;
    else return;
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(function () {});
  }

  if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1') {
    var codeFromUrl = parseInviteFromUrl();
    if (codeFromUrl) {
      try {
        var existingRaw = localStorage.getItem(USER_INVITES_KEY);
        var existing = null;
        if (existingRaw) {
          try {
            existing = JSON.parse(existingRaw);
          } catch (e) {}
        }
        var parsed = parseInviteCode(codeFromUrl);
        var keys = [
          'invitedToBirthday', 'invitedToBoston', 'invitedToNY',
          'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'
        ];
        var merged = existing || {};
        keys.forEach(function (k) {
          if (parsed[k]) merged[k] = true;
        });
        localStorage.setItem(USER_INVITES_KEY, JSON.stringify(merged));
      } catch (e) {}
    }
    return;
  }

  var overlay = document.createElement('div');
  overlay.id = 'gradzilla-gate-overlay';
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'gradzilla-gate-title');
  overlay.setAttribute('role', 'dialog');
  overlay.innerHTML =
    '<div id="gradzilla-gate-box">' +
      '<h2 id="gradzilla-gate-title">Welcome to Ananda\'s Gradzilla Palooza</h2>' +
      '<p>Sign in so that Ananda can keep you updated about all the exciting festivities ahead.<br /><br />Your data is secure and will not be sold or used for any exploitative purposes.</p>' +
      '<form id="gradzilla-gate-form" novalidate>' +
        '<label for="gradzilla-first">First name</label>' +
        '<input type="text" id="gradzilla-first" name="firstName" required autocomplete="given-name" />' +
        '<label for="gradzilla-last">Last name</label>' +
        '<input type="text" id="gradzilla-last" name="lastName" required autocomplete="family-name" />' +
        '<label for="gradzilla-phone">Phone number</label>' +
        '<input type="tel" id="gradzilla-phone" name="phone" required autocomplete="tel" />' +
        '<label for="gradzilla-email">Email address</label>' +
        '<input type="email" id="gradzilla-email" name="email" required autocomplete="email" />' +
        '<label class="gradzilla-gate-checkbox-label">' +
        '<input type="checkbox" id="gradzilla-allow-notifications" name="allowNotifications" checked />' +
        ' By checking this box, I agree to receive event updates via SMS or WhatsApp. Uncheck to opt out.</label>' +
        '<button type="submit">Continue</button>' +
        '<p id="gradzilla-gate-error" role="alert"></p>' +
      '</form>' +
    '</div>';

  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/gate.css';
  document.head.appendChild(link);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  var form = document.getElementById('gradzilla-gate-form');
  var errorEl = document.getElementById('gradzilla-gate-error');

  function updateFieldFilled(input) {
    input.classList.toggle('gate-field-filled', (input.value || '').trim().length > 0);
  }
  var inputs = form.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"]');
  inputs.forEach(function (input) {
    input.addEventListener('input', function () { updateFieldFilled(input); });
    input.addEventListener('change', function () { updateFieldFilled(input); });
    updateFieldFilled(input);
  });
  setTimeout(function () { inputs.forEach(updateFieldFilled); }, 100);
  setTimeout(function () { inputs.forEach(updateFieldFilled); }, 500);

  function hideGate() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, '1');
    } catch (e) {}
    overlay.setAttribute('hidden', '');
    document.body.style.overflow = '';
    if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
    try {
      window.dispatchEvent(new CustomEvent('gradzilla-gate-complete'));
    } catch (e) {}
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorEl.textContent = '';
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;

    var inviteCodeFromStorage = '';
    try {
      if (typeof sessionStorage !== 'undefined') inviteCodeFromStorage = sessionStorage.getItem(INVITE_CODES_KEY) || '';
    } catch (ignored) {}
    if (!inviteCodeFromStorage) {
      var parsedCode = parseInviteFromUrl();
      if (parsedCode) inviteCodeFromStorage = parsedCode;
      else {
        try {
          if (typeof sessionStorage !== 'undefined') inviteCodeFromStorage = sessionStorage.getItem(INVITE_CODES_KEY) || '';
        } catch (ignored) {}
      }
    }

    var allowNotifsEl = document.getElementById('gradzilla-allow-notifications');
    var allowNotifications = allowNotifsEl ? !!allowNotifsEl.checked : true;
    var payload = {
      firstName: (document.getElementById('gradzilla-first').value || '').trim(),
      lastName: (document.getElementById('gradzilla-last').value || '').trim(),
      phone: (document.getElementById('gradzilla-phone').value || '').trim(),
      email: (document.getElementById('gradzilla-email').value || '').trim(),
      inviteCode: inviteCodeFromStorage,
      allowNotifications: allowNotifications,
    };

    if (!payload.firstName || !payload.lastName || !payload.phone || !payload.email) {
      errorEl.textContent = 'Please fill in all fields.';
      btn.disabled = false;
      return;
    }

    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        var contentType = res.headers.get('Content-Type') || '';
        var isJson = contentType.indexOf('application/json') !== -1;
        if (res.ok) {
          if (isJson) {
            return res.json().then(function (data) {
              if (data && data.ok) {
                try {
                  if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('gradzilla_user_phone', payload.phone);
                    if (data.userId) localStorage.setItem(USER_ID_KEY, data.userId);
                    var invites = (data.invites != null) ? data.invites : parseInviteCode(inviteCodeFromStorage);
                    localStorage.setItem(USER_INVITES_KEY, JSON.stringify(invites));
                  }
                } catch (e) {}
                recordPageUnlock(data.userId || null, payload.phone);
                hideGate();
                if (payload.allowNotifications && data.userId && ('Notification' in window) && ('serviceWorker' in navigator) && ('PushManager' in window)) {
                  subscribeAndSendWelcome(API_BASE, data.userId, payload.email);
                }
              } else {
                errorEl.textContent = (data && data.error) || 'Something went wrong. Try again.';
              }
            }).catch(function () {
              try {
                if (typeof localStorage !== 'undefined') localStorage.setItem('gradzilla_user_phone', payload.phone);
              } catch (e) {}
              hideGate();
            });
          } else {
            try {
              if (typeof localStorage !== 'undefined') localStorage.setItem('gradzilla_user_phone', payload.phone);
            } catch (e) {}
            hideGate();
          }
          return;
        }
        if (isJson) {
          return res.json().then(function (data) {
            errorEl.textContent = (data && data.error) || 'Something went wrong. Try again.';
          }).catch(function () {
            errorEl.textContent = 'Something went wrong. Try again.';
          });
        }
        errorEl.textContent = 'Something went wrong. Try again.';
      })
      .catch(function () {
        errorEl.textContent = 'Network error. Check your connection and try again.';
      })
      .finally(function () {
        btn.disabled = false;
      });
  });
})();
