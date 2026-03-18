(function () {
  var USER_ID_KEY = 'gradzilla_user_id';
  var INVITE_CODES_KEY = 'gradzilla_invite_codes';
  var USER_INVITES_KEY = 'gradzilla_user_invites';

  function getApiBase() {
    return window.gradzillaAuth ? window.gradzillaAuth.getApiBase() : '';
  }

  function runWhenReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  function parseInviteFromUrl() {
    var pathname = typeof window.location !== 'undefined' && window.location.pathname ? window.location.pathname : '';
    var match = pathname.match(/^\/invite\/([a-zA-Z0-9\-]+)/);
    if (match && match[1]) {
      try {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(INVITE_CODES_KEY, match[1]);
        return match[1];
      } catch (e) {}
    }
    return null;
  }

  function showOverlay() {
    var overlay = document.getElementById('gradzilla-gate-overlay');
    if (overlay) {
      overlay.removeAttribute('hidden');
      document.body.style.overflow = 'hidden';
    }
  }

  function hideGate() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem('gradzilla_contact_done', '1');
    } catch (e) {}
    var overlay = document.getElementById('gradzilla-gate-overlay');
    if (overlay) {
      overlay.setAttribute('hidden', '');
      document.body.style.overflow = '';
    }
    // Refresh user from API to avoid stale localStorage user (e.g. admin from a prior session)
    try {
      if (window.gradzillaAuth && window.gradzillaAuth.fetchMe) {
        window.gradzillaAuth.fetchMe().then(function () {
          if (window.gradzillaAuth && window.gradzillaAuth.updatePeopleNavVisibility) window.gradzillaAuth.updatePeopleNavVisibility();
        });
      } else if (window.gradzillaAuth && window.gradzillaAuth.updatePeopleNavVisibility) {
        window.gradzillaAuth.updatePeopleNavVisibility();
      }
    } catch (e) {}
    if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
    try {
      window.dispatchEvent(new CustomEvent('gradzilla-gate-complete'));
    } catch (e) {}
  }

  function setView(view) {
    var loginPanel = document.getElementById('gradzilla-auth-login');
    var signupPanel = document.getElementById('gradzilla-auth-signup');
    var signupSuccessPanel = document.getElementById('gradzilla-signup-success');
    var setPasswordPanel = document.getElementById('gradzilla-auth-set-password');
    var forgotPanel = document.getElementById('gradzilla-auth-forgot');
    if (loginPanel) loginPanel.hidden = view !== 'login';
    if (signupPanel) signupPanel.hidden = view !== 'signup';
    if (signupSuccessPanel) signupSuccessPanel.hidden = view !== 'signup-success';
    if (setPasswordPanel) setPasswordPanel.hidden = view !== 'set-password';
    if (forgotPanel) forgotPanel.hidden = view !== 'forgot';
  }

  function init() {
    if (!window.gradzillaAuth) return;
    parseInviteFromUrl();
    var token = window.gradzillaAuth.getToken();
    if (!token) {
      showAuthOverlay();
      return;
    }
    window.gradzillaAuth.fetchMe().then(function (user) {
      if (user) {
        hideGate();
      } else {
        window.gradzillaAuth.clearToken();
        showAuthOverlay();
      }
    }).catch(function () {
      window.gradzillaAuth.clearToken();
      showAuthOverlay();
    });
  }

  function showAuthOverlay() {
    var overlay = document.createElement('div');
    overlay.id = 'gradzilla-gate-overlay';
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.className = 'gradzilla-auth-overlay';
    overlay.innerHTML =
      '<div id="gradzilla-gate-box" class="gradzilla-auth-box">' +
        '<h2 id="gradzilla-gate-title" class="gradzilla-auth-title">Welcome to Ananda\'s Gradzilla Palooza</h2>' +
        '<p class="gradzilla-auth-subtitle">Log in or create an account to continue.</p>' +
        '<p class="gradzilla-auth-privacy">I made this site myself. Your data is protected.</p>' +
        '<div id="gradzilla-auth-login" class="gradzilla-auth-panel">' +
          '<form id="gradzilla-login-form" class="gradzilla-auth-form">' +
            '<label for="gradzilla-login-email">Email</label>' +
            '<input type="email" id="gradzilla-login-email" required autocomplete="username" placeholder="you@email.com" />' +
            '<label for="gradzilla-login-password">Password (or 10-digit phone number)</label>' +
            '<input type="text" id="gradzilla-login-password" required autocomplete="current-password" placeholder="Your password or 10-digit phone" />' +
            '<button type="submit">Log in</button>' +
            '<p id="gradzilla-login-error" class="gradzilla-auth-error" role="alert"></p>' +
            '<p class="gradzilla-auth-switch">Don\'t have an account? <button type="button" id="gradzilla-show-signup">Create account</button></p>' +
            '<p class="gradzilla-auth-forgot-wrap"><button type="button" id="gradzilla-show-forgot" class="gradzilla-auth-forgot-link">Forgot email or password?</button></p>' +
          '</form>' +
        '</div>' +
        '<div id="gradzilla-auth-signup" class="gradzilla-auth-panel" hidden>' +
          '<form id="gradzilla-signup-form" class="gradzilla-auth-form">' +
            '<label for="gradzilla-signup-first">First name</label>' +
            '<input type="text" id="gradzilla-signup-first" required autocomplete="given-name" />' +
            '<label for="gradzilla-signup-last">Last name</label>' +
            '<input type="text" id="gradzilla-signup-last" required autocomplete="family-name" />' +
            '<label for="gradzilla-signup-email">Email</label>' +
            '<input type="email" id="gradzilla-signup-email" required autocomplete="email" />' +
            '<label for="gradzilla-signup-phone">Phone number</label>' +
            '<input type="tel" id="gradzilla-signup-phone" required autocomplete="tel" placeholder="10 digits, no spaces or country code" />' +
            '<p class="gradzilla-auth-hint">10 digits only, no spaces or country code.</p>' +
            '<label class="gradzilla-auth-consent">' +
              '<input type="checkbox" id="gradzilla-signup-consent" required /> ' +
              'I consent to sharing my info with Ananda and receiving update communications.' +
            '</label>' +
            '<button type="submit">Create account</button>' +
            '<p id="gradzilla-signup-error" class="gradzilla-auth-error" role="alert"></p>' +
            '<p class="gradzilla-auth-switch">Already have an account? <button type="button" id="gradzilla-show-login">Log in</button></p>' +
          '</form>' +
        '</div>' +
        '<div id="gradzilla-signup-success" class="gradzilla-auth-panel" hidden>' +
          '<div class="gradzilla-signup-success-box">' +
            '<h3 class="gradzilla-signup-success-title">Account created</h3>' +
            '<p class="gradzilla-signup-success-message">Your username is your first name, all lowercase.</p>' +
            '<p class="gradzilla-signup-success-message">Your password is your phone number: 10 digits, no spaces, no country code.</p>' +
            '<p class="gradzilla-signup-success-note">Use these to log in next time.</p>' +
            '<button type="button" id="gradzilla-signup-success-continue" class="gradzilla-auth-btn">Continue</button>' +
          '</div>' +
        '</div>' +
        '<div id="gradzilla-auth-set-password" class="gradzilla-auth-panel" hidden>' +
          '<form id="gradzilla-set-password-form" class="gradzilla-auth-form">' +
            '<p class="gradzilla-auth-message">Set a password for your account.</p>' +
            '<label for="gradzilla-set-email">Email</label>' +
            '<input type="email" id="gradzilla-set-email" readonly />' +
            '<label for="gradzilla-set-new-password">New password (min 6 characters)</label>' +
            '<input type="password" id="gradzilla-set-new-password" required minlength="6" autocomplete="new-password" />' +
            '<label for="gradzilla-set-confirm">Confirm password</label>' +
            '<input type="password" id="gradzilla-set-confirm" required autocomplete="new-password" />' +
            '<button type="submit">Set password</button>' +
            '<p id="gradzilla-set-password-error" class="gradzilla-auth-error" role="alert"></p>' +
          '</form>' +
        '</div>' +
        '<div id="gradzilla-auth-forgot" class="gradzilla-auth-panel" hidden>' +
          '<div class="gradzilla-auth-forgot-content">' +
            '<p class="gradzilla-auth-message">Don\'t know your email or password? Enter your name and phone number below and Ananda will contact you to troubleshoot.</p>' +
            '<form id="gradzilla-forgot-form" class="gradzilla-auth-form">' +
              '<label for="gradzilla-forgot-name">Your name</label>' +
              '<input type="text" id="gradzilla-forgot-name" required autocomplete="name" placeholder="First and last name" />' +
              '<label for="gradzilla-forgot-phone">Phone number</label>' +
              '<input type="tel" id="gradzilla-forgot-phone" required placeholder="10 digits, no spaces or country code" />' +
              '<button type="submit">Submit</button>' +
              '<p id="gradzilla-forgot-error" class="gradzilla-auth-error" role="alert"></p>' +
              '<p id="gradzilla-forgot-success" class="gradzilla-auth-success" role="status" style="display:none"></p>' +
            '</form>' +
            '<p class="gradzilla-auth-switch"><button type="button" id="gradzilla-forgot-back">Back to log in</button></p>' +
          '</div>' +
        '</div>' +
      '</div>';

    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/gate.css';
    document.head.appendChild(link);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    document.getElementById('gradzilla-show-signup').addEventListener('click', function () { setView('signup'); });
    document.getElementById('gradzilla-show-login').addEventListener('click', function () { setView('login'); });
    var showForgotBtn = document.getElementById('gradzilla-show-forgot');
    if (showForgotBtn) showForgotBtn.addEventListener('click', function () { setView('forgot'); });
    var forgotBackBtn = document.getElementById('gradzilla-forgot-back');
    if (forgotBackBtn) forgotBackBtn.addEventListener('click', function () { setView('login'); });
    var continueBtn = document.getElementById('gradzilla-signup-success-continue');
    if (continueBtn) continueBtn.addEventListener('click', function () { hideGate(); });

    document.getElementById('gradzilla-login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = document.getElementById('gradzilla-login-error');
      errEl.textContent = '';
      var firstField = (document.getElementById('gradzilla-login-email').value || '').trim();
      var password = (document.getElementById('gradzilla-login-password').value || '').trim();
      var btn = this.querySelector('button[type="submit"]');
      btn.disabled = true;
      var body = { password: password };
      if (firstField.indexOf('@') !== -1) {
        body.email = firstField.toLowerCase();
      } else {
        body.username = firstField.toLowerCase();
      }
      fetch(getApiBase() + '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.ok && data.token) {
            window.gradzillaAuth.setToken(data.token);
            window.gradzillaAuth.setUser(data.user);
            try {
              if (data.user && data.user._id) localStorage.setItem(USER_ID_KEY, data.user._id);
              if (data.user && data.user.phone) localStorage.setItem('gradzilla_user_phone', data.user.phone);
            } catch (x) {}
            hideGate();
            return;
          }
          if (data.needsPassword && data.email) {
            document.getElementById('gradzilla-set-email').value = data.email;
            setView('set-password');
            return;
          }
          errEl.textContent = (data && data.error) || 'Invalid email or password.';
        })
        .catch(function () { errEl.textContent = 'Network error. Try again.'; })
        .finally(function () { btn.disabled = false; });
    });

    document.getElementById('gradzilla-signup-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = document.getElementById('gradzilla-signup-error');
      errEl.textContent = '';
      var phoneRaw = (document.getElementById('gradzilla-signup-phone').value || '').trim();
      var phoneDigits = phoneRaw.replace(/\D/g, '');
      if (phoneDigits.length < 10) {
        errEl.textContent = 'Phone must be 10 digits. Use only numbers, no spaces or country code.';
        return;
      }
      var consentEl = document.getElementById('gradzilla-signup-consent');
      if (!consentEl || !consentEl.checked) {
        errEl.textContent = 'Please confirm consent to continue.';
        return;
      }
      var inviteCode = '';
      try { inviteCode = sessionStorage.getItem(INVITE_CODES_KEY) || ''; } catch (x) {}
      var payload = {
        firstName: (document.getElementById('gradzilla-signup-first').value || '').trim(),
        lastName: (document.getElementById('gradzilla-signup-last').value || '').trim(),
        email: (document.getElementById('gradzilla-signup-email').value || '').trim().toLowerCase(),
        phone: phoneRaw,
        inviteCode: inviteCode,
      };
      if (!payload.firstName || !payload.lastName || !payload.email || !payload.phone) {
        errEl.textContent = 'Fill in first name, last name, email, and phone.';
        return;
      }
      var btn = this.querySelector('button[type="submit"]');
      btn.disabled = true;
      fetch(getApiBase() + '/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.ok && data.token) {
            window.gradzillaAuth.setToken(data.token);
            window.gradzillaAuth.setUser(data.user);
            try {
              if (payload.phone) localStorage.setItem('gradzilla_user_phone', payload.phone);
              if (data.user && data.user._id) localStorage.setItem(USER_ID_KEY, data.user._id);
            } catch (x) {}
            setView('signup-success');
            return;
          }
          errEl.textContent = (data && data.error) || 'Could not create account.';
        })
        .catch(function () { errEl.textContent = 'Network error. Try again.'; })
        .finally(function () { btn.disabled = false; });
    });

    document.getElementById('gradzilla-forgot-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = document.getElementById('gradzilla-forgot-error');
      var successEl = document.getElementById('gradzilla-forgot-success');
      var nameEl = document.getElementById('gradzilla-forgot-name');
      var phoneEl = document.getElementById('gradzilla-forgot-phone');
      if (errEl) errEl.textContent = '';
      if (successEl) { successEl.style.display = 'none'; successEl.textContent = ''; }
      var nameStr = (nameEl && nameEl.value) ? nameEl.value.trim() : '';
      var phoneStr = (phoneEl && phoneEl.value) ? phoneEl.value.replace(/\D/g, '') : '';
      if (!nameStr) {
        if (errEl) errEl.textContent = 'Please enter your name.';
        return;
      }
      if (phoneStr.length < 10) {
        if (errEl) errEl.textContent = 'Please enter a valid phone number (at least 10 digits).';
        return;
      }
      var btn = this.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      fetch(getApiBase() + '/api/record-forgot-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameStr, phone: phoneStr }),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && data.ok) {
            if (successEl) {
              successEl.textContent = data.message || 'Thank you. Ananda will contact you to troubleshoot.';
              successEl.style.display = 'block';
            }
            if (nameEl) nameEl.value = '';
            if (phoneEl) phoneEl.value = '';
          } else {
            if (errEl) errEl.textContent = (data && data.error) || 'Something went wrong. Try again.';
          }
        })
        .catch(function () {
          if (errEl) errEl.textContent = 'Network error. Try again.';
        })
        .finally(function () { if (btn) btn.disabled = false; });
    });

    document.getElementById('gradzilla-set-password-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = document.getElementById('gradzilla-set-password-error');
      errEl.textContent = '';
      var email = (document.getElementById('gradzilla-set-email').value || '').trim();
      var newPass = document.getElementById('gradzilla-set-new-password').value;
      var confirm = document.getElementById('gradzilla-set-confirm').value;
      if (newPass.length < 6) {
        errEl.textContent = 'Password must be at least 6 characters.';
        return;
      }
      if (newPass !== confirm) {
        errEl.textContent = 'Passwords do not match.';
        return;
      }
      var btn = this.querySelector('button[type="submit"]');
      btn.disabled = true;
      fetch(getApiBase() + '/api/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, newPassword: newPass }),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.ok && data.token) {
            window.gradzillaAuth.setToken(data.token);
            window.gradzillaAuth.setUser(data.user);
            try {
              if (data.user && data.user._id) localStorage.setItem(USER_ID_KEY, data.user._id);
              if (data.user && data.user.phone) localStorage.setItem('gradzilla_user_phone', data.user.phone);
            } catch (x) {}
            hideGate();
            return;
          }
          errEl.textContent = (data && data.error) || 'Could not set password.';
        })
        .catch(function () { errEl.textContent = 'Network error. Try again.'; })
        .finally(function () { btn.disabled = false; });
    });
  }

  runWhenReady(function () {
    if (!window.gradzillaAuth) {
      var s = document.createElement('script');
      s.src = '/auth.js';
      s.onload = init;
      document.head.appendChild(s);
    } else {
      init();
    }
  });
})();
