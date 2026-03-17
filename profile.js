(function () {
  var EVENT_LABELS = {
    invitedToBirthday: '24th Birthday Party',
    invitedToBoston: 'Gradweek in Boston',
    invitedToNY: 'Grad Party in NY',
    invitedToJamaica: 'Grad Party in Jamaica',
    invitedToZanzibar: 'Grad Trip to Zanzibar',
    invitedToInauguration: 'Inauguration in NYC',
  };
  var EVENT_KEYS = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
  var RSVP_LINKS = {
    invitedToBirthday: 'birthday-party.html',
    invitedToBoston: 'gradweek-boston.html',
    invitedToNY: 'ny-grad-party.html',
    invitedToJamaica: 'ja-grad-party.html',
    invitedToZanzibar: 'grad-trip-zanzibar.html',
    invitedToInauguration: 'inauguration.html',
  };

  function getApiBase() {
    return window.gradzillaAuth ? window.gradzillaAuth.getApiBase() : '';
  }
  function getAuthHeaders() {
    return window.gradzillaAuth ? window.gradzillaAuth.getAuthHeaders() : { 'Content-Type': 'application/json' };
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function showProfile() {
    var loading = document.getElementById('profile-loading');
    var wrap = document.getElementById('profile-form-wrap');
    if (loading) loading.hidden = true;
    if (wrap) wrap.hidden = false;
  }

  function showError(msg) {
    var loading = document.getElementById('profile-loading');
    if (loading) {
      loading.textContent = msg || 'Something went wrong.';
      loading.hidden = false;
    }
    var wrap = document.getElementById('profile-form-wrap');
    if (wrap) wrap.hidden = true;
  }

  function renderEvents(user) {
    var list = document.getElementById('profile-events-list');
    if (!list) return;
    list.innerHTML = '';
    EVENT_KEYS.forEach(function (key) {
      var label = EVENT_LABELS[key] || key;
      var invited = !!user[key];
      var card = document.createElement('div');
      card.className = 'profile-event-card';
      var status = invited ? '<span class="profile-event-badge profile-event-invited">Invited</span>' : '<span class="profile-event-badge profile-event-not-invited">Not invited</span>';
      var btn = '';
      if (invited) {
        var href = RSVP_LINKS[key] || '#';
        btn = '<a href="' + escapeHtml(href) + '" class="profile-event-btn profile-event-rsvp">RSVP</a>';
      } else {
        btn = '<button type="button" class="profile-event-btn profile-event-request" data-event="' + escapeHtml(key) + '">Request invitation</button>';
      }
      card.innerHTML = '<div class="profile-event-header">' + status + '<span class="profile-event-name">' + escapeHtml(label) + '</span></div><div class="profile-event-action">' + btn + '</div>';
      list.appendChild(card);
      var reqBtn = card.querySelector('.profile-event-request');
      if (reqBtn) {
        reqBtn.addEventListener('click', function () {
          var ev = this.getAttribute('data-event');
          fetch(getApiBase() + '/api/request-invitation', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ eventKey: ev }),
          })
            .then(function (r) { return r.json(); })
            .then(function (data) {
              if (data && data.ok) {
                this.textContent = 'Request sent';
                this.disabled = true;
              }
            }.bind(this))
            .catch(function () {});
        });
      }
    });
  }

  function loadProfile() {
    if (!window.gradzillaAuth || !window.gradzillaAuth.getToken()) {
      document.getElementById('profile-loading').textContent = 'Please log in to view your profile.';
      document.getElementById('profile-loading').hidden = false;
      return;
    }
    document.getElementById('profile-loading').textContent = 'Loading…';
    fetch(getApiBase() + '/api/me', { headers: getAuthHeaders() })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok || !data.user) {
          showError('Please log in.');
          return;
        }
        var u = data.user;
        document.getElementById('profile-first').value = (u.firstName || '').trim();
        document.getElementById('profile-last').value = (u.lastName || '').trim();
        document.getElementById('profile-fun').value = (u.funName || '').trim();
        document.getElementById('profile-photo-url').value = (u.profilePictureUrl || '').trim();
        var preview = document.getElementById('profile-photo-preview');
        if (preview) {
          if (u.profilePictureUrl) {
            preview.innerHTML = '<img src="' + escapeHtml(u.profilePictureUrl) + '" alt="Profile" />';
          } else {
            var initial = ((u.firstName || '').charAt(0) + (u.lastName || '').charAt(0)).toUpperCase() || '?';
            preview.innerHTML = '<span class="profile-photo-initial">' + escapeHtml(initial) + '</span>';
          }
        }
        renderEvents(u);
        showProfile();
      })
      .catch(function () {
        showError('Could not load profile.');
      });
  }

  function setupPhotoPreview() {
    var input = document.getElementById('profile-photo-url');
    var preview = document.getElementById('profile-photo-preview');
    if (!input || !preview) return;
    input.addEventListener('input', function () {
      var url = (this.value || '').trim();
      if (url) {
        preview.innerHTML = '<img src="' + escapeHtml(url) + '" alt="Profile" onerror="this.parentElement.innerHTML=\'<span class=profile-photo-initial>?</span>\'" />';
      } else {
        var first = (document.getElementById('profile-first').value || '').trim().charAt(0);
        var last = (document.getElementById('profile-last').value || '').trim().charAt(0);
        var initial = (first + last).toUpperCase() || '?';
        preview.innerHTML = '<span class="profile-photo-initial">' + escapeHtml(initial) + '</span>';
      }
    });
  }

  function saveProfile() {
    var first = (document.getElementById('profile-first').value || '').trim();
    var last = (document.getElementById('profile-last').value || '').trim();
    var funName = (document.getElementById('profile-fun').value || '').trim();
    var profilePictureUrl = (document.getElementById('profile-photo-url').value || '').trim();
    var btn = document.getElementById('profile-save');
    if (btn) btn.disabled = true;
    fetch(getApiBase() + '/api/me', {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ firstName: first, lastName: last, funName: funName || null, profilePictureUrl: profilePictureUrl || null }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.user) {
          window.gradzillaAuth.setUser(data.user);
        }
      })
      .catch(function () {})
      .finally(function () {
        if (btn) btn.disabled = false;
      });
  }

  function logout() {
    if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
    window.location.href = 'index.html';
  }

  function init() {
    setupPhotoPreview();
    document.getElementById('profile-save').addEventListener('click', saveProfile);
    document.getElementById('profile-logout').addEventListener('click', logout);
    loadProfile();
    window.addEventListener('gradzilla-gate-complete', loadProfile);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
