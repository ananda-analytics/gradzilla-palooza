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
    try {
      return window.gradzillaAuth ? window.gradzillaAuth.getAuthHeaders() : { 'Content-Type': 'application/json' };
    } catch (e) {
      return { 'Content-Type': 'application/json' };
    }
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function cameraIconSvg() {
    // Material Symbols: photo_camera_front (outlined), as inline SVG (user-provided path)
    return '' +
      '<svg class="profile-photo-camera" xmlns="http://www.w3.org/2000/svg" height="48" viewBox="0 -960 960 960" width="48" aria-hidden="true">' +
      '<path d="M320-280h320v-22q0-45-44-71.5T480-400q-72 0-116 26.5T320-302v22Zm216.5-183.5Q560-487 560-520t-23.5-56.5Q513-600 480-600t-56.5 23.5Q400-553 400-520t23.5 56.5Q447-440 480-440t56.5-23.5ZM160-120q-33 0-56.5-23.5T80-200v-480q0-33 23.5-56.5T160-760h126l74-80h240l74 80h126q33 0 56.5 23.5T880-680v480q0 33-23.5 56.5T800-120H160Zm0-80h640v-480H638l-73-80H395l-73 80H160v480Zm320-240Z"/>' +
      '</svg>';
  }

  function renderPhotoPlaceholder() {
    return '<span class="profile-photo-placeholder">' + cameraIconSvg() + '</span>';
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

  function rsvpSummaryLines(eventKey, rsvps) {
    if (!rsvps) return [];
    if (eventKey === 'invitedToBirthday') {
      var r = rsvps.birthdayRsvp;
      if (!r) return [];
      var parts = [];
      if (r.attendance) parts.push('RSVP: ' + r.attendance);
      if (r.plusOnesInterest) parts.push('Plus ones: ' + r.plusOnesInterest + (r.plusOnesCount ? ' (' + r.plusOnesCount + ')' : ''));
      return parts;
    }
    if (eventKey === 'invitedToBoston') {
      var g = rsvps.gradweekRsvp;
      if (!g) return [];
      var p = [];
      if (g.attendance) p.push('RSVP: ' + g.attendance);
      if (g.datesInterested && g.datesInterested.length) p.push('Dates: ' + g.datesInterested.join(', '));
      return p;
    }
    if (eventKey === 'invitedToNY') {
      var n = rsvps.nyGradPartyRsvp;
      if (!n) return [];
      var np = [];
      if (n.rsvpResponse) np.push('RSVP: ' + n.rsvpResponse);
      if (n.familySelection) np.push('Family: ' + n.familySelection);
      if (n.team) np.push('Team: ' + n.team);
      if (n.bringingPlusOne !== undefined) np.push('Plus one: ' + (n.bringingPlusOne ? 'Yes' : 'No'));
      if (n.bringingChild !== undefined) np.push('Child: ' + (n.bringingChild ? 'Yes' : 'No'));
      if (n.bringingPet !== undefined) np.push('Pet: ' + (n.bringingPet ? 'Yes' : 'No'));
      return np;
    }
    if (eventKey === 'invitedToJamaica') {
      var j = rsvps.jaGradPartyRsvp;
      if (!j) return [];
      var jp = [];
      if (j.attendance) jp.push('RSVP: ' + j.attendance);
      if (j.stayOvernight) jp.push('Stay overnight: ' + j.stayOvernight);
      return jp;
    }
    // Zanzibar + Inauguration RSVP details not implemented yet in backend
    return [];
  }

  function hasRsvp(eventKey, rsvps) {
    if (!rsvps) return false;
    if (eventKey === 'invitedToBirthday') return !!rsvps.birthdayRsvp;
    if (eventKey === 'invitedToBoston') return !!rsvps.gradweekRsvp;
    if (eventKey === 'invitedToNY') return !!rsvps.nyGradPartyRsvp;
    if (eventKey === 'invitedToJamaica') return !!rsvps.jaGradPartyRsvp;
    return false;
  }

  function renderEvents(user, rsvps) {
    var list = document.getElementById('profile-events-list');
    if (!list) return;
    list.innerHTML = '';
    EVENT_KEYS.forEach(function (key) {
      var label = EVENT_LABELS[key] || key;
      var invited = !!user[key];
      var card = document.createElement('div');
      card.className = 'profile-event-card';
      var rsvpLines = rsvpSummaryLines(key, rsvps);
      var rsvpState = invited ? (hasRsvp(key, rsvps) ? 'RSVPed' : 'Not RSVPed') : '—';
      var status = invited
        ? '<span class="profile-event-badge profile-event-invited">Invited</span>'
        : '<span class="profile-event-badge profile-event-not-invited">Not invited</span>';
      var sub = invited ? '<div class="profile-event-sub">' + escapeHtml(rsvpState) + '</div>' : '<div class="profile-event-sub">Not invited</div>';
      var details = '';
      if (rsvpLines.length) {
        details = '<ul class="profile-event-details">' + rsvpLines.map(function (l) { return '<li>' + escapeHtml(l) + '</li>'; }).join('') + '</ul>';
      } else if (invited) {
        details = '<div class="profile-event-details-empty">No RSVP details yet.</div>';
      }
      var btn = '';
      if (invited) {
        var href = RSVP_LINKS[key] || '#';
        btn = '<a href="' + escapeHtml(href) + '" class="profile-event-btn profile-event-rsvp">' + (hasRsvp(key, rsvps) ? 'Edit RSVP' : 'RSVP') + '</a>';
      } else {
        btn = '<button type="button" class="profile-event-btn profile-event-request" data-event="' + escapeHtml(key) + '">Show interest</button>';
      }
      card.innerHTML =
        '<div class="profile-event-header">' +
          '<div class="profile-event-header-left">' + status + '<span class="profile-event-name">' + escapeHtml(label) + '</span></div>' +
        '</div>' +
        sub +
        details +
        '<div class="profile-event-action">' + btn + '</div>';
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
    var loadingEl = document.getElementById('profile-loading');
    if (!loadingEl) return;
    if (!window.gradzillaAuth || !window.gradzillaAuth.getToken()) {
      loadingEl.textContent = 'Please log in to view your profile.';
      loadingEl.hidden = false;
      return;
    }
    loadingEl.textContent = 'Loading…';
    loadingEl.hidden = false;
    var wrap = document.getElementById('profile-form-wrap');
    if (wrap) wrap.hidden = true;
    Promise.all([
      fetch(getApiBase() + '/api/me', { headers: getAuthHeaders() }).then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        return r.json();
      }),
      fetch(getApiBase() + '/api/my-rsvps', { headers: getAuthHeaders() }).then(function (r) {
        if (r.status === 401) return Promise.reject(new Error('UNAUTHENTICATED'));
        return r.json();
      }).catch(function () { return null; }),
    ])
      .then(function (r) {
        var data = r[0];
        var rsvpsData = r[1];
        if (!data || !data.ok || !data.user) {
          showError('Please log in.');
          return;
        }
        var u = data.user;
        var firstEl = document.getElementById('profile-first');
        var lastEl = document.getElementById('profile-last');
        var emailEl = document.getElementById('profile-email');
        var phoneEl = document.getElementById('profile-phone');
        var funEl = document.getElementById('profile-fun');
        var photoEl = document.getElementById('profile-photo-url');
        if (firstEl) firstEl.value = (u.firstName || '').trim();
        if (lastEl) lastEl.value = (u.lastName || '').trim();
        if (emailEl) emailEl.value = (u.email || '').trim();
        if (phoneEl) phoneEl.value = (u.phone || '').trim();
        if (funEl) funEl.value = (u.funName || '').trim();
        if (photoEl) photoEl.value = (u.profilePictureUrl || '').trim();
        var preview = document.getElementById('profile-photo-preview');
        if (preview) {
          if (u.profilePictureUrl) {
            preview.innerHTML = '<img src="' + escapeHtml(u.profilePictureUrl) + '" alt="Profile" />';
          } else {
            preview.innerHTML = renderPhotoPlaceholder();
          }
        }
        renderEvents(u, rsvpsData && rsvpsData.ok ? rsvpsData.rsvps : null);
        showProfile();
      })
      .catch(function (err) {
        if (err && err.message === 'UNAUTHENTICATED') return;
        showError('Could not load profile.');
      });
  }

  function saveProfile() {
    var first = (document.getElementById('profile-first').value || '').trim();
    var last = (document.getElementById('profile-last').value || '').trim();
    var email = (document.getElementById('profile-email').value || '').trim().toLowerCase();
    var phone = (document.getElementById('profile-phone').value || '').trim();
    var funName = (document.getElementById('profile-fun').value || '').trim();
    var profilePictureUrl = (document.getElementById('profile-photo-url').value || '').trim();
    var btn = document.getElementById('profile-save');
    var statusEl = document.getElementById('profile-save-status');
    if (statusEl) {
      statusEl.textContent = '';
      statusEl.classList.remove('profile-save-status-error');
    }
    if (btn) btn.disabled = true;
    fetch(getApiBase() + '/api/me', {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ firstName: first, lastName: last, email: email, phone: phone, funName: funName || null, profilePictureUrl: profilePictureUrl || null }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.user) {
          window.gradzillaAuth.setUser(data.user);
          if (statusEl) {
            statusEl.textContent = 'Saved.';
            setTimeout(function () {
              if (statusEl) statusEl.textContent = '';
            }, 2500);
          }
        } else if (statusEl) {
          statusEl.textContent = (data && data.error) ? data.error : 'Could not save profile.';
          statusEl.classList.add('profile-save-status-error');
        }
      })
      .catch(function () {
        if (statusEl) {
          statusEl.textContent = 'Network error. Could not save.';
          statusEl.classList.add('profile-save-status-error');
        }
      })
      .finally(function () {
        if (btn) btn.disabled = false;
      });
  }

  function logout() {
    if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
    window.location.href = 'index.html';
  }

  function changePassword() {
    var errEl = document.getElementById('profile-password-error');
    var successEl = document.getElementById('profile-password-success');
    var currentEl = document.getElementById('profile-current-password');
    var newEl = document.getElementById('profile-new-password');
    var confirmEl = document.getElementById('profile-confirm-password');
    var btn = document.getElementById('profile-change-password');
    if (!errEl || !currentEl || !newEl || !confirmEl) return;
    errEl.textContent = '';
    if (successEl) successEl.hidden = true;
    var current = (currentEl.value || '').trim();
    var newPw = (newEl.value || '').trim();
    var confirm = (confirmEl.value || '').trim();
    if (!current || !newPw) {
      errEl.textContent = 'Enter current password and a new password (min 6 characters).';
      return;
    }
    if (newPw.length < 6) {
      errEl.textContent = 'New password must be at least 6 characters.';
      return;
    }
    if (newPw !== confirm) {
      errEl.textContent = 'New password and confirmation do not match.';
      return;
    }
    if (btn) btn.disabled = true;
    fetch(getApiBase() + '/api/change-password', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ currentPassword: current, newPassword: newPw }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          errEl.textContent = '';
          if (successEl) {
            successEl.textContent = data.message || 'Password updated. Use your new password to log in next time.';
            successEl.hidden = false;
          }
          if (currentEl) currentEl.value = '';
          if (newEl) newEl.value = '';
          if (confirmEl) confirmEl.value = '';
        } else {
          errEl.textContent = (data && data.error) || 'Could not update password.';
          if (successEl) successEl.hidden = true;
        }
      })
      .catch(function () {
        errEl.textContent = 'Network error. Try again.';
        if (successEl) successEl.hidden = true;
      })
      .finally(function () {
        if (btn) btn.disabled = false;
      });
  }

  function isProfilePage() {
    var path = typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '';
    return path.indexOf('profile') !== -1;
  }

  function uploadProfilePhoto(file) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) return;
    var fileInput = document.getElementById('profile-photo-file');
    var urlInput = document.getElementById('profile-photo-url');
    var preview = document.getElementById('profile-photo-preview');
    if (!urlInput || !preview) return;
    var formData = new FormData();
    formData.append('photo', file);
    var headers = getAuthHeaders();
    delete headers['Content-Type'];
    fetch(getApiBase() + '/api/upload-profile-photo', {
      method: 'POST',
      headers: headers,
      body: formData,
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.url) {
          var url = data.url;
          if (url.indexOf('http') !== 0 && getApiBase()) url = getApiBase().replace(/\/$/, '') + (url.indexOf('/') === 0 ? url : '/' + url);
          urlInput.value = url;
          preview.innerHTML = '<img src="' + escapeHtml(url) + '" alt="Profile" onerror="this.parentElement.innerHTML=\'<span class=profile-photo-initial>?</span>\'" />';
          fetch(getApiBase() + '/api/me', {
            method: 'PATCH',
            headers: getAuthHeaders(),
            body: JSON.stringify({ profilePictureUrl: url }),
          })
            .then(function (r) { return r.json(); })
            .then(function (d) {
              if (d && d.ok && d.user) window.gradzillaAuth.setUser(d.user);
            })
            .catch(function () {});
        }
        if (fileInput) fileInput.value = '';
      })
      .catch(function () {})
      .finally(function () {
        if (fileInput) fileInput.value = '';
      });
  }

  function init() {
    document.body.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'profile-photo-file' && e.target.files && e.target.files[0]) {
        uploadProfilePhoto(e.target.files[0]);
      }
      if (e.target && e.target.id === 'profile-show-passwords') {
        var show = !!e.target.checked;
        var currentEl = document.getElementById('profile-current-password');
        var newEl = document.getElementById('profile-new-password');
        var confirmEl = document.getElementById('profile-confirm-password');
        var type = show ? 'text' : 'password';
        if (currentEl) currentEl.type = type;
        if (newEl) newEl.type = type;
        if (confirmEl) confirmEl.type = type;
      }
    });
    document.body.addEventListener('click', function (e) {
      var preview = e.target && (e.target.closest ? e.target.closest('#profile-photo-preview') : null);
      if (preview) {
        var fileInput = document.getElementById('profile-photo-file');
        if (fileInput) fileInput.click();
      }
    });
    document.body.addEventListener('click', function (e) {
      var target = e.target;
      if (target && target.id === 'profile-save') { e.preventDefault(); saveProfile(); }
      if (target && target.id === 'profile-logout') { e.preventDefault(); logout(); }
      if (target && target.id === 'profile-change-password') { e.preventDefault(); changePassword(); }
    });
    window.addEventListener('gradzilla-gate-complete', function () {
      if (isProfilePage()) loadProfile();
    });
    window.addEventListener('gradzilla-soft-nav-done', function (e) {
      var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
      if (url.indexOf('profile') !== -1) loadProfile();
    });
    if (isProfilePage()) loadProfile();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
