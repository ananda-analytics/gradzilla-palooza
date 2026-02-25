(function () {
  var ROWS = 4;
  var COLS = 3;
  var PER_PAGE = ROWS * COLS;

  var apiBase = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
  if (apiBase === '{{GRADZILLA_API_URL}}' || apiBase === '') apiBase = '';

  var currentPage = 0;
  var totalContacts = 0;

  function getEls() {
    return {
      grid: document.getElementById('people-grid'),
      info: document.getElementById('people-page-info'),
      prevBtn: document.querySelector('.people-carousel-prev'),
      nextBtn: document.querySelector('.people-carousel-next'),
      modal: document.getElementById('people-modal'),
      modalContent: document.getElementById('people-modal-content'),
      modalClose: document.querySelector('.people-modal-close'),
    };
  }

  var INVITE_LABELS = {
    invitedToBirthday: 'Birthday Party',
    invitedToBoston: 'Boston Trip',
    invitedToNY: 'NY Grad Party',
    invitedToJamaica: 'Jamaica Grad Party',
    invitedToZanzibar: 'Zanzibar Trip',
    invitedToInauguration: 'Inauguration',
  };

  function fetchContacts(page) {
    return fetch(apiBase + '/api/contacts?page=' + page + '&limit=' + PER_PAGE)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error(data && data.error ? data.error : 'Failed to load');
      });
  }

  function fetchContactDetail(id) {
    return fetch(apiBase + '/api/contacts/' + id)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error(data && data.error ? data.error : 'Failed to load');
      });
  }

  function patchContact(id, updates) {
    return fetch(apiBase + '/api/contacts/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) return data;
        throw new Error(data && data.error ? data.error : 'Failed to update');
      });
  }

  function renderGrid(contacts, gridEl) {
    if (!gridEl) return;
    gridEl.innerHTML = '';
    for (var i = 0; i < contacts.length; i++) {
      var c = contacts[i];
      var name = ((c.firstName || '') + ' ' + (c.lastName || '')).trim() || 'No name';
      var circle = document.createElement('button');
      circle.type = 'button';
      circle.className = 'people-circle';
      circle.setAttribute('data-contact-id', c._id);
      circle.innerHTML = '<span class="people-circle-label">' + escapeHtml(name) + '</span>';
      circle.addEventListener('click', function () {
        openModal(this.getAttribute('data-contact-id'));
      });
      gridEl.appendChild(circle);
    }
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function updatePageInfo(infoEl) {
    if (!infoEl) return;
    var start = currentPage * PER_PAGE + 1;
    var end = Math.min((currentPage + 1) * PER_PAGE, totalContacts);
    if (totalContacts === 0) {
      infoEl.textContent = 'No contacts yet.';
    } else {
      infoEl.textContent = 'Showing ' + start + '–' + end + ' of ' + totalContacts + ' contacts';
    }
  }

  function updateArrows(prevBtn, nextBtn) {
    if (prevBtn) prevBtn.disabled = currentPage <= 0;
    if (nextBtn) nextBtn.disabled = (currentPage + 1) * PER_PAGE >= totalContacts;
  }

  function loadPage() {
    var els = getEls();
    if (!els.grid || !els.info) return;
    fetchContacts(currentPage).then(function (data) {
      totalContacts = data.total || 0;
      renderGrid(data.contacts || [], els.grid);
      updatePageInfo(els.info);
      updateArrows(els.prevBtn, els.nextBtn);
    }).catch(function (err) {
      els.info.textContent = 'Could not load contacts.';
      console.error(err);
    });
  }

  function openModal(contactId) {
    var els = getEls();
    if (!els.modal || !els.modalContent) return;
    els.modalContent.innerHTML = '<p class="people-modal-loading">Loading…</p>';
    els.modal.removeAttribute('hidden');

    fetchContactDetail(contactId).then(function (data) {
      var contact = data.contact;
      var name = ((contact.firstName || '') + ' ' + (contact.lastName || '')).trim() || 'No name';

      var html = '';

      html += '<div class="people-modal-section"><h3>Invitations</h3>';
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

      html += '<div class="people-modal-section"><h3>RSVPs</h3>';
      var rsvpParts = [];
      if (data.birthdayRsvp) {
        rsvpParts.push('<strong>Birthday:</strong> ' + (data.birthdayRsvp.attendance || '') + ', Plus ones: ' + (data.birthdayRsvp.plusOnesInterest || '') + (data.birthdayRsvp.plusOnesCount ? ' (' + data.birthdayRsvp.plusOnesCount + ')' : ''));
      }
      if (data.gradweekRsvp) {
        rsvpParts.push('<strong>Boston:</strong> ' + (data.gradweekRsvp.attendance || '') + (data.gradweekRsvp.datesInterested && data.gradweekRsvp.datesInterested.length ? ', Dates: ' + data.gradweekRsvp.datesInterested.join(', ') : ''));
      }
      if (data.nyGradPartyRsvp) {
        rsvpParts.push('<strong>NY Grad Party:</strong> ' + (data.nyGradPartyRsvp.rsvpResponse || '') + ', Family: ' + (data.nyGradPartyRsvp.familySelection || '') + ', Team: ' + (data.nyGradPartyRsvp.team || ''));
      }
      if (data.jaGradPartyRsvp) {
        rsvpParts.push('<strong>Jamaica:</strong> ' + (data.jaGradPartyRsvp.attendance || '') + ', Stay overnight: ' + (data.jaGradPartyRsvp.stayOvernight || ''));
      }
      html += rsvpParts.length ? '<p>' + rsvpParts.join('<br />') + '</p>' : '<p>No RSVPs yet.</p>';
      html += '</div>';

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
          patchContact(contactId, { [field]: this.checked }).catch(function () {
            this.checked = !this.checked;
          }.bind(this));
        });
      });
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
    var prev = e.target.closest('.people-carousel-prev');
    if (prev && !prev.disabled) {
      if (currentPage > 0) {
        currentPage--;
        loadPage();
      }
      return;
    }
    var next = e.target.closest('.people-carousel-next');
    if (next && !next.disabled) {
      if ((currentPage + 1) * PER_PAGE < totalContacts) {
        currentPage++;
        loadPage();
      }
      return;
    }
    var close = e.target.closest('.people-modal-close');
    if (close) { closeModal(); return; }
    var modal = document.getElementById('people-modal');
    if (modal && e.target === modal) closeModal();
  });

  function maybeLoad() {
    if (window.location.pathname.indexOf('people') !== -1) loadPage();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', maybeLoad);
  } else {
    maybeLoad();
  }

  window.addEventListener('gradzilla-page-accessible', function () {
    if (window.location.pathname.indexOf('people') !== -1) loadPage();
  });
  window.addEventListener('gradzilla-soft-nav-done', function (e) {
    var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
    if (url.indexOf('people') !== -1) loadPage();
  });
})();
