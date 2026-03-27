(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  var PAGE_ACCESS_PREFIX = 'gradzilla_page_';
  var USER_PHONE_KEY = 'gradzilla_user_phone';

  var PROTECTED_PAGE_IDS = [
    'grad-trip-zanzibar.html', 'inauguration.html',
    'grad-trip.html', 'people.html',
  ];

  var EVENT_PAGE_KEYS = {
    'grad-trip-zanzibar.html': 'invitedToZanzibar',
    'inauguration.html': 'invitedToInauguration',
  };

  function getPageFromPath() {
    var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
    var pathNormalized = path.replace(/\/$/, '') || '/';
    var page = pathNormalized.split('/').pop() || '';
    if (page === '' || page === '/') page = 'index.html';
    var pageKey = (page.indexOf('.html') !== -1) ? page : page + '.html';
    return { page: page, pageKey: pageKey };
  }

  function hasPageAccess(pageKey) {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(PAGE_ACCESS_PREFIX + pageKey) === '1';
    } catch (e) {
      return false;
    }
  }

  var USER_ID_KEY = 'gradzilla_user_id';

  function setPageAccess(pageKey) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PAGE_ACCESS_PREFIX + pageKey, '1');
      }
    } catch (e) {}
  }

  function dispatchPageAccessible() {
    try {
      var url = typeof window !== 'undefined' && window.location && window.location.href ? window.location.href : '';
      window.dispatchEvent(new CustomEvent('gradzilla-page-accessible', { detail: { url: url } }));
    } catch (e) {}
  }

  function recordPageUnlock(pageKey) {
    try {
      var userId = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_ID_KEY) : '';
      var phone = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_PHONE_KEY) : '';
      if (!userId && !phone) return;
      var base = getApiBase();
      var body = { pageId: pageKey };
      if (userId) body.userId = userId;
      else body.phone = phone;
      fetch(base + '/api/record-page-unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(function () {});
    } catch (e) {}
  }

  function recordNoPasswordClick(pageKey) {
    try {
      var base = getApiBase();
      var body = { pageId: pageKey };
      var userId = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_ID_KEY) : '';
      var phone = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_PHONE_KEY) : '';
      if (userId) body.userId = userId;
      else if (phone) body.phone = phone;
      fetch(base + '/api/record-no-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(function () {});
    } catch (e) {}
  }

  function checkInvited(pageKey) {
    var inviteKey = EVENT_PAGE_KEYS[pageKey];
    if (!inviteKey) return Promise.resolve(null);
    var phone;
    try {
      phone = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_PHONE_KEY) : '';
    } catch (e) {
      return Promise.resolve(false);
    }
    if (!phone) return Promise.resolve(false);
    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
    var API_BASE = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
    return fetch(API_BASE + '/api/check-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phone }),
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data && data.hasAccess && data.permissions) {
          return data.permissions[inviteKey] === true;
        }
        return false;
      })
      .catch(function () { return false; });
  }

  function revealContent() {
    try {
      if (document.body && document.body.classList) {
        document.body.classList.remove('gradzilla-content-hidden');
      }
    } catch (e) {}
  }

  function showNoAccessMessage() {
    revealContent();
    var main = document.querySelector('main');
    if (main) {
      main.innerHTML =
        '<div class="gradzilla-access-block">' +
          '<div class="gradzilla-access-box">' +
            '<p class="gradzilla-access-msg">You don\'t have access to this event</p>' +
            '<button type="button" onclick="window.location.href=\'/\'">Go Home</button>' +
          '</div>' +
        '</div>';
    }
  }

  function getApiBase() {
    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
    return (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  }

  function hasStoredAuthToken() {
    try {
      return typeof localStorage !== 'undefined' && !!localStorage.getItem('gradzilla_token');
    } catch (e) {
      return false;
    }
  }

  function markGateComplete() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, '1');
    } catch (e) {}
  }

  function showPasswordModal(pageKey) {
    var existing = document.getElementById('gradzilla-password-overlay');
    if (existing) existing.remove();

    var uid = 'gradzilla-pw-' + Date.now();
    var overlay = document.createElement('div');
    overlay.id = 'gradzilla-password-overlay';
    overlay.className = 'gradzilla-password-overlay';
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.innerHTML =
      '<div class="gradzilla-access-box gradzilla-password-box">' +
        '<button type="button" class="gradzilla-password-close" aria-label="Close">×</button>' +
        '<p class="gradzilla-access-msg gradzilla-password-msg">This page is locked. Enter the password to continue.</p>' +
        '<p id="' + uid + '-wrong" class="gradzilla-password-wrong" role="alert" style="display:none">Wrong password. Try again.</p>' +
        '<input type="password" id="' + uid + '-input" placeholder="Password" autocomplete="off" />' +
        '<label class="gradzilla-show-password"><input type="checkbox" id="' + uid + '-show" /> Show password</label>' +
        '<button type="button" id="' + uid + '-unlock">Unlock</button>' +
        '<button type="button" id="' + uid + '-no-pw" class="gradzilla-no-password-btn">I don\'t know the password</button>' +
      '</div>';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    function closeAndGoHome() {
      overlay.remove();
      document.body.style.overflow = '';
      var homeUrl = window.location.origin + '/';
      var main = document.querySelector('main');
      var footer = document.querySelector('.site-footer');
      if (main && footer) {
        fetch(homeUrl, { headers: { 'Accept': 'text/html' } })
          .then(function (res) { return res.text(); })
          .then(function (html) {
            var parser = new DOMParser();
            var doc = parser.parseFromString(html, 'text/html');
            var newTitle = doc.querySelector('title');
            var newMain = doc.querySelector('main');
            var newFooter = doc.querySelector('.site-footer');
            if (newTitle && newTitle.textContent) document.title = newTitle.textContent;
            if (newMain) main.innerHTML = newMain.innerHTML;
            if (newFooter) footer.innerHTML = newFooter.innerHTML;
            history.pushState({ softNav: true }, '', homeUrl);
            window.scrollTo(0, 0);
            window.dispatchEvent(new CustomEvent('gradzilla-soft-nav-done', { detail: { url: homeUrl } }));
          })
          .catch(function () { window.location.href = homeUrl; });
      } else {
        window.location.href = homeUrl;
      }
    }

    var closeBtn = overlay.querySelector('.gradzilla-password-close');
    if (closeBtn) closeBtn.addEventListener('click', closeAndGoHome);

    var input = document.getElementById(uid + '-input');
    var btn = document.getElementById(uid + '-unlock');
    var wrongEl = document.getElementById(uid + '-wrong');
    var noPasswordBtn = document.getElementById(uid + '-no-pw');
    var showCheckbox = document.getElementById(uid + '-show');
    if (showCheckbox && input) {
      showCheckbox.addEventListener('change', function () {
        input.type = showCheckbox.checked ? 'text' : 'password';
      });
    }

    function submit() {
      var value = (input && input.value) ? input.value.trim() : '';
      if (!value) return;
      if (btn) btn.disabled = true;
      if (wrongEl) wrongEl.style.display = 'none';
      fetch(getApiBase() + '/api/check-page-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId: pageKey, password: value }),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) {
            setPageAccess(pageKey);
            recordPageUnlock(pageKey);
            overlay.remove();
            document.body.style.overflow = '';
            revealContent();
            dispatchPageAccessible();
          } else {
            if (wrongEl) wrongEl.style.display = '';
            if (input) input.value = '';
          }
        })
        .catch(function () {
          if (wrongEl) wrongEl.style.display = '';
          if (wrongEl) wrongEl.textContent = 'Something went wrong. Try again.';
          if (input) input.value = '';
        })
        .finally(function () {
          if (btn) btn.disabled = false;
        });
    }
    if (btn) btn.addEventListener('click', submit);
    if (noPasswordBtn) {
      noPasswordBtn.addEventListener('click', function () {
        recordNoPasswordClick(pageKey);
        var box = overlay.querySelector('.gradzilla-password-box');
        if (box) {
          box.innerHTML =
            '<p class="gradzilla-access-msg gradzilla-password-msg">Ananda has been informed that you are interested in this event and will reach out to you with the password!</p>' +
            '<button type="button" id="' + uid + '-no-pw-ok">OK</button>';
          var okBtn = document.getElementById(uid + '-no-pw-ok');
          if (okBtn) {
            okBtn.addEventListener('click', function () {
              var homeUrl = window.location.origin + '/';
              var main = document.querySelector('main');
              var footer = document.querySelector('.site-footer');
              overlay.remove();
              document.body.style.overflow = '';
              if (main && footer) {
                fetch(homeUrl, { headers: { 'Accept': 'text/html' } })
                  .then(function (res) { return res.text(); })
                  .then(function (html) {
                    var parser = new DOMParser();
                    var doc = parser.parseFromString(html, 'text/html');
                    var newTitle = doc.querySelector('title');
                    var newMain = doc.querySelector('main');
                    var newFooter = doc.querySelector('.site-footer');
                    if (newTitle && newTitle.textContent) document.title = newTitle.textContent;
                    if (newMain) main.innerHTML = newMain.innerHTML;
                    if (newFooter) footer.innerHTML = newFooter.innerHTML;
                    history.pushState({ softNav: true }, '', homeUrl);
                    window.scrollTo(0, 0);
                    window.dispatchEvent(new CustomEvent('gradzilla-soft-nav-done', { detail: { url: homeUrl } }));
                  })
                  .catch(function () {
                    window.location.href = homeUrl;
                  });
              } else {
                window.location.href = homeUrl;
              }
            });
          }
        }
      });
    }
    if (input) {
      input.focus();
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') submit();
      });
    }
  }

  function checkPageAccess() {
    var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
    var pathNormalized = path.replace(/\/$/, '') || '/';
    var page = pathNormalized.split('/').pop() || '';
    if (page === '' || page === '/') page = 'index.html';
    var pageKey = (page.indexOf('.html') !== -1) ? page : page + '.html';

    if (pageKey === 'index.html') return Promise.resolve(true);

    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        // Keep users signed in on the same device across new tabs/windows:
        // if an auth token exists, rehydrate the gate flag instead of forcing sign-in again.
        if (hasStoredAuthToken()) {
          markGateComplete();
        } else {
          window.location.href = '/';
          return Promise.resolve(false);
        }
      }
    } catch (e) {
      return Promise.resolve(false);
    }

    if (hasPageAccess(pageKey)) {
        revealContent();
        dispatchPageAccessible();
        return Promise.resolve(true);
      }
    if (pageKey === 'people.html' && hasPageAccess('logistics.html')) {
        setPageAccess(pageKey);
        revealContent();
        dispatchPageAccessible();
        return Promise.resolve(true);
      }

      var isProtectedPage = PROTECTED_PAGE_IDS.indexOf(pageKey) !== -1;

      return checkInvited(pageKey).then(function (isInvited) {
        if (isInvited === true) {
          setPageAccess(pageKey);
          recordPageUnlock(pageKey);
          revealContent();
          dispatchPageAccessible();
          return true;
        }
        if (isProtectedPage) {
          showPasswordModal(pageKey);
          return false;
        }
        if (isInvited === false) {
          showNoAccessMessage();
          return false;
        }
        revealContent();
        dispatchPageAccessible();
        return true;
      });
  }

  function runCheck() {
    checkPageAccess();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runCheck);
  } else {
    runCheck();
  }

  window.addEventListener('popstate', function () {
    setTimeout(runCheck, 50);
  });

  window.addEventListener('gradzilla-soft-nav-done', function () {
    runCheck();
  });

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (link && link.href && link.href.indexOf(window.location.origin) === 0) {
      setTimeout(runCheck, 150);
    }
  });
})();
