(function () {
  function getApiBase() {
    if (typeof window !== 'undefined' && window.gradzillaAuth) return window.gradzillaAuth.getApiBase();
    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
    return (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  }
  function getAuthHeaders() {
    try {
      return (typeof window !== 'undefined' && window.gradzillaAuth) ? window.gradzillaAuth.getAuthHeaders() : { 'Content-Type': 'application/json' };
    } catch (e) {
      return { 'Content-Type': 'application/json' };
    }
  }
  var apiBase = getApiBase();

  var allContacts = [];
  var searchQuery = '';
  var inviteFilters = {
    invitedToBirthday: null,
    invitedToBoston: null,
    invitedToNY: null,
    invitedToJamaica: null,
    invitedToZanzibar: null,
    invitedToInauguration: null,
  };
  var rsvpFilters = {
    invitedToBirthday: null,
    invitedToBoston: null,
    invitedToNY: null,
    invitedToJamaica: null,
    invitedToZanzibar: null,
    invitedToInauguration: null,
  };
  var requestFilters = {
    invitedToBirthday: null,
    invitedToBoston: null,
    invitedToNY: null,
    invitedToJamaica: null,
    invitedToZanzibar: null,
    invitedToInauguration: null,
  };

  var contactsMeta = { rsvp: {}, requested: {} };

  var INVITE_LABELS = {
    invitedToBirthday: '24th Birthday Party',
    invitedToBoston: 'Gradweek in Boston',
    invitedToNY: 'Grad Party in NY',
    invitedToJamaica: 'Grad Party in Jamaica',
    invitedToZanzibar: 'Grad Trip to Zanzibar',
    invitedToInauguration: 'Inauguration in NYC',
  };

  function getEls() {
    return {
      grid: document.getElementById('people-grid'),
      info: document.getElementById('people-page-info'),
      search: document.getElementById('people-search'),
      inviteFiltersEl: document.getElementById('people-invite-filters'),
      rsvpFiltersEl: document.getElementById('people-rsvp-filters'),
      requestFiltersEl: document.getElementById('people-request-filters'),
      modal: document.getElementById('people-modal'),
      modalContent: document.getElementById('people-modal-content'),
      modalClose: document.querySelector('.people-modal-close'),
    };
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function getDisplayName(c) {
    return ((c.firstName || '') + ' ' + (c.lastName || '')).trim() || 'No name';
  }

  function getInitials(c) {
    var first = (c.firstName || '').trim().charAt(0);
    var last = (c.lastName || '').trim().charAt(0);
    if (first && last) return (first + last).toUpperCase();
    if (first) return first.toUpperCase();
    if (last) return last.toUpperCase();
    return '?';
  }

  function fetchAllContacts() {
    var page = 0;
    var limit = 100;
    var all = [];
    function next() {
      return fetch(apiBase + '/api/contacts?page=' + page + '&limit=' + limit, { headers: getAuthHeaders() })
        .then(function (r) {
          if (r.status === 401) {
            if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
            window.location.href = '/';
            return Promise.reject(new Error('UNAUTHENTICATED'));
          }
          if (r.status === 403) return r.json().then(function (d) { throw new Error('ADMIN_REQUIRED'); });
          return r.json();
        })
        .then(function (data) {
          if (!data || !data.ok || !Array.isArray(data.contacts)) throw new Error(data && data.error ? data.error : 'Failed to load');
          all = all.concat(data.contacts);
          var total = data.total != null ? data.total : 0;
          if (data.contacts.length < limit || all.length >= total) return all;
          page += 1;
          return next();
        });
    }
    return next();
  }

  function fetchContactDetail(id) {
    return fetch(apiBase + '/api/contacts/' + id, { headers: getAuthHeaders() })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        return r.json();
      })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error(data && data.error ? data.error : 'Failed to load');
      });
  }

  function patchContact(id, updates) {
    return fetch(apiBase + '/api/contacts/' + id, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(updates),
    })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        return r.json();
      })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error(data && data.error ? data.error : 'Failed to update');
      });
  }

  function deleteContact(id) {
    return fetch(apiBase + '/api/contacts/' + id, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        return r.json();
      })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error((data && data.error) || 'Failed to delete');
      });
  }

  function contactMatchesSearch(c, q) {
    if (!q || !q.trim()) return true;
    var lower = q.trim().toLowerCase();
    var first = (c.firstName || '').toLowerCase();
    var last = (c.lastName || '').toLowerCase();
    var email = (c.email || '').toLowerCase();
    var phone = (c.phone || '').trim();
    var name = first + ' ' + last;
    return name.indexOf(lower) !== -1 || first.indexOf(lower) !== -1 || last.indexOf(lower) !== -1 ||
           email.indexOf(lower) !== -1 || phone.indexOf(lower) !== -1;
  }

  function contactMatchesInviteFilters(c, filters) {
    var keys = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var want = filters[key];
      if (want === null) continue;
      var invited = !!c[key];
      if (want === true && !invited) return false;
      if (want === false && invited) return false;
    }
    return true;
  }

  function contactMatchesMetaFilter(c, filters, metaMap) {
    var keys = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var want = filters[key];
      if (want === null) continue;
      var set = (metaMap && metaMap[key]) ? metaMap[key] : null;
      var has = !!(set && set[c._id]);
      if (want === true && !has) return false;
      if (want === false && has) return false;
    }
    return true;
  }

  function buildMetaIndex(metaArrByKey) {
    var idx = {};
    if (!metaArrByKey) return idx;
    Object.keys(metaArrByKey).forEach(function (k) {
      var map = {};
      var arr = metaArrByKey[k] || [];
      for (var i = 0; i < arr.length; i++) map[String(arr[i])] = true;
      idx[k] = map;
    });
    return idx;
  }

  function buildInviteFiltersUI() {
    var els = getEls();
    if (!els.inviteFiltersEl) return;
    els.inviteFiltersEl.innerHTML = '';
    var keys = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
    for (var i = 0; i < keys.length; i++) {
      (function (key) {
        var label = INVITE_LABELS[key] || key;
        var group = document.createElement('div');
        group.className = 'people-invite-filter-group';
        group.innerHTML = '<span class="people-invite-filter-event">' + escapeHtml(label) + '</span>';
        var values = [
          { val: null, text: 'All' },
          { val: true, text: 'Invited' },
          { val: false, text: 'Not invited' },
        ];
        for (var j = 0; j < values.length; j++) {
          (function (v) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'people-invite-filter-btn';
            if (inviteFilters[key] === v.val) btn.classList.add('people-invite-filter-btn-active');
            btn.textContent = v.text;
            btn.setAttribute('data-field', key);
            btn.setAttribute('data-value', v.val === null ? 'all' : v.val ? 'invited' : 'not-invited');
            btn.addEventListener('click', function () {
              inviteFilters[key] = v.val;
              buildInviteFiltersUI();
              renderGrid();
            });
            group.appendChild(btn);
          })(values[j]);
        }
        els.inviteFiltersEl.appendChild(group);
      })(keys[i]);
    }
  }

  function buildTriFiltersUI(rootEl, stateObj, labels) {
    if (!rootEl) return;
    rootEl.innerHTML = '';
    var keys = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
    for (var i = 0; i < keys.length; i++) {
      (function (key) {
        var label = labels[key] || key;
        var group = document.createElement('div');
        group.className = 'people-invite-filter-group';
        group.innerHTML = '<span class="people-invite-filter-event">' + escapeHtml(label) + '</span>';
        var values = [
          { val: null, text: 'All' },
          { val: true, text: 'Yes' },
          { val: false, text: 'No' },
        ];
        for (var j = 0; j < values.length; j++) {
          (function (v) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'people-invite-filter-btn';
            if (stateObj[key] === v.val) btn.classList.add('people-invite-filter-btn-active');
            btn.textContent = v.text;
            btn.addEventListener('click', function () {
              stateObj[key] = v.val;
              buildInviteFiltersUI();
              var els = getEls();
              buildTriFiltersUI(els.rsvpFiltersEl, rsvpFilters, INVITE_LABELS);
              buildTriFiltersUI(els.requestFiltersEl, requestFilters, INVITE_LABELS);
              renderGrid();
            });
            group.appendChild(btn);
          })(values[j]);
        }
        rootEl.appendChild(group);
      })(keys[i]);
    }
  }

  function fetchContactsMeta() {
    return fetch(apiBase + '/api/admin/contacts-meta', { headers: getAuthHeaders() })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        if (r.status === 403) return r.json().then(function () { throw new Error('ADMIN_REQUIRED'); });
        return r.json();
      })
      .then(function (d) {
        if (d && d.ok) return d;
        throw new Error((d && d.error) || 'Failed to load meta');
      });
  }

  function renderGrid() {
    var els = getEls();
    if (!els.grid || !els.info) return;
    var filtered = allContacts.filter(function (c) {
      return contactMatchesSearch(c, searchQuery) &&
        contactMatchesInviteFilters(c, inviteFilters) &&
        contactMatchesMetaFilter(c, rsvpFilters, contactsMeta.rsvpIdx) &&
        contactMatchesMetaFilter(c, requestFilters, contactsMeta.requestedIdx);
    });
    els.grid.innerHTML = '';
    for (var i = 0; i < filtered.length; i++) {
      var c = filtered[i];
      var name = getDisplayName(c);
      var initials = getInitials(c);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'people-square';
      card.setAttribute('data-contact-id', c._id);
      card.innerHTML =
        '<span class="people-square-initial">' + escapeHtml(initials) + '</span>' +
        '<span class="people-square-label">' + escapeHtml(name) + '</span>';
      card.addEventListener('click', function () {
        openModal(this.getAttribute('data-contact-id'));
      });
      els.grid.appendChild(card);
    }
    if (allContacts.length === 0) {
      els.info.textContent = 'No contacts yet.';
    } else if (filtered.length === allContacts.length) {
      els.info.textContent = allContacts.length + ' contact' + (allContacts.length === 1 ? '' : 's');
    } else {
      els.info.textContent = filtered.length + ' of ' + allContacts.length + ' contacts';
    }
  }

  function loadPage() {
    var els = getEls();
    if (!els.grid || !els.info) return;
    els.info.textContent = 'Loading…';
    Promise.all([fetchAllContacts(), fetchContactsMeta()])
      .then(function (results) {
        var contacts = results[0];
        var meta = results[1];
        contactsMeta.rsvpIdx = buildMetaIndex(meta && meta.rsvp);
        contactsMeta.requestedIdx = buildMetaIndex(meta && meta.requested);
        allContacts = contacts.slice().sort(function (a, b) {
          var fa = (a.firstName || '').trim().toLowerCase();
          var fb = (b.firstName || '').trim().toLowerCase();
          var c = fa.localeCompare(fb, undefined, { sensitivity: 'base' });
          if (c !== 0) return c;
          var la = (a.lastName || '').trim().toLowerCase();
          var lb = (b.lastName || '').trim().toLowerCase();
          return la.localeCompare(lb, undefined, { sensitivity: 'base' });
        });
        if (els.search) searchQuery = els.search.value || '';
        buildInviteFiltersUI();
        buildTriFiltersUI(els.rsvpFiltersEl, rsvpFilters, INVITE_LABELS);
        buildTriFiltersUI(els.requestFiltersEl, requestFilters, INVITE_LABELS);
        renderGrid();
      })
      .catch(function (err) {
        if (err && err.message === 'UNAUTHENTICATED') return;
        if (err && err.message === 'ADMIN_REQUIRED') {
          els.info.textContent = 'Admin access required. Only admins can view the People page.';
          if (els.grid) els.grid.innerHTML = '';
        } else {
          els.info.textContent = 'Could not load contacts.';
          console.error(err);
        }
      });
  }

  function openModal(contactId) {
    var els = getEls();
    if (!els.modal || !els.modalContent) return;
    els.modalContent.innerHTML = '<p class="people-modal-loading">Loading…</p>';
    els.modal.removeAttribute('hidden');

    fetchContactDetail(contactId).then(function (data) {
      var contact = data.contact;
      var name = getDisplayName(contact);

      var html = '';

      html += '<div class="people-modal-section people-modal-details">';
      html += '<p><strong>First name</strong><br />' + escapeHtml((contact.firstName || '').trim() || '—') + '</p>';
      html += '<p><strong>Last name</strong><br />' + escapeHtml((contact.lastName || '').trim() || '—') + '</p>';
      html += '<p><strong>Email</strong><br />' + escapeHtml((contact.email || '').trim() || '—') + '</p>';
      html += '<p><strong>Phone</strong><br />' + escapeHtml((contact.phone || '').trim() || '—') + '</p>';
      html += '</div>';

      html += '<div class="people-modal-section"><h3>RSVPs</h3>';
      var rsvpParts = [];
      if (data.birthdayRsvp) {
        rsvpParts.push('<strong>24th Birthday Party:</strong> ' + (data.birthdayRsvp.attendance || '') + ', Plus ones: ' + (data.birthdayRsvp.plusOnesInterest || '') + (data.birthdayRsvp.plusOnesCount ? ' (' + data.birthdayRsvp.plusOnesCount + ')' : ''));
      }
      if (data.gradweekRsvp) {
        rsvpParts.push('<strong>Gradweek in Boston:</strong> ' + (data.gradweekRsvp.attendance || '') + (data.gradweekRsvp.datesInterested && data.gradweekRsvp.datesInterested.length ? ', Dates: ' + data.gradweekRsvp.datesInterested.join(', ') : ''));
      }
      if (data.nyGradPartyRsvp) {
        rsvpParts.push('<strong>Grad Party in NY:</strong> ' + (data.nyGradPartyRsvp.rsvpResponse || '') + ', Family: ' + (data.nyGradPartyRsvp.familySelection || '') + ', Team: ' + (data.nyGradPartyRsvp.team || ''));
      }
      if (data.jaGradPartyRsvp) {
        rsvpParts.push('<strong>Grad Party in Jamaica:</strong> ' + (data.jaGradPartyRsvp.attendance || '') + ', Stay overnight: ' + (data.jaGradPartyRsvp.stayOvernight || ''));
      }
      html += rsvpParts.length ? '<p>' + rsvpParts.join('<br />') + '</p>' : '<p>No RSVPs yet.</p>';
      html += '</div>';

      html += '<div class="people-modal-section"><h3>Invitations</h3>';
      html += '<p class="people-invite-hint">Toggle whether this person is invited to each event.</p>';
      html += '<div class="people-modal-toggles">';
      ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'].forEach(function (key) {
        var label = INVITE_LABELS[key] || key;
        var checked = !!contact[key];
        html += '<label class="people-toggle-label">';
        html += '<input type="checkbox" class="people-toggle-cb" data-field="' + escapeHtml(key) + '" ' + (checked ? 'checked' : '') + ' />';
        html += ' ' + escapeHtml(label);
        html += '</label>';
      });
      html += '</div></div>';

      if (data.noPasswordClicks && data.noPasswordClicks.length > 0) {
        html += '<div class="people-modal-section"><h3>No-password clicks</h3>';
        html += '<ul class="people-no-pw-list">';
        data.noPasswordClicks.forEach(function (c) {
          html += '<li>' + escapeHtml(c.pageId) + (c.clickedAt ? ' — ' + new Date(c.clickedAt).toLocaleString() : '') + '</li>';
        });
        html += '</ul></div>';
      }

      els.modalContent.innerHTML = html;
      var titleEl = document.getElementById('people-modal-title');
      if (titleEl) titleEl.textContent = name;

      els.modalContent.querySelectorAll('.people-toggle-cb').forEach(function (cb) {
        cb.addEventListener('change', function () {
          var field = this.getAttribute('data-field');
          patchContact(contactId, { [field]: this.checked })
            .then(function () {
              var idx = allContacts.findIndex(function (c) { return c._id === contactId; });
              if (idx !== -1) allContacts[idx][field] = this.checked;
            }.bind(this))
            .catch(function () {
              this.checked = !this.checked;
            }.bind(this));
        });
      });

      // Delete contact (admin)
      var danger = document.createElement('div');
      danger.className = 'people-modal-section people-modal-danger';
      danger.innerHTML = '<h3>Danger zone</h3><button type="button" class="people-delete-btn">Delete contact</button><p class="people-delete-hint">This will permanently delete this contact and their RSVPs/requests.</p>';
      els.modalContent.appendChild(danger);
      var delBtn = danger.querySelector('.people-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', function () {
          if (!window.confirm('Delete ' + name + '? This cannot be undone.')) return;
          delBtn.disabled = true;
          deleteContact(contactId).then(function () {
            allContacts = allContacts.filter(function (c) { return c._id !== contactId; });
            closeModal();
            renderGrid();
          }).catch(function () {
            delBtn.disabled = false;
          });
        });
      }
    }).catch(function (err) {
      els.modalContent.innerHTML = '<p class="people-modal-error">Could not load contact.</p>';
      console.error(err);
    });
  }

  function closeModal() {
    var els = getEls();
    if (els.modal) els.modal.setAttribute('hidden', '');
  }

  document.addEventListener('click', function (e) {
    var close = e.target.closest('.people-modal-close');
    if (close) { closeModal(); return; }
    var modal = document.getElementById('people-modal');
    if (modal && e.target === modal) closeModal();
  });

  function onSearchInput() {
    var els = getEls();
    if (els.search) searchQuery = els.search.value || '';
    renderGrid();
  }

  function maybeLoad() {
    if (window.location.pathname.indexOf('people') !== -1) loadPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      maybeLoad();
      var els = getEls();
      if (els.search) {
        els.search.addEventListener('input', onSearchInput);
        els.search.addEventListener('change', onSearchInput);
      }
    });
  } else {
    maybeLoad();
    var els = getEls();
    if (els.search) {
      els.search.addEventListener('input', onSearchInput);
      els.search.addEventListener('change', onSearchInput);
    }
  }

  window.addEventListener('gradzilla-page-accessible', function () {
    if (window.location.pathname.indexOf('people') !== -1) loadPage();
  });
  window.addEventListener('gradzilla-soft-nav-done', function (e) {
    var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
    if (url.indexOf('people') !== -1) {
      loadPage();
      var els = getEls();
      if (els.search) {
        els.search.addEventListener('input', onSearchInput);
        els.search.addEventListener('change', onSearchInput);
      }
    }
  });
})();
