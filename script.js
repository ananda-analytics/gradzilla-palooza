// Gradzilla Palooza — minimal interactions

// RSVP modal on birthday party page (works after full load and after soft nav)
function initBdayRsvpModal() {
  var modal = document.getElementById('bday-rsvp-modal');
  var btn = document.getElementById('bday-rsvp-btn');
  var form = document.getElementById('bday-rsvp-form');
  if (!btn || !modal) return;
  var closeBtn = modal.querySelector('.bday-rsvp-close');
  function openModal() { modal.removeAttribute('hidden'); }
  function closeModal() { modal.setAttribute('hidden', ''); }
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('bday-rsvp-btn');
  newBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  if (form) {
    form.onsubmit = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var plusOnes = (form.querySelector('input[name="plus-ones"]:checked') || {}).value;
      if (!plusOnes) {
        alert('Please choose Yes, No, or Maybe for the plus ones question.');
        return;
      }
      var userId = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_id') : '';
      var phone = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_phone') : '';
      if (!userId && !phone) {
        alert('Please sign in first (refresh and complete the welcome form).');
        return;
      }
      var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
      var apiBase = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
      var payload = { plusOnes: plusOnes, event: '24th Birthday Party' };
      if (userId) payload.userId = userId;
      else payload.phone = phone;
      fetch(apiBase + '/api/birthday-rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) {
            alert('Thanks for RSVPing! Ananda will be in touch.');
            closeModal();
          } else {
            alert((data && data.error) || 'Something went wrong. Try again.');
          }
        })
        .catch(function () { alert('Network error. Try again.'); });
    });
  }
}

// Plan checklists (Birthday Party, Photoshoots, NY Grad Party, Boston Trip, NEU) — works after full load and soft nav
var BDAY_PLAN_DEFAULTS = {
  ambiance: [
    'Get custom cake',
    'Get Ludi board and pieces',
    'Set up Spades and Spit deck of cards',
    'Set up Taboo',
    'Set up Uno',
    'Set up beer pong',
    'Create Ananda trivia (and decide the setup will be sporadic like BeReal or a segment)',
    'Create playlist: RnB, Dancehall, Afrobeats, Lovers Rock, Pop, Reggae, Karaoke vibes',
    'Finalize menu with Mom',
    'Get full cardboard cut out of me',
    'Make rum punch',
    'Write special note cards to everyone who is invited',
    'Have bottles and beverages for mixed drinks',
    'Plan out Bridgerton decor',
    'Order Bridgerton decor',
    'Setup Bridgerton decor',
    'Get additional seating for people'
  ],
  photojournalism: [
    'Make Instagram post with "Shine Bright Like a Diamond" song playing and the diamond of the season caption',
    'Take fit pics of everyone that attends',
    'Post the gold fit pics to 4K Bruno Mars',
    'Practice my poses in my outfit',
    'Finalize camera Mom will use for cinematography (ask Jamaica film people)',
    'Create part of website where everyone can upload their pictures and videos'
  ],
  'people-management': [
    'Ask people to bring bottles',
    'Ask Aunties to prepare different parts of the cuisine',
    'Talk to neighbors about parking',
    'Coordinate pickup for city people',
    'Ask Mom how many people can sleep over and leave in the morning'
  ],
  'serving-looks': [
    'Book hair appointment (Bridgerton-esque updo)',
    'Book makeup artist',
    'Mani and pedi (call White)'
  ]
};

var PLAN_DEFAULTS = {
  gradzilla_bday_plan: BDAY_PLAN_DEFAULTS,
  gradzilla_photoshoots: { 'grad-photoshoot': [], 'birthday-photoshoot': [] },
  gradzilla_ny_grad_party: {},
  gradzilla_boston_trip: {
    'neu-requirements': [
      'Order a cap and gown',
      'Register to graduate',
      'Apply to speak at commencement',
      'Black Grad'
    ]
  }
};

function getPlanTodoApiConfig() {
  var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
  var apiBase = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  var userId = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_id') : '';
  var phone = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_phone') : '';
  return { apiBase: apiBase, userId: userId || '', phone: phone || '' };
}

