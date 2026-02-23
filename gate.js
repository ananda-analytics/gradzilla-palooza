(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var INVITE_CODES_KEY = 'gradzilla_invite_codes';
  var USER_INVITES_KEY = 'gradzilla_user_invites';
  // Node.js backend: set via Netlify env GRADZILLA_API_URL (injected at build), or same-origin
  var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
  var API_BASE = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  var API_URL = API_BASE + '/api/register';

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

  // Parse invite link AFTER page loads
  function parseInviteFromUrl() {
    if (typeof window !== 'undefined' && window.location && window.location.pathname) {
      var pathname = window.location.pathname;
      var match = pathname.match(/^\/invite\/([a-zA-Z0-9\-]+)/);
      if (match && match[1]) {
        var codeString = match[1];
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(INVITE_CODES_KEY, codeString);
            console.log('Invite code stored:', codeString);
          }
        } catch (e) {}
        return true;
      }
    }
    return false;
  }

  // Run when the page loads
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', parseInviteFromUrl);
  } else {
    parseInviteFromUrl();
  }

  // Parse invite code first, even if gate is already completed
  parseInviteFromUrl();

  if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1') {
    // Still need to make sure we have invite codes in storage
    // If not, try to parse from URL again
    try {
      if (typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(INVITE_CODES_KEY)) {
        parseInviteFromUrl();
      }
    } catch (e) {}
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
      '<p>Sign in so that Ananda can keep you updated about all the exciting festivities ahead.<br /><br />Note, your data is protected and will not be used for any exploitative purposes. Ananda literally built this website herself 🦥.</p>' +
      '<form id="gradzilla-gate-form" novalidate>' +
        '<label for="gradzilla-first">First name</label>' +
        '<input type="text" id="gradzilla-first" name="firstName" required autocomplete="given-name" />' +
        '<label for="gradzilla-last">Last name</label>' +
        '<input type="text" id="gradzilla-last" name="lastName" required autocomplete="family-name" />' +
        '<label for="gradzilla-phone">Phone number</label>' +
        '<input type="tel" id="gradzilla-phone" name="phone" required autocomplete="tel" />' +
        '<label for="gradzilla-email">Email address</label>' +
        '<input type="email" id="gradzilla-email" name="email" required autocomplete="email" />' +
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
    if ((input.value || '').trim().length > 0) {
      input.classList.add('gate-field-filled');
    } else {
      input.classList.remove('gate-field-filled');
    }
  }
  var inputs = form.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"]');
  inputs.forEach(function (input) {
    input.addEventListener('input', function () { updateFieldFilled(input); });
    input.addEventListener('change', function () { updateFieldFilled(input); });
    updateFieldFilled(input);
  });
  setTimeout(function () {
    inputs.forEach(function (input) { updateFieldFilled(input); });
  }, 100);
  setTimeout(function () {
    inputs.forEach(function (input) { updateFieldFilled(input); });
  }, 500);

  function hideGate() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, '1');
    }
    overlay.setAttribute('hidden', '');
    document.body.style.overflow = '';
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorEl.textContent = '';
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;

    var inviteCodeFromStorage = '';
    try {
      if (typeof sessionStorage !== 'undefined') {
        inviteCodeFromStorage = sessionStorage.getItem(INVITE_CODES_KEY) || '';
      }
    } catch (ignored) {}
    // If no invite code in sessionStorage, try parsing from URL again
    if (!inviteCodeFromStorage) {
      parseInviteFromUrl();
      try {
        inviteCodeFromStorage = sessionStorage.getItem(INVITE_CODES_KEY) || '';
      } catch (ignored) {}
    }
    var payload = {
      firstName: (document.getElementById('gradzilla-first').value || '').trim(),
      lastName: (document.getElementById('gradzilla-last').value || '').trim(),
      phone: (document.getElementById('gradzilla-phone').value || '').trim(),
      email: (document.getElementById('gradzilla-email').value || '').trim(),
      inviteCode: inviteCodeFromStorage,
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
        return res.json()
          .then(function (data) {
            if (res.ok && data && data.ok) {
              var invites = (data && data.invites) || parseInviteCode(inviteCodeFromStorage);
              if (typeof localStorage !== 'undefined') {
                try {
                  localStorage.setItem(USER_INVITES_KEY, JSON.stringify(invites));
                } catch (ignored) {}
              }
              hideGate();
              showWelcomeModal(payload.firstName, invites);
            } else {
              errorEl.textContent = (data && data.error) || 'Something went wrong. Try again.';
            }
          })
          .catch(function () {
            errorEl.textContent = 'Something went wrong. Try again.';
          });
      })
      .catch(function () {
        errorEl.textContent = 'Network error. Check your connection and try again.';
      })
      .finally(function () {
        btn.disabled = false;
      });
  });

  var EVENT_LABELS = [
    { key: 'invitedToBirthday', text: '24th Birthday Party on Apr 18, 2026' },
    { key: 'invitedToBoston', text: 'Grad Week in Boston from Apr 26 to May 1, 2026' },
    { key: 'invitedToNY', text: 'Grad Party in NY on May 31, 2026' },
    { key: 'invitedToJamaica', text: 'Grad Party in Jamaica on Jun 19, 2026' },
    { key: 'invitedToZanzibar', text: 'Grad Trip to Zanzibar in Summer 2026' },
    { key: 'invitedToInauguration', text: 'Inauguration in NYC in Summer 2026' },
  ];

  function showWelcomeModal(firstName, invites) {
    var list = EVENT_LABELS.filter(function (item) {
      return invites && invites[item.key];
    }).map(function (item) {
      return '<li>' + item.text + '</li>';
    }).join('');
    var modal = document.createElement('div');
    modal.id = 'gradzilla-welcome-modal';
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('role', 'dialog');
    modal.innerHTML =
      '<div class="gradzilla-welcome-box">' +
        '<h2>Hey ' + (firstName ? firstName.replace(/</g, '&lt;') : '') + ', Ananda has invited you to celebrate with her for her</h2>' +
        '<ul>' + list + '</ul>' +
        '<p>Continue to the site to learn more!</p>' +
        '<button type="button" id="gradzilla-welcome-continue">Continue</button>' +
      '</div>';
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    var continueBtn = document.getElementById('gradzilla-welcome-continue');
    function closeModal() {
      if (modal.parentNode) modal.parentNode.removeChild(modal);
      document.body.style.overflow = '';
    }
    continueBtn.addEventListener('click', closeModal);
  }
})();
