(function () {
  function ensurePageVisible() {
    try {
      if (document.body && document.body.classList) document.body.classList.remove('gradzilla-content-hidden');
    } catch (e) {}
  }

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
  // (Legacy multi-event filters removed; replaced with dropdown-based filters below.)

  var INVITE_LABELS = {
    invitedToBirthday: '24th Birthday Party',
    invitedToBoston: 'Gradweek in Boston',
    invitedToNY: 'Grad Party in NY',
    invitedToJamaica: 'Grad Party in Jamaica',
    invitedToZanzibar: 'Grad Trip to Zanzibar',
    invitedToInauguration: 'Inauguration in NYC',
  };

  // Dropdown-based filtering (one event at a time)
  var activeEventKey = 'invitedToBirthday';
  var detailFilters = {
    invitedToBirthday: { invited: 'all', rsvp: 'all', attendance: 'all', plusOnesInterest: 'all', plusOnesCountMin: '', plusOnesCountMax: '', requested: 'all' },
    invitedToBoston: { invited: 'all', rsvp: 'all', attendance: 'all', dates: 'all', requested: 'all' },
    invitedToNY: { invited: 'all', rsvp: 'all', response: 'all', team: 'all', requested: 'all' },
    invitedToJamaica: { invited: 'all', rsvp: 'all', attendance: 'all', stayOvernight: 'all', requested: 'all' },
    invitedToZanzibar: { invited: 'all', rsvp: 'all', requested: 'all' },
    invitedToInauguration: { invited: 'all', rsvp: 'all', requested: 'all' },
  };

  var rsvpDetailIndex = {
    birthday: {},
    gradweek: {},
    ny: {},
    ja: {},
    requested: {
      invitedToBirthday: {},
      invitedToBoston: {},
      invitedToNY: {},
      invitedToJamaica: {},
      invitedToZanzibar: {},
      invitedToInauguration: {},
    },
  };

  function getEls() {
    return {
      grid: document.getElementById('people-grid'),
      info: document.getElementById('people-page-info'),
      search: document.getElementById('people-search'),
      eventSelect: document.getElementById('people-filter-event'),
      filterPanel: document.getElementById('people-filter-panel'),
      forgotLoginSection: document.getElementById('people-forgot-login-section'),
      forgotLoginList: document.getElementById('people-forgot-login-list'),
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
          if (r.status === 403) return Promise.reject(new Error('ADMIN_REQUIRED'));
          if (!r.ok) return Promise.reject(new Error('Failed to load contacts'));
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

  function updateContactRsvp(id, eventKey, payload) {
    return fetch(apiBase + '/api/admin/contacts/' + id + '/rsvps/' + eventKey, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload || {}),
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
        throw new Error((data && data.error) || 'Failed to update RSVP');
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

  function toId(x) {
    if (!x) return '';
    return (x.toString && typeof x.toString === 'function') ? x.toString() : String(x);
  }

  function parseNum(s) {
    var n = parseInt(String(s || '').trim(), 10);
    return Number.isFinite(n) ? n : null;
  }

  function isRequested(userId, eventKey) {
    var map = rsvpDetailIndex.requested && rsvpDetailIndex.requested[eventKey];
    return !!(map && map[userId]);
  }

  function getRsvpDoc(userId, eventKey) {
    if (eventKey === 'invitedToBirthday') return rsvpDetailIndex.birthday[userId] || null;
    if (eventKey === 'invitedToBoston') return rsvpDetailIndex.gradweek[userId] || null;
    if (eventKey === 'invitedToNY') return rsvpDetailIndex.ny[userId] || null;
    if (eventKey === 'invitedToJamaica') return rsvpDetailIndex.ja[userId] || null;
    return null;
  }

  function contactMatchesActiveFilters(c) {
    var key = activeEventKey;
    var f = detailFilters[key] || {};
    var invited = !!c[key];
    if (f.invited === 'invited' && !invited) return false;
    if (f.invited === 'not-invited' && invited) return false;

    var uid = String(c._id || '');
    var requested = isRequested(uid, key);
    if (f.requested === 'yes' && !requested) return false;
    if (f.requested === 'no' && requested) return false;

    var doc = getRsvpDoc(uid, key);
    var has = !!doc;
    if (f.rsvp === 'yes' && !has) return false;
    if (f.rsvp === 'no' && has) return false;

    // RSVP detail filters by event
    if (key === 'invitedToBirthday' && doc) {
      if (f.attendance && f.attendance !== 'all' && String(doc.attendance) !== f.attendance) return false;
      if (f.plusOnesInterest && f.plusOnesInterest !== 'all' && String(doc.plusOnesInterest) !== f.plusOnesInterest) return false;
      var min = parseNum(f.plusOnesCountMin);
      var max = parseNum(f.plusOnesCountMax);
      var count = doc.plusOnesCount != null ? parseInt(doc.plusOnesCount, 10) : 0;
      if (min != null && count < min) return false;
      if (max != null && count > max) return false;
    }
    if (key === 'invitedToBoston' && doc) {
      if (f.attendance && f.attendance !== 'all' && String(doc.attendance) !== f.attendance) return false;
      if (f.dates && f.dates !== 'all') {
        var dates = Array.isArray(doc.datesInterested) ? doc.datesInterested : [];
        if (dates.indexOf(f.dates) === -1) return false;
      }
    }
    if (key === 'invitedToNY' && doc) {
      if (f.response && f.response !== 'all' && String(doc.rsvpResponse) !== f.response) return false;
      if (f.team && f.team !== 'all' && String(doc.team) !== f.team) return false;
    }
    if (key === 'invitedToJamaica' && doc) {
      if (f.attendance && f.attendance !== 'all' && String(doc.attendance) !== f.attendance) return false;
      if (f.stayOvernight && f.stayOvernight !== 'all' && String(doc.stayOvernight) !== f.stayOvernight) return false;
    }
    return true;
  }

  function emptyRsvpDetails() {
    return {
      ok: true,
      birthdayRsvps: [],
      gradweekRsvps: [],
      nyGradPartyRsvps: [],
      jaGradPartyRsvps: [],
      invitationRequests: []
    };
  }

  function fetchRsvpDetails() {
    return fetch(apiBase + '/api/admin/rsvp-details', { headers: getAuthHeaders() })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        if (r.status === 403) {
          throw new Error('ADMIN_REQUIRED');
        }
        if (!r.ok) {
          return emptyRsvpDetails();
        }
        return r.json();
      })
      .then(function (d) {
        if (d && d.ok) return d;
        if (d && (d.birthdayRsvps || d.gradweekRsvps || d.nyGradPartyRsvps || d.jaGradPartyRsvps || d.invitationRequests)) {
          return d;
        }
        throw new Error((d && d.error) || 'Failed to load RSVP details');
      })
      .catch(function (err) {
        if (err && (err.message === 'UNAUTHENTICATED' || err.message === 'ADMIN_REQUIRED')) throw err;
        return emptyRsvpDetails();
      });
  }

  function buildRsvpIndexes(data) {
    rsvpDetailIndex.birthday = {};
    rsvpDetailIndex.gradweek = {};
    rsvpDetailIndex.ny = {};
    rsvpDetailIndex.ja = {};
    Object.keys(rsvpDetailIndex.requested).forEach(function (k) { rsvpDetailIndex.requested[k] = {}; });

    (data.birthdayRsvps || []).forEach(function (d) { rsvpDetailIndex.birthday[toId(d.userId)] = d; });
    (data.gradweekRsvps || []).forEach(function (d) { rsvpDetailIndex.gradweek[toId(d.userId)] = d; });
    (data.nyGradPartyRsvps || []).forEach(function (d) { rsvpDetailIndex.ny[toId(d.userId)] = d; });
    (data.jaGradPartyRsvps || []).forEach(function (d) { rsvpDetailIndex.ja[toId(d.userId)] = d; });
    (data.invitationRequests || []).forEach(function (r) {
      var k = String(r.eventKey || '').trim();
      if (!rsvpDetailIndex.requested[k]) return;
      rsvpDetailIndex.requested[k][String(r.userId || '')] = true;
    });
  }

  function fetchForgotLoginRequests() {
    return fetch(apiBase + '/api/admin/forgot-login-requests', { headers: getAuthHeaders() })
      .then(function (r) {
        if (r.status === 401) {
          if (window.gradzillaAuth) window.gradzillaAuth.clearToken();
          window.location.href = '/';
          return Promise.reject(new Error('UNAUTHENTICATED'));
        }
        if (r.status === 403) return Promise.reject(new Error('ADMIN_REQUIRED'));
        if (!r.ok) return [];
        return r.json();
      })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.requests)) return d.requests;
        return [];
      })
      .catch(function (err) {
        if (err && (err.message === 'UNAUTHENTICATED' || err.message === 'ADMIN_REQUIRED')) throw err;
        return [];
      });
  }

  function renderForgotLoginRequests(requests) {
    var els = getEls();
    if (!els.forgotLoginList) return;
    if (!Array.isArray(requests) || requests.length === 0) {
      els.forgotLoginList.innerHTML = '<p class="people-forgot-login-empty">No forgot-login requests yet.</p>';
      return;
    }
    var html = '<table class="people-forgot-login-table"><thead><tr><th>Name</th><th>Phone</th><th>Requested</th></tr></thead><tbody>';
    requests.forEach(function (r) {
      var name = escapeHtml((r.name || '').trim() || '—');
      var phone = escapeHtml((r.phone || '').trim() || '—');
      var date = '—';
      if (r.requestedAt) {
        try {
          var d = new Date(r.requestedAt);
          date = isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch (e) {}
      }
      html += '<tr><td>' + name + '</td><td>' + phone + '</td><td>' + date + '</td></tr>';
    });
    html += '</tbody></table>';
    els.forgotLoginList.innerHTML = html;
  }

  function buildFilterUI() {
    var els = getEls();
    if (!els.eventSelect || !els.filterPanel) return;

    // Event dropdown
    els.eventSelect.innerHTML = '';
    ['invitedToBirthday','invitedToBoston','invitedToNY','invitedToJamaica','invitedToZanzibar','invitedToInauguration'].forEach(function (k) {
      var opt = document.createElement('option');
      opt.value = k;
      opt.textContent = INVITE_LABELS[k] || k;
      if (k === activeEventKey) opt.selected = true;
      els.eventSelect.appendChild(opt);
    });
    els.eventSelect.onchange = function () {
      activeEventKey = this.value;
      buildFilterUI();
      renderGrid();
    };

    function selField(id, label, value, options) {
      var wrap = document.createElement('div');
      wrap.className = 'people-filter-field';
      var lab = document.createElement('label');
      lab.setAttribute('for', id);
      lab.textContent = label;
      var sel = document.createElement('select');
      sel.id = id;
      options.forEach(function (o) {
        var opt = document.createElement('option');
        opt.value = o.value;
        opt.textContent = o.text;
        if (String(value) === String(o.value)) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', function () {
        var f = detailFilters[activeEventKey];
        f[id] = this.value;
        renderGrid();
        buildFilterUI();
      });
      wrap.appendChild(lab);
      wrap.appendChild(sel);
      return wrap;
    }

    els.filterPanel.innerHTML = '';
    var key = activeEventKey;
    var f = detailFilters[key];

    var basic = document.createElement('div');
    basic.className = 'people-filter-block';
    basic.innerHTML = '<p class="people-filter-block-title">Basic</p>';
    basic.appendChild(selField('invited', 'Invitation', f.invited, [
      { value: 'all', text: 'All' },
      { value: 'invited', text: 'Invited' },
      { value: 'not-invited', text: 'Not invited' },
    ]));
    basic.appendChild(selField('requested', 'Requested invite', f.requested, [
      { value: 'all', text: 'All' },
      { value: 'yes', text: 'Yes' },
      { value: 'no', text: 'No' },
    ]));
    basic.appendChild(selField('rsvp', 'Has RSVP', f.rsvp, [
      { value: 'all', text: 'All' },
      { value: 'yes', text: 'Yes' },
      { value: 'no', text: 'No' },
    ]));
    els.filterPanel.appendChild(basic);

    // Details per event
    var details = document.createElement('div');
    details.className = 'people-filter-block';
    details.innerHTML = '<p class="people-filter-block-title">RSVP details</p>';

    if (key === 'invitedToBirthday') {
      details.appendChild(selField('attendance', 'Attendance', f.attendance, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'maybe', text: 'Maybe' },
        { value: 'no', text: 'No' },
      ]));
      details.appendChild(selField('plusOnesInterest', 'Plus ones?', f.plusOnesInterest, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'no', text: 'No' },
      ]));
      // Count range (simple selects)
      details.appendChild(selField('plusOnesCountMin', 'Plus ones min', f.plusOnesCountMin, [
        { value: '', text: 'Any' }, { value: '0', text: '0' }, { value: '1', text: '1' }, { value: '2', text: '2' }, { value: '3', text: '3+' },
      ]));
      details.appendChild(selField('plusOnesCountMax', 'Plus ones max', f.plusOnesCountMax, [
        { value: '', text: 'Any' }, { value: '0', text: '0' }, { value: '1', text: '1' }, { value: '2', text: '2' }, { value: '3', text: '3+' },
      ]));
    } else if (key === 'invitedToBoston') {
      details.appendChild(selField('attendance', 'Attendance', f.attendance, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'maybe', text: 'Maybe' },
        { value: 'no', text: 'No' },
      ]));
      details.appendChild(selField('dates', 'Dates available', f.dates, [
        { value: 'all', text: 'All' },
        { value: 'Apr 26', text: 'Apr 26' },
        { value: 'Apr 27', text: 'Apr 27' },
        { value: 'Apr 28', text: 'Apr 28' },
        { value: 'Apr 29', text: 'Apr 29' },
      ]));
    } else if (key === 'invitedToNY') {
      details.appendChild(selField('response', 'RSVP', f.response, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'maybe', text: 'Maybe' },
        { value: 'no', text: 'No' },
      ]));
      details.appendChild(selField('team', 'Olympics team', f.team, [
        { value: 'all', text: 'All' },
        { value: 'Francis', text: 'Francis' },
        { value: 'Smith-Rickard', text: 'Smith-Rickard' },
        { value: 'Parker', text: 'Parker' },
      ]));
    } else if (key === 'invitedToJamaica') {
      details.appendChild(selField('attendance', 'Attendance', f.attendance, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'maybe', text: 'Maybe' },
        { value: 'no', text: 'No' },
      ]));
      details.appendChild(selField('stayOvernight', 'Stay overnight?', f.stayOvernight, [
        { value: 'all', text: 'All' },
        { value: 'yes', text: 'Yes' },
        { value: 'no', text: 'No' },
      ]));
    } else {
      details.innerHTML = '<p class="people-filter-block-title">RSVP details</p><p class="people-filters-subtitle">No RSVP detail filters for this event yet.</p>';
    }

    els.filterPanel.appendChild(details);
  }

  function renderGrid() {
    var els = getEls();
    if (!els.grid || !els.info) return;
    var filtered = allContacts.filter(function (c) {
      return contactMatchesSearch(c, searchQuery) && contactMatchesActiveFilters(c);
    });
    els.grid.innerHTML = '';
    for (var i = 0; i < filtered.length; i++) {
      var c = filtered[i];
      var name = getDisplayName(c);
      var initials = getInitials(c);
      var avatarHtml = '';
      if (c && c.profilePictureUrl) {
        avatarHtml = '<img class="people-square-avatar" src="' + escapeHtml(String(c.profilePictureUrl).trim()) + '" alt="" loading="lazy" />';
      } else {
        avatarHtml = escapeHtml(initials);
      }
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'people-square';
      card.setAttribute('data-contact-id', c._id);
      card.innerHTML =
        '<span class="people-square-initial">' + avatarHtml + '</span>' +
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
    ensurePageVisible();
    if (!els.grid || !els.info) return;
    els.info.textContent = 'Loading…';
    Promise.all([fetchAllContacts(), fetchRsvpDetails(), fetchForgotLoginRequests()])
      .then(function (results) {
        var contacts = results[0];
        var details = results[1];
        var forgotLoginRequests = results[2];
        buildRsvpIndexes(details);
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
        buildFilterUI();
        renderGrid();
        renderForgotLoginRequests(forgotLoginRequests);
      })
      .catch(function (err) {
        ensurePageVisible();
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

      html += '<div class="people-modal-section"><h3>Edit RSVPs (Admin)</h3>';
      html += '<p class="people-invite-hint">Update this contact\'s RSVP responses and save each event separately.</p>';
      html += '<div class="people-rsvp-admin-grid">';
      html += '<div class="people-rsvp-edit-card">';
      html += '<h4>24th Birthday Party</h4>';
      html += '<label>Attendance <select id="people-rsvp-bday-attendance"><option value="yes">Yes</option><option value="maybe">Maybe</option><option value="no">No</option></select></label>';
      html += '<label>Plus ones? <select id="people-rsvp-bday-plus-interest"><option value="yes">Yes</option><option value="no">No</option></select></label>';
      html += '<label>Plus ones count <input id="people-rsvp-bday-plus-count" type="number" min="0" value="0" /></label>';
      html += '<button type="button" id="people-rsvp-bday-save">Save birthday RSVP</button>';
      html += '<p id="people-rsvp-bday-status" class="people-invite-hint"></p>';
      html += '</div>';

      html += '<div class="people-rsvp-edit-card">';
      html += '<h4>Gradweek in Boston</h4>';
      html += '<label>Attendance <select id="people-rsvp-bos-attendance"><option value="yes">Yes</option><option value="maybe">Maybe</option><option value="no">No</option></select></label>';
      html += '<fieldset><legend>Dates interested</legend>';
      ['Apr 26', 'Apr 27', 'Apr 28', 'Apr 29'].forEach(function (d) {
        html += '<label><input type="checkbox" class="people-rsvp-bos-date" value="' + d + '" /> ' + d + '</label>';
      });
      html += '</fieldset>';
      html += '<button type="button" id="people-rsvp-bos-save">Save Boston RSVP</button>';
      html += '<p id="people-rsvp-bos-status" class="people-invite-hint"></p>';
      html += '</div>';

      html += '<div class="people-rsvp-edit-card">';
      html += '<h4>Grad Party in NY</h4>';
      html += '<label>RSVP <select id="people-rsvp-ny-response"><option value="yes">Yes</option><option value="maybe">Maybe</option><option value="no">No</option></select></label>';
      html += '<label>Family <select id="people-rsvp-ny-family"><option value="Francis">Francis</option><option value="Smith-Rickards">Smith-Rickards</option><option value="Parker">Parker</option><option value="Friend">Friend</option></select></label>';
      html += '<label>Team <select id="people-rsvp-ny-team"><option value="Francis">Francis</option><option value="Smith-Rickard">Smith-Rickard</option><option value="Parker">Parker</option></select></label>';
      html += '<label><input type="checkbox" id="people-rsvp-ny-plus-one" /> Bringing plus one</label>';
      html += '<label><input type="checkbox" id="people-rsvp-ny-child" /> Bringing child</label>';
      html += '<label><input type="checkbox" id="people-rsvp-ny-pet" /> Bringing pet</label>';
      html += '<label>Who <input id="people-rsvp-ny-who" type="text" /></label>';
      html += '<button type="button" id="people-rsvp-ny-save">Save NY RSVP</button>';
      html += '<p id="people-rsvp-ny-status" class="people-invite-hint"></p>';
      html += '</div>';

      html += '<div class="people-rsvp-edit-card">';
      html += '<h4>Grad Party in Jamaica</h4>';
      html += '<label>Attendance <select id="people-rsvp-ja-attendance"><option value="yes">Yes</option><option value="maybe">Maybe</option><option value="no">No</option></select></label>';
      html += '<label>Stay overnight? <select id="people-rsvp-ja-stay"><option value="yes">Yes</option><option value="no">No</option></select></label>';
      html += '<button type="button" id="people-rsvp-ja-save">Save Jamaica RSVP</button>';
      html += '<p id="people-rsvp-ja-status" class="people-invite-hint"></p>';
      html += '</div>';
      html += '</div></div>';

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

      var bday = data.birthdayRsvp || {};
      var bos = data.gradweekRsvp || {};
      var ny = data.nyGradPartyRsvp || {};
      var ja = data.jaGradPartyRsvp || {};

      function setSelectValue(id, value, fallback) {
        var el = document.getElementById(id);
        if (!el) return;
        var next = value != null && value !== '' ? String(value) : fallback;
        el.value = next;
      }
      setSelectValue('people-rsvp-bday-attendance', bday.attendance, 'yes');
      setSelectValue('people-rsvp-bday-plus-interest', bday.plusOnesInterest, 'no');
      var bdayCountEl = document.getElementById('people-rsvp-bday-plus-count');
      if (bdayCountEl) bdayCountEl.value = bday.plusOnesCount != null ? String(bday.plusOnesCount) : '0';

      setSelectValue('people-rsvp-bos-attendance', bos.attendance, 'yes');
      var bosDates = Array.isArray(bos.datesInterested) ? bos.datesInterested : [];
      els.modalContent.querySelectorAll('.people-rsvp-bos-date').forEach(function (cb) {
        cb.checked = bosDates.indexOf(cb.value) !== -1;
      });

      setSelectValue('people-rsvp-ny-response', ny.rsvpResponse, 'yes');
      setSelectValue('people-rsvp-ny-family', ny.familySelection, 'Francis');
      setSelectValue('people-rsvp-ny-team', ny.team, 'Francis');
      var nyPlusOne = document.getElementById('people-rsvp-ny-plus-one');
      var nyChild = document.getElementById('people-rsvp-ny-child');
      var nyPet = document.getElementById('people-rsvp-ny-pet');
      var nyWho = document.getElementById('people-rsvp-ny-who');
      if (nyPlusOne) nyPlusOne.checked = !!ny.bringingPlusOne;
      if (nyChild) nyChild.checked = !!ny.bringingChild;
      if (nyPet) nyPet.checked = !!ny.bringingPet;
      if (nyWho) nyWho.value = ny.who || '';

      setSelectValue('people-rsvp-ja-attendance', ja.attendance, 'yes');
      setSelectValue('people-rsvp-ja-stay', ja.stayOvernight, 'no');

      function wireRsvpSave(buttonId, statusId, eventKey, getPayload) {
        var btn = document.getElementById(buttonId);
        var statusEl = document.getElementById(statusId);
        if (!btn) return;
        btn.addEventListener('click', function () {
          var payload = getPayload();
          btn.disabled = true;
          if (statusEl) statusEl.textContent = 'Saving...';
          updateContactRsvp(contactId, eventKey, payload)
            .then(function (resp) {
              if (statusEl) statusEl.textContent = 'Saved.';
              var uid = String(contactId || '');
              if (eventKey === 'birthday') rsvpDetailIndex.birthday[uid] = resp.rsvp;
              if (eventKey === 'boston') rsvpDetailIndex.gradweek[uid] = resp.rsvp;
              if (eventKey === 'ny') rsvpDetailIndex.ny[uid] = resp.rsvp;
              if (eventKey === 'jamaica') rsvpDetailIndex.ja[uid] = resp.rsvp;
              renderGrid();
              setTimeout(function () { openModal(contactId); }, 250);
            })
            .catch(function (err) {
              if (statusEl) statusEl.textContent = (err && err.message) ? err.message : 'Could not save RSVP.';
            })
            .finally(function () {
              btn.disabled = false;
            });
        });
      }

      wireRsvpSave('people-rsvp-bday-save', 'people-rsvp-bday-status', 'birthday', function () {
        var attendance = (document.getElementById('people-rsvp-bday-attendance') || {}).value || 'yes';
        var plusOnesInterest = (document.getElementById('people-rsvp-bday-plus-interest') || {}).value || 'no';
        var plusOnesCount = parseInt((document.getElementById('people-rsvp-bday-plus-count') || {}).value, 10) || 0;
        return { attendance: attendance, plusOnesInterest: plusOnesInterest, plusOnesCount: plusOnesCount };
      });
      wireRsvpSave('people-rsvp-bos-save', 'people-rsvp-bos-status', 'boston', function () {
        var attendance = (document.getElementById('people-rsvp-bos-attendance') || {}).value || 'yes';
        var datesInterested = [];
        els.modalContent.querySelectorAll('.people-rsvp-bos-date:checked').forEach(function (cb) {
          datesInterested.push(cb.value);
        });
        return { attendance: attendance, datesInterested: datesInterested };
      });
      wireRsvpSave('people-rsvp-ny-save', 'people-rsvp-ny-status', 'ny', function () {
        return {
          rsvpResponse: (document.getElementById('people-rsvp-ny-response') || {}).value || 'yes',
          familySelection: (document.getElementById('people-rsvp-ny-family') || {}).value || 'Francis',
          team: (document.getElementById('people-rsvp-ny-team') || {}).value || 'Francis',
          bringingPlusOne: !!((document.getElementById('people-rsvp-ny-plus-one') || {}).checked),
          bringingChild: !!((document.getElementById('people-rsvp-ny-child') || {}).checked),
          bringingPet: !!((document.getElementById('people-rsvp-ny-pet') || {}).checked),
          who: ((document.getElementById('people-rsvp-ny-who') || {}).value || '').trim(),
          firstName: (contact.firstName || '').trim(),
          lastName: (contact.lastName || '').trim(),
        };
      });
      wireRsvpSave('people-rsvp-ja-save', 'people-rsvp-ja-status', 'jamaica', function () {
        return {
          attendance: (document.getElementById('people-rsvp-ja-attendance') || {}).value || 'yes',
          stayOvernight: (document.getElementById('people-rsvp-ja-stay') || {}).value || 'no',
        };
      });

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
    if (window.location.pathname.indexOf('people') !== -1) {
      try {
        loadPage();
      } catch (e) {
        ensurePageVisible();
        var els = getEls();
        if (els && els.info) els.info.textContent = 'Something went wrong loading this page.';
        console.error(e);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try {
        maybeLoad();
        var els = getEls();
        if (els.search) {
          els.search.addEventListener('input', onSearchInput);
          els.search.addEventListener('change', onSearchInput);
        }
      } catch (e) {
        ensurePageVisible();
        var info = document.getElementById('people-page-info');
        if (info) info.textContent = 'Something went wrong loading this page.';
        console.error(e);
      }
    });
  } else {
    try {
      maybeLoad();
      var els = getEls();
      if (els.search) {
        els.search.addEventListener('input', onSearchInput);
        els.search.addEventListener('change', onSearchInput);
      }
    } catch (e) {
      ensurePageVisible();
      var info = document.getElementById('people-page-info');
      if (info) info.textContent = 'Something went wrong loading this page.';
      console.error(e);
    }
  }

  window.addEventListener('gradzilla-page-accessible', function () {
    if (window.location.pathname.indexOf('people') !== -1) {
      try {
        loadPage();
      } catch (e) {
        ensurePageVisible();
        var els = getEls();
        if (els && els.info) els.info.textContent = 'Something went wrong loading this page.';
        console.error(e);
      }
    }
  });
  window.addEventListener('gradzilla-soft-nav-done', function (e) {
    var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
    if (url.indexOf('people') !== -1) {
      try {
        loadPage();
        var els = getEls();
        if (els.search) {
          els.search.addEventListener('input', onSearchInput);
          els.search.addEventListener('change', onSearchInput);
        }
      } catch (err) {
        ensurePageVisible();
        var info = document.getElementById('people-page-info');
        if (info) info.textContent = 'Something went wrong loading this page.';
        console.error(err);
      }
    }
  });
})();