function runPlanChecklistsForContainer(container) {
  var prefixAttr = container.getAttribute('data-plan-prefix');
  if (!prefixAttr) return;
  var storagePrefix = prefixAttr + '_';
  var defaults = PLAN_DEFAULTS[prefixAttr] || {};
  var accordions = container.querySelectorAll('.bday-coord-accordion[data-section]');
  if (!accordions.length) return;

  var apiConfig = getPlanTodoApiConfig();
  var sectionCache = {};
  var isLoadingFromServer = false;

  function loadFromStorage(section) {
    try {
      var raw = localStorage.getItem(storagePrefix + section);
      if (raw) {
        var data = JSON.parse(raw);
        return Array.isArray(data) ? data : null;
      }
    } catch (e) {}
    return null;
  }

  function load(section) {
    // If we have server data in cache, use that first
    if (sectionCache[section] !== undefined) return sectionCache[section];

    // Otherwise try local storage as fallback
    var stored = loadFromStorage(section);
    if (stored) {
      sectionCache[section] = stored;
      return stored;
    }

    // Finally use defaults
    var def = defaults[section];
    if (!def) return [];
    var defaultItems = def.map(function (text) { return { text: text, checked: false }; });
    sectionCache[section] = defaultItems;
    return defaultItems;
  }

  function save(section, items) {
    sectionCache[section] = items;

    // Always update local storage as backup
    try {
      localStorage.setItem(storagePrefix + section, JSON.stringify(items));
    } catch (e) {}

    // Send to server if logged in
    if (apiConfig.apiBase && (apiConfig.userId || apiConfig.phone)) {
      var payload = {
        planPrefix: prefixAttr,
        section: section,
        items: items,
        userId: apiConfig.userId || undefined,
        phone: apiConfig.phone || undefined,
      };
      fetch(apiConfig.apiBase + '/api/plan-todos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(function () {});
    }
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function renderSection(accordion) {
    var section = accordion.getAttribute('data-section');
    if (!section) return;
    var listEl = accordion.querySelector('.bday-coord-todo-list');
    if (!listEl) return;
    var items = getItems(section);
    var sorted = items.slice().sort(function (a, b) {
      return (a.checked ? 1 : 0) - (b.checked ? 1 : 0);
    });
    listEl.innerHTML = '';
    sorted.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'bday-coord-todo-item' + (item.checked ? ' is-checked' : '');
      row.setAttribute('role', 'listitem');
      row.innerHTML =
        '<label class="bday-coord-todo-label">' +
          '<input type="checkbox" class="bday-coord-todo-cb" ' + (item.checked ? 'checked' : '') + ' />' +
          '<span class="bday-coord-todo-text">' + escapeHtml(item.text) + '</span>' +
        '</label>' +
        '<div class="bday-coord-todo-btns">' +
          '<button type="button" class="bday-coord-edit" aria-label="Edit">Edit</button>' +
          '<button type="button" class="bday-coord-delete" aria-label="Delete">Delete</button>' +
        '</div>';
      listEl.appendChild(row);
      var cb = row.querySelector('.bday-coord-todo-cb');
      var textEl = row.querySelector('.bday-coord-todo-text');
      var editBtn = row.querySelector('.bday-coord-edit');
      var deleteBtn = row.querySelector('.bday-coord-delete');

      cb.addEventListener('change', function () {
        item.checked = cb.checked;
        save(section, items);
        renderSection(accordion);
      });

      editBtn.addEventListener('click', function () {
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'bday-coord-todo-input';
        input.value = item.text;
        textEl.replaceWith(input);
        input.focus();
        editBtn.style.display = 'none';
        function commit() {
          var newText = (input.value || '').trim();
          if (newText) item.text = newText;
          save(section, items);
          renderSection(accordion);
        }
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') input.blur();
        });
      });

      deleteBtn.addEventListener('click', function () {
        var i = items.indexOf(item);
        if (i !== -1) items.splice(i, 1);
        save(section, items);
        renderSection(accordion);
      });
    });
  }

  function getItems(section) {
    var items = load(section);
    return items || [];
  }

  function renderAll() {
    accordions.forEach(function (accordion) {
      var section = accordion.getAttribute('data-section');
      renderSection(accordion);

      // Setup add button
      var addBtn = accordion.querySelector('.bday-coord-add');
      if (addBtn) {
        // Remove old listener by cloning
        var newAddBtn = addBtn.cloneNode(true);
        addBtn.parentNode.replaceChild(newAddBtn, addBtn);

        newAddBtn.addEventListener('click', function () {
          var text = (prompt('New todo:') || '').trim();
          if (!text) return;
          var items = getItems(section);
          items.push({ text: text, checked: false });
          save(section, items);
          renderSection(accordion);
        });
      }
    });
  }

  // Load from server first, then render
  if (apiConfig.apiBase && (apiConfig.userId || apiConfig.phone)) {
    isLoadingFromServer = true;

    var sectionNames = Array.from(accordions).map(function (a) { return a.getAttribute('data-section'); });
    var allUrl = apiConfig.apiBase + '/api/plan-todos/all?planPrefix=' + encodeURIComponent(prefixAttr) +
      '&userId=' + encodeURIComponent(apiConfig.userId) + '&phone=' + encodeURIComponent(apiConfig.phone);

    fetch(allUrl, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.sections && typeof data.sections === 'object') {
          var sectionsObj = data.sections;
          var hasServerData = false;

          // First, update cache with server data
          sectionNames.forEach(function (section) {
            if (sectionsObj[section] != null && Array.isArray(sectionsObj[section])) {
              sectionCache[section] = sectionsObj[section];
              try {
                localStorage.setItem(storagePrefix + section, JSON.stringify(sectionsObj[section]));
              } catch (e) {}
              hasServerData = true;
            }
          });

          // If server had data for any section, use it
          if (hasServerData) {
            // For sections without server data, use defaults
            sectionNames.forEach(function (section) {
              if (sectionCache[section] === undefined) {
                var def = defaults[section];
                if (def) {
                  sectionCache[section] = def.map(function (text) { return { text: text, checked: false }; });
                } else {
                  sectionCache[section] = [];
                }
              }
            });
          }
        }
        isLoadingFromServer = false;
      })
      .catch(function (err) {
        console.error('Failed to load from server:', err);
        isLoadingFromServer = false;
      })
      .then(function () {
        renderAll();
      });
  } else {
    // Not logged in, just render from local storage/defaults
    renderAll();
  }
}

function initPlanChecklists() {
  document.querySelectorAll('.bday-coord-accordions[data-plan-prefix]').forEach(runPlanChecklistsForContainer);
}

// Gold confetti when viewing the birthday party page — more confetti, longer show
function fireBirthdayConfetti() {
  var path = (window.location && window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '';
  var page = path.split('/').pop() || '';
  if (page !== 'birthday-party' && page !== 'birthday-party.html') return;
  if (typeof confetti !== 'function') return;
  var golds = ['#FFD700', '#FFC700', '#FFDF00', '#DAA520', '#B8860B', '#F0E68C', '#E9D084', '#C5B358', '#CFB53B'];
  var count = 0;
  var maxBursts = 6;
  var interval = 380;
  function burst() {
    confetti({
      particleCount: 180,
      spread: 100,
      origin: { y: 0 },
      colors: golds,
      ticks: 400,
    });
    confetti({
      particleCount: 80,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.6 },
      colors: golds,
      ticks: 400,
    });
    confetti({
      particleCount: 80,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.6 },
      colors: golds,
      ticks: 400,
    });
    count += 1;
    if (count < maxBursts) setTimeout(burst, interval);
  }
  burst();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () {
    fireBirthdayConfetti();
    initBdayRsvpModal();
    initPlanChecklists();
  });
} else {
  fireBirthdayConfetti();
  initBdayRsvpModal();
  initPlanChecklists();
}
window.addEventListener('gradzilla-soft-nav-done', function (e) {
  var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
  if (url.indexOf('birthday-party') !== -1 && url.indexOf('coordination') === -1) {
    fireBirthdayConfetti();
    initBdayRsvpModal();
  }
  initPlanChecklists();
});

// Dropdown nav: click to toggle, close on outside click
document.querySelectorAll('.nav-trigger').forEach(function (trigger) {
  trigger.addEventListener('click', function (e) {
    e.stopPropagation();
    var open = this.getAttribute('aria-expanded') === 'true';
    document.querySelectorAll('.nav-dropdown.is-open').forEach(function (d) {
      d.classList.remove('is-open');
      d.querySelector('.nav-trigger').setAttribute('aria-expanded', 'false');
    });
    if (!open) {
      this.closest('.nav-dropdown').classList.add('is-open');
      this.setAttribute('aria-expanded', 'true');
    }
  });
});

document.addEventListener('click', function () {
  document.querySelectorAll('.nav-dropdown.is-open').forEach(function (d) {
    d.classList.remove('is-open');
    d.querySelector('.nav-trigger').setAttribute('aria-expanded', 'false');
  });
});

document.addEventListener('click', function (e) {
  var btn = e.target.closest('.cta-header, .cta-primary');
  if (btn) {
    e.preventDefault();
    alert('Sign up coming soon! Stay tuned.');
    return;
  }
  var anchor = e.target.closest('a[href="#events"]');
  if (anchor) {
    var el = document.getElementById('events');
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.pushState(null, '', '#events');
    }
  }
});
