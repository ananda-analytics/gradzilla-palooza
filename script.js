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
    var countWrap = document.getElementById('bday-rsvp-plus-ones-count-wrap');
    var countInput = document.getElementById('bday-rsvp-plus-ones-count');
    var interestRadios = form.querySelectorAll('input[name="plus-ones-interest"]');
    function togglePlusOnesCount() {
      var interest = (form.querySelector('input[name="plus-ones-interest"]:checked') || {}).value;
      if (countWrap) countWrap.hidden = interest !== 'yes';
      if (interest === 'no' && countInput) countInput.value = '0';
    }
    interestRadios.forEach(function (r) {
      r.addEventListener('change', togglePlusOnesCount);
    });
    togglePlusOnesCount();
    var stepBtns = form.querySelectorAll('.bday-rsvp-step');
    if (countInput && stepBtns.length >= 2) {
      stepBtns[0].addEventListener('click', function () {
        var n = parseInt(countInput.value, 10) || 0;
        countInput.value = Math.max(0, n - 1);
      });
      stepBtns[1].addEventListener('click', function () {
        var n = parseInt(countInput.value, 10) || 0;
        countInput.value = n + 1;
      });
    }
    form.onsubmit = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var attendance = (form.querySelector('input[name="attendance"]:checked') || {}).value;
      var plusOnesInterest = (form.querySelector('input[name="plus-ones-interest"]:checked') || {}).value;
      if (!attendance || !plusOnesInterest) {
        alert('Please answer both questions.');
        return;
      }
      var plusOnesCount = 0;
      if (plusOnesInterest === 'yes' && countInput) {
        plusOnesCount = Math.max(0, parseInt(countInput.value, 10) || 0);
      }
      var userId = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_id') : '';
      var phone = typeof localStorage !== 'undefined' ? localStorage.getItem('gradzilla_user_phone') : '';
      if (!userId && !phone) {
        alert('Please sign in first (refresh and complete the welcome form).');
        return;
      }
      var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
      var apiBase = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
      var payload = { attendance: attendance, plusOnesInterest: plusOnesInterest, plusOnesCount: plusOnesCount };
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

// Birthday party: Add to calendar (ICS download for device calendar)
function initBdayAddToCalendar() {
  var btn = document.getElementById('bday-add-to-calendar');
  if (!btn) return;
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('bday-add-to-calendar');
  newBtn.addEventListener('click', function () {
    function escapeIcs(s) {
      return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    }
    function formatIcsDateLocal(y, m, d, h, min) {
      return y + String(m).padStart(2, '0') + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + String(min).padStart(2, '0') + '00';
    }
    var tz = 'America/New_York';
    var start = [2026, 4, 18, 19, 0];
    var end = [2026, 4, 18, 23, 0];
    var ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Gradzilla Palooza//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:24k-gold-party-2026@gradzillapalooza',
      'DTSTAMP:' + formatIcsDateLocal(2026, 1, 1, 12, 0) + 'Z',
      'DTSTART;TZID=' + tz + ':' + formatIcsDateLocal(start[0], start[1], start[2], start[3], start[4]),
      'DTEND;TZID=' + tz + ':' + formatIcsDateLocal(end[0], end[1], end[2], end[3], end[4]),
      'SUMMARY:' + escapeIcs('24K Gold Theme Party – Ananda'),
      'LOCATION:' + escapeIcs('New City, NY'),
      'DESCRIPTION:' + escapeIcs('24th Birthday Party. Gradzilla Palooza.'),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    var blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '24k-gold-party.ics';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
}

// Gradweek Boston: Add all events to calendar (ICS download)
function initGradweekAddToCalendar() {
  var btn = document.getElementById('gradweek-add-to-calendar');
  if (!btn) return;
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('gradweek-add-to-calendar');
  newBtn.addEventListener('click', function () {
    function escapeIcs(s) {
      return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    }
    function formatIcsDateLocal(y, m, d, h, min) {
      return y + String(m).padStart(2, '0') + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + String(min).padStart(2, '0') + '00';
    }
    var tz = 'America/New_York';
    var events = [
      { uid: 'tech-grad-2026@gradzillapalooza', start: [2026, 4, 26, 9, 0], end: [2026, 4, 26, 11, 0], summary: 'Tech Graduation – Ananda', location: 'Leader Bank Pavilion, Boston, MA 02210', description: 'Northeastern University Tech Graduation. Gradzilla Palooza.' },
      { uid: 'fenway-grad-2026@gradzillapalooza', start: [2026, 4, 29, 9, 0], end: [2026, 4, 29, 11, 0], summary: 'Fenway Graduation – Ananda', location: 'Fenway Park, Boston, MA 02215', description: 'Northeastern University Fenway graduation. Gradzilla Palooza.' }
    ];
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gradzilla Palooza//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    events.forEach(function (e) {
      var startStr = formatIcsDateLocal(e.start[0], e.start[1], e.start[2], e.start[3], e.start[4]);
      var endStr = formatIcsDateLocal(e.end[0], e.end[1], e.end[2], e.end[3], e.end[4]);
      ics.push('BEGIN:VEVENT');
      ics.push('UID:' + e.uid);
      ics.push('DTSTAMP:' + formatIcsDateLocal(2026, 1, 1, 12, 0) + 'Z');
      ics.push('DTSTART;TZID=' + tz + ':' + startStr);
      ics.push('DTEND;TZID=' + tz + ':' + endStr);
      ics.push('SUMMARY:' + escapeIcs(e.summary));
      ics.push('LOCATION:' + escapeIcs(e.location));
      ics.push('DESCRIPTION:' + escapeIcs(e.description));
      ics.push('END:VEVENT');
    });
    ics.push('END:VCALENDAR');
    var blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'gradzilla-boston-events.ics';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
}

// Jamaica Grad Party: Add to calendar (ICS download)
function initJaGradAddToCalendar() {
  var btn = document.getElementById('ja-grad-add-to-calendar');
  if (!btn) return;
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('ja-grad-add-to-calendar');
  newBtn.addEventListener('click', function () {
    function escapeIcs(s) {
      return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    }
    function formatIcsDateLocal(y, m, d, h, min) {
      return y + String(m).padStart(2, '0') + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + String(min).padStart(2, '0') + '00';
    }
    var tz = 'America/Jamaica';
    var start = [2026, 6, 20, 13, 0];
    var end = [2026, 6, 20, 18, 0];
    var ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gradzilla Palooza//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:all-white-beach-party-2026@gradzillapalooza',
      'DTSTAMP:' + formatIcsDateLocal(2026, 1, 1, 12, 0) + 'Z',
      'DTSTART;TZID=' + tz + ':' + formatIcsDateLocal(start[0], start[1], start[2], start[3], start[4]),
      'DTEND;TZID=' + tz + ':' + formatIcsDateLocal(end[0], end[1], end[2], end[3], end[4]),
      'SUMMARY:' + escapeIcs('All White Beach Party – Ananda'),
      'LOCATION:' + escapeIcs('St. Catherine, Jamaica'),
      'DESCRIPTION:' + escapeIcs('Grad Party in Jamaica. Gradzilla Palooza.'),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    var blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'all-white-beach-party-ja.ics';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
}

// NY Grad Party: Add to calendar (ICS download)
function initNyGradAddToCalendar() {
  var btn = document.getElementById('ny-grad-add-to-calendar');
  if (!btn) return;
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('ny-grad-add-to-calendar');
  newBtn.addEventListener('click', function () {
    function escapeIcs(s) {
      return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    }
    function formatIcsDateLocal(y, m, d, h, min) {
      return y + String(m).padStart(2, '0') + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + String(min).padStart(2, '0') + '00';
    }
    var tz = 'America/New_York';
    var start = [2026, 5, 31, 13, 0];
    var end = [2026, 5, 31, 18, 0];
    var ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gradzilla Palooza//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:sports-grad-party-2026@gradzillapalooza',
      'DTSTAMP:' + formatIcsDateLocal(2026, 1, 1, 12, 0) + 'Z',
      'DTSTART;TZID=' + tz + ':' + formatIcsDateLocal(start[0], start[1], start[2], start[3], start[4]),
      'DTEND;TZID=' + tz + ':' + formatIcsDateLocal(end[0], end[1], end[2], end[3], end[4]),
      'SUMMARY:' + escapeIcs('Tournament Theme Grad Party – Ananda'),
      'LOCATION:' + escapeIcs('New City, NY 10956'),
      'DESCRIPTION:' + escapeIcs('Grad Party in NY. Gradzilla Palooza.'),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    var blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'sports-grad-party-ny.ics';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
}

function initGradweekRsvpModal() {
  var modal = document.getElementById('gradweek-rsvp-modal');
  var btn = document.getElementById('gradweek-join-cta');
  var form = document.getElementById('gradweek-rsvp-form');
  if (!btn || !modal) return;
  var closeBtn = modal.querySelector('.gradweek-rsvp-close');
  function openModal(e) {
    if (e) e.preventDefault();
    modal.removeAttribute('hidden');
  }
  function closeModal() { modal.setAttribute('hidden', ''); }
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('gradweek-join-cta');
  newBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  if (form) {
    form.onsubmit = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var checked = form.querySelectorAll('input[name="dates"]:checked');
      var datesInterested = [].map.call(checked, function (el) { return el.value; });
      if (datesInterested.length === 0) {
        alert('Please select at least one date (Apr 25 – May 1).');
        return;
      }
      var attendanceEl = form.querySelector('input[name="attendance"]:checked');
      var attendance = attendanceEl ? attendanceEl.value : '';
      if (!attendance) {
        alert('Please choose whether you are able to attend (Yes, No, or Maybe).');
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
      var payload = { datesInterested: datesInterested, attendance: attendance };
      if (userId) payload.userId = userId;
      else payload.phone = phone;
      fetch(apiBase + '/api/gradweek-rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) {
            alert('Thanks! We\'ve recorded your dates. Ananda will be in touch.');
            closeModal();
          } else {
            alert((data && data.error) || 'Something went wrong. Try again.');
          }
        })
        .catch(function () { alert('Network error. Try again.'); });
    });
  }
}

function initJaGradPartyRsvpModal() {
  var modal = document.getElementById('ja-grad-rsvp-modal');
  var btn = document.getElementById('ja-grad-rsvp-btn');
  var form = document.getElementById('ja-grad-rsvp-form');
  if (!btn || !modal) return;
  var closeBtn = modal.querySelector('.ny-grad-rsvp-close');
  function openModal(e) {
    if (e) e.preventDefault();
    modal.removeAttribute('hidden');
  }
  function closeModal() { modal.setAttribute('hidden', ''); }
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('ja-grad-rsvp-btn');
  newBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  if (form) {
    form.onsubmit = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var attendanceEl = form.querySelector('input[name="ja-attendance"]:checked');
      var stayEl = form.querySelector('input[name="ja-stayOvernight"]:checked');
      var attendance = attendanceEl ? attendanceEl.value : '';
      var stayOvernight = stayEl ? stayEl.value : '';
      if (!attendance || !stayOvernight) {
        alert('Please answer both questions.');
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
      var payload = { attendance: attendance, stayOvernight: stayOvernight };
      if (userId) payload.userId = userId; else payload.phone = phone;
      fetch(apiBase + '/api/ja-grad-party-rsvp', {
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

function initNyGradPartyRsvpModal() {
  var modal = document.getElementById('ny-grad-rsvp-modal');
  var btn = document.getElementById('ny-grad-rsvp-btn');
  var form = document.getElementById('ny-grad-rsvp-form');
  var wheelWrap = document.getElementById('ny-grad-wheel-wrap');
  var wheelResult = document.getElementById('ny-grad-wheel-result');
  if (!btn || !modal) return;
  var closeBtn = modal.querySelector('.ny-grad-rsvp-close');
  function openModal(e) {
    if (e) e.preventDefault();
    if (wheelWrap) wheelWrap.setAttribute('hidden', '');
    if (wheelResult) wheelResult.textContent = '';
    modal.removeAttribute('hidden');
  }
  function closeModal() { modal.setAttribute('hidden', ''); }
  btn.replaceWith(btn.cloneNode(true));
  var newBtn = document.getElementById('ny-grad-rsvp-btn');
  newBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  if (form) {
    form.onsubmit = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var rsvpEl = form.querySelector('input[name="rsvp"]:checked');
      var rsvpResponse = rsvpEl ? rsvpEl.value : '';
      var bringingChild = !!form.querySelector('input[name="bringingChild"]:checked');
      var bringingPet = !!form.querySelector('input[name="bringingPet"]:checked');
      var bringingPlusOne = !!form.querySelector('input[name="bringingPlusOne"]:checked');
      var whoEl = form.querySelector('input[name="who"]');
      var who = whoEl ? whoEl.value.trim() : '';
      var familyEl = form.querySelector('input[name="family"]:checked');
      var familySelection = familyEl ? familyEl.value : '';
      if (!rsvpResponse || !familySelection) {
        alert('Please choose attendance and family.');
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
      var teams = ['Francis', 'Smith-Rickard', 'Parker'];
      function doPost(team) {
        var payload = {
          rsvpResponse: rsvpResponse,
          bringingChild: bringingChild,
          bringingPet: bringingPet,
          bringingPlusOne: bringingPlusOne,
          who: who,
          familySelection: familySelection,
          team: team,
        };
        if (userId) payload.userId = userId;
        else payload.phone = phone;
        fetch(apiBase + '/api/ny-grad-party-rsvp', {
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
      }
      if (familySelection === 'Friend') {
        if (!wheelWrap || !wheelResult) { doPost(teams[Math.floor(Math.random() * 3)]); return; }
        wheelWrap.removeAttribute('hidden');
        var chosenTeam = teams[Math.floor(Math.random() * 3)];
        wheelResult.textContent = 'Spinning…';
        var wheelEl = document.getElementById('ny-grad-wheel');
        if (wheelEl) {
          wheelEl.style.transition = 'none';
          wheelEl.style.transform = 'rotate(0deg)';
          wheelEl.offsetHeight;
          wheelEl.style.transition = 'transform 2.2s cubic-bezier(0.2, 0.8, 0.3, 1)';
          var spins = 4 + Math.random() * 3;
          var baseAngle = chosenTeam === 'Francis' ? 300 : chosenTeam === 'Smith-Rickard' ? 180 : 60;
          var finalAngle = 360 * spins + baseAngle;
          wheelEl.style.transform = 'rotate(-' + finalAngle + 'deg)';
        }
        setTimeout(function () {
          wheelResult.textContent = "You're on Team " + chosenTeam + "!";
          setTimeout(function () { doPost(chosenTeam); }, 400);
        }, 2300);
      } else {
        var team = familySelection === 'Smith-Rickards' ? 'Smith-Rickard' : familySelection;
        doPost(team);
      }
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
  gradzilla_website: {},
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
  return { apiBase: apiBase };
}

function escapeHtml(s) {
  var div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function runPlanChecklistsForContainer(container) {
  var planPrefix = container.getAttribute('data-plan-prefix');
  if (!planPrefix) return;
  var apiConfig = getPlanTodoApiConfig();
  var defaults = PLAN_DEFAULTS[planPrefix] || {};
  var loadInProgress = false;

  function ensureAccordions() {
    if (!apiConfig.apiBase) return Promise.resolve(null);
    return fetch(apiConfig.apiBase + '/api/plan-accordions/ensure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planPrefix: planPrefix }),
    }).then(function (r) { return r.json(); });
  }

  function fetchAccordions() {
    if (!apiConfig.apiBase) return Promise.resolve({ ok: false });
    return fetch(apiConfig.apiBase + '/api/plan-accordions?planPrefix=' + encodeURIComponent(planPrefix), { cache: 'no-store' })
      .then(function (r) { return r.json(); });
  }

  function fetchTodos() {
    if (!apiConfig.apiBase) return Promise.resolve({ ok: false, todos: [] });
    return fetch(apiConfig.apiBase + '/api/plan-todos?planPrefix=' + encodeURIComponent(planPrefix) + '&_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); });
  }

  function seedDefaultTodosIfEmpty(accordionsList, todosList) {
    if (todosList.length > 0) return Promise.resolve();
    var toCreate = [];
    accordionsList.forEach(function (acc) {
      var defItems = defaults[acc.sectionId];
      if (Array.isArray(defItems)) {
        defItems.forEach(function (text) {
          toCreate.push({ planPrefix: planPrefix, accordionId: acc._id, text: text, checked: false });
        });
      }
    });
    if (toCreate.length === 0 || !apiConfig.apiBase) return Promise.resolve();
    return toCreate.reduce(function (p, body) {
      return p.then(function () {
        return fetch(apiConfig.apiBase + '/api/plan-todos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      });
    }, Promise.resolve()).then(function () { return fetchTodos(); });
  }

  function todosByAccordion(todos) {
    var byAcc = {};
    todos.forEach(function (t) {
      var id = (t.accordionId && t.accordionId._id) ? t.accordionId._id : t.accordionId;
      var key = id != null ? String(id) : '';
      if (!byAcc[key]) byAcc[key] = [];
      byAcc[key].push(t);
    });
    Object.keys(byAcc).forEach(function (id) {
      byAcc[id].sort(function (a, b) {
        var ac = (a.checked ? 1 : 0);
        var bc = (b.checked ? 1 : 0);
        if (ac !== bc) return ac - bc;
        return (a.order || 0) - (b.order || 0);
      });
    });
    return byAcc;
  }

  function renderTodoRow(listEl, todo, accordionId, onUpdate) {
    var text = (todo.text != null) ? String(todo.text) : '';
    var checked = Boolean(todo.checked);
    var todoId = todo._id;
    var row = document.createElement('div');
    row.className = 'bday-coord-todo-item' + (checked ? ' is-checked' : '');
    row.setAttribute('role', 'listitem');
    row.setAttribute('data-todo-id', todoId);
    row.innerHTML =
      '<label class="bday-coord-todo-label">' +
        '<input type="checkbox" class="bday-coord-todo-cb" ' + (checked ? 'checked' : '') + ' />' +
        '<span class="bday-coord-todo-text">' + escapeHtml(text) + '</span>' +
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
      if (!apiConfig.apiBase) return;
      fetch(apiConfig.apiBase + '/api/plan-todos/' + todoId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checked: cb.checked }),
      }).then(function () { if (onUpdate) onUpdate(); });
      row.classList.toggle('is-checked', cb.checked);
    });

    editBtn.addEventListener('click', function () {
      var input = document.createElement('input');
      input.type = 'text';
      input.className = 'bday-coord-todo-input';
      input.value = text;
      textEl.replaceWith(input);
      input.focus();
      editBtn.style.display = 'none';
      function commit() {
        var newText = (input.value || '').trim();
        if (!apiConfig.apiBase) {
          if (onUpdate) onUpdate();
          return;
        }
        if (newText) {
          fetch(apiConfig.apiBase + '/api/plan-todos/' + todoId, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: newText }),
          }).then(function () { if (onUpdate) onUpdate(); });
          text = newText;
        }
        textEl.textContent = text;
        input.replaceWith(textEl);
        editBtn.style.display = '';
      }
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
    });

    deleteBtn.addEventListener('click', function () {
      if (!apiConfig.apiBase) return;
      fetch(apiConfig.apiBase + '/api/plan-todos/' + todoId, { method: 'DELETE' })
        .then(function () { row.remove(); if (onUpdate) onUpdate(); });
    });
  }

  function renderAccordion(acc, todosForAcc, refreshAll) {
    var accId = acc._id;
    var details = document.createElement('details');
    details.className = 'bday-coord-accordion';
    details.setAttribute('data-accordion-id', accId);
    details.setAttribute('data-section-id', acc.sectionId || '');
    var summary = document.createElement('summary');
    var labelSpan = document.createElement('span');
    labelSpan.className = 'bday-coord-accordion-label';
    labelSpan.textContent = acc.label || acc.sectionId || 'Section';
    summary.appendChild(labelSpan);
    var sectionActions = document.createElement('span');
    sectionActions.className = 'bday-coord-accordion-actions';
    sectionActions.innerHTML = '<button type="button" class="bday-coord-edit-section" aria-label="Edit section">Edit</button> <button type="button" class="bday-coord-delete-section" aria-label="Delete section">Delete</button>';
    summary.appendChild(sectionActions);
    details.appendChild(summary);
    var listEl = document.createElement('div');
    listEl.className = 'bday-coord-todo-list';
    listEl.setAttribute('role', 'list');
    details.appendChild(listEl);
    var actionsDiv = document.createElement('div');
    actionsDiv.className = 'bday-coord-actions';
    var addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'bday-coord-add';
    addBtn.textContent = 'Add todo';
    actionsDiv.appendChild(addBtn);
    details.appendChild(actionsDiv);

    var currentTodos = todosForAcc || [];
    function refreshList() {
      listEl.innerHTML = '';
      var byAcc = todosByAccordion(currentTodos);
      var list = byAcc[String(accId)] || [];
      list.forEach(function (t) {
        renderTodoRow(listEl, t, accId, refreshAll || function () {});
      });
    }
    refreshList();

    addBtn.addEventListener('click', function () {
      var text = (prompt('New todo:') || '').trim();
      if (!text || !apiConfig.apiBase) return;
      var accordionIdStr = (accId != null && typeof accId.toString === 'function') ? accId.toString() : String(accId);
      addBtn.disabled = true;
      addBtn.textContent = 'Adding…';
      fetch(apiConfig.apiBase + '/api/plan-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planPrefix: planPrefix, accordionId: accordionIdStr, text: text, checked: false }),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && data.ok) {
            if (refreshAll) {
              refreshAll();
            } else {
              if (data.todo) currentTodos.push(data.todo);
              refreshList();
              addBtn.disabled = false;
              addBtn.textContent = 'Add todo';
            }
          } else {
            addBtn.disabled = false;
            addBtn.textContent = 'Add todo';
            alert((data && data.error) || 'Could not add todo. Try again.');
          }
        })
        .catch(function (err) {
          addBtn.disabled = false;
          addBtn.textContent = 'Add todo';
          console.error('Add todo failed:', err);
          alert('Network error. Could not add todo. Try again.');
        });
    });

    sectionActions.querySelector('.bday-coord-edit-section').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var newLabel = (prompt('Section name:', acc.label || '') || '').trim();
      if (!newLabel || !apiConfig.apiBase) return;
      fetch(apiConfig.apiBase + '/api/plan-accordions/' + accId, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newLabel }),
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (data && data.ok) summary.querySelector('.bday-coord-accordion-label').textContent = newLabel;
      });
    });

    sectionActions.querySelector('.bday-coord-delete-section').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!confirm('Delete this section and all its todos?')) return;
      if (!apiConfig.apiBase) return;
      fetch(apiConfig.apiBase + '/api/plan-accordions/' + accId, { method: 'DELETE' })
        .then(function () { details.remove(); });
    });

    return details;
  }

  function render(accordionsList, todosList) {
    var todos = todosList || [];
    function refreshAll() {
      fetchTodos().then(function (data) {
        if (data && data.ok && Array.isArray(data.todos)) render(accordionsList, data.todos);
      });
    }
    var byAcc = todosByAccordion(todos);
    container.innerHTML = '';
    accordionsList.forEach(function (acc) {
      var accId = acc._id;
      var list = byAcc[accId] || [];
      container.appendChild(renderAccordion(acc, todos, refreshAll));
    });
    var addSectionWrap = document.createElement('div');
    addSectionWrap.className = 'bday-coord-add-section-wrap';
    var addSectionBtn = document.createElement('button');
    addSectionBtn.type = 'button';
    addSectionBtn.className = 'bday-coord-add-section';
    addSectionBtn.textContent = 'Add section';
    addSectionWrap.appendChild(addSectionBtn);
    container.appendChild(addSectionWrap);

    addSectionBtn.addEventListener('click', function () {
      var sectionId = (prompt('Section ID (e.g. my-section, no spaces):') || '').trim().replace(/\s+/g, '-');
      var label = (prompt('Section label (display name):', sectionId) || '').trim();
      if (!sectionId || !label || !apiConfig.apiBase) return;
      fetch(apiConfig.apiBase + '/api/plan-accordions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planPrefix: planPrefix, sectionId: sectionId, label: label }),
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (data && data.ok && data.accordion) {
          accordionsList.push(data.accordion);
          render(accordionsList, todosList);
        } else {
          alert((data && data.error) || 'Could not add section');
        }
      });
    });
  }

  function loadAndRender() {
    if (loadInProgress) return;
    loadInProgress = true;
    var staticClones = [];
    var staticNodes = container.querySelectorAll('.bday-coord-accordion[data-section]');
    if (staticNodes.length) {
      staticClones = Array.from(staticNodes).map(function (el) { return el.cloneNode(true); });
    }
    container.innerHTML = '';
    container.appendChild((function () {
      var p = document.createElement('p');
      p.className = 'bday-coord-loading-msg';
      p.textContent = 'Loading plan…';
      return p;
    })());

    ensureAccordions()
      .then(function () { return fetchAccordions(); })
      .then(function (accData) {
        if (!accData || !accData.ok || !Array.isArray(accData.accordions)) {
          accData = { ok: true, accordions: [] };
        }
        return fetchTodos().then(function (todoData) {
          var todos = (todoData && todoData.ok && Array.isArray(todoData.todos)) ? todoData.todos : [];
          return seedDefaultTodosIfEmpty(accData.accordions, todos).then(function (updated) {
            if (updated && updated.ok && Array.isArray(updated.todos)) {
              return { accordions: accData.accordions, todos: updated.todos };
            }
            return { accordions: accData.accordions, todos: todos };
          }).catch(function () {
            return { accordions: accData.accordions, todos: todos };
          });
        });
      })
      .then(function (payload) {
        loadInProgress = false;
        if (!payload) payload = { accordions: [], todos: [] };
        if (!payload.accordions || payload.accordions.length === 0) {
          container.innerHTML = '';
          staticClones.forEach(function (c) { container.appendChild(c); });
          var addWrap = document.createElement('div');
          addWrap.className = 'bday-coord-add-section-wrap';
          addWrap.innerHTML = '<p class="bday-coord-offline-msg">Connect to the server to manage sections and todos.</p>';
          container.appendChild(addWrap);
          return;
        }
        render(payload.accordions, payload.todos);
      })
      .catch(function (err) {
        loadInProgress = false;
        console.error('Plan checklists load error:', err);
        container.innerHTML = '';
        staticClones.forEach(function (c) { container.appendChild(c); });
        var addWrap = document.createElement('div');
        addWrap.className = 'bday-coord-add-section-wrap';
        addWrap.innerHTML = '<p class="bday-coord-offline-msg">Could not load plan. Check connection and try again.</p>';
        container.appendChild(addWrap);
      });
  }

  if (apiConfig.apiBase) {
    loadAndRender();
  } else {
    var staticAccordions = container.querySelectorAll('.bday-coord-accordion[data-section]');
    if (staticAccordions.length) {
      var sectionNames = Array.from(staticAccordions).map(function (a) { return a.getAttribute('data-section'); });
      var sectionCache = {};
      sectionNames.forEach(function (section) {
        sectionCache[section] = (defaults[section] || []).map(function (text) { return { text: text, checked: false }; });
      });
      var clones = Array.from(staticAccordions).map(function (accEl) {
        var section = accEl.getAttribute('data-section');
        var items = sectionCache[section] || [];
        var clone = accEl.cloneNode(true);
        clone.setAttribute('data-section-id', section);
        var listEl = clone.querySelector('.bday-coord-todo-list');
        if (listEl) {
          listEl.innerHTML = '';
          items.forEach(function (item) {
            var row = document.createElement('div');
            row.className = 'bday-coord-todo-item';
            row.innerHTML = '<label class="bday-coord-todo-label"><input type="checkbox" class="bday-coord-todo-cb" /><span class="bday-coord-todo-text">' + escapeHtml(item.text) + '</span></label>';
            listEl.appendChild(row);
          });
        }
        return clone;
      });
      container.innerHTML = '';
      clones.forEach(function (c) { container.appendChild(c); });
    }
  }
}

function initPlanChecklists() {
  document.querySelectorAll('.bday-coord-accordions[data-plan-prefix]').forEach(runPlanChecklistsForContainer);
}

// Jamaica emojis falling when viewing the Grad Party in Jamaica page
var JA_EMOJIS = ['🏝️', '🇯🇲', '🌊', '⛱️', '☀️', '🐚', '🥭'];

function fireJaEmojiFall() {
  var path = (window.location && window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '';
  var page = path.split('/').pop() || '';
  if (page !== 'ja-grad-party' && page !== 'ja-grad-party.html') return;

  var container = document.createElement('div');
  container.className = 'ja-emoji-fall-container';
  var emojiCount = 56;
  var durationMin = 5;
  var durationMax = 10;

  for (var i = 0; i < emojiCount; i++) {
    var el = document.createElement('span');
    el.className = 'ja-emoji-fall';
    el.textContent = JA_EMOJIS[Math.floor(Math.random() * JA_EMOJIS.length)];
    el.style.left = Math.random() * 100 + '%';
    el.style.animationDuration = (durationMin + Math.random() * (durationMax - durationMin)) + 's';
    el.style.animationDelay = Math.random() * 3 + 's';
    container.appendChild(el);
  }

  document.body.appendChild(container);
  setTimeout(function () {
    if (container.parentNode) container.parentNode.removeChild(container);
  }, (durationMax + 2) * 1000);
}

// Olympics emojis falling when viewing the Grad Party in NY page
var NY_OLYMPICS_EMOJIS = ['⚽️', '🏀', '🏈', '⚾️', '🏓', '🥊', '⛳️', '🤺', '🏐', '🎳', '🏆', '🥇', '🥈', '🥉'];

function fireNyOlympicsEmojiFall() {
  var path = (window.location && window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '';
  var page = path.split('/').pop() || '';
  if (page !== 'ny-grad-party' && page !== 'ny-grad-party.html') return;

  var container = document.createElement('div');
  container.className = 'olympics-emoji-fall-container';
  var emojiCount = 56;
  var durationMin = 5;
  var durationMax = 10;

  for (var i = 0; i < emojiCount; i++) {
    var el = document.createElement('span');
    el.className = 'olympics-emoji-fall';
    el.textContent = NY_OLYMPICS_EMOJIS[Math.floor(Math.random() * NY_OLYMPICS_EMOJIS.length)];
    el.style.left = Math.random() * 100 + '%';
    el.style.animationDuration = (durationMin + Math.random() * (durationMax - durationMin)) + 's';
    el.style.animationDelay = Math.random() * 3 + 's';
    container.appendChild(el);
  }

  document.body.appendChild(container);
  setTimeout(function () {
    if (container.parentNode) container.parentNode.removeChild(container);
  }, (durationMax + 2) * 1000);
}

// Mini grad caps falling when viewing the Gradweek in Boston page
var GRAD_CAP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 -960 960 960" width="24" fill="currentColor"><path d="M480-120 200-272v-240L40-600l440-240 440 240v320h-80v-276l-80 44v240L480-120Zm0-332 274-148-274-148-274 148 274 148Zm0 241 200-108v-151L480-360 280-470v151l200 108Zm0-241Zm0 90Zm0 0Z"/></svg>';

function fireGradCapFall() {
  var path = (window.location && window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '';
  var page = path.split('/').pop() || '';
  if (page !== 'gradweek-boston' && page !== 'gradweek-boston.html') return;

  var container = document.createElement('div');
  container.className = 'grad-cap-fall-container';
  var capCount = 56;
  var durationMin = 4;
  var durationMax = 8;

  for (var i = 0; i < capCount; i++) {
    var cap = document.createElement('div');
    cap.className = 'grad-cap-fall';
    cap.innerHTML = GRAD_CAP_SVG;
    cap.style.left = Math.random() * 100 + '%';
    cap.style.animationDuration = (durationMin + Math.random() * (durationMax - durationMin)) + 's';
    cap.style.animationDelay = Math.random() * 2 + 's';
    container.appendChild(cap);
  }

  document.body.appendChild(container);
  setTimeout(function () {
    if (container.parentNode) container.parentNode.removeChild(container);
  }, (durationMax + 2) * 1000);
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

// Run falling effects (confetti, grad caps, emojis) only when page is accessible (after password if required)
function runPageEffectsForUrl(url) {
  if (!url) return;
  if (url.indexOf('birthday-party') !== -1 && url.indexOf('coordination') === -1) {
    fireBirthdayConfetti();
  }
  if (url.indexOf('gradweek-boston') !== -1) {
    fireGradCapFall();
  }
  if (url.indexOf('ny-grad-party') !== -1 && url.indexOf('ny-grad-party-plan') === -1) {
    fireNyOlympicsEmojiFall();
  }
  if (url.indexOf('ja-grad-party') !== -1) {
    fireJaEmojiFall();
  }
}

function ensureGiftsScriptForUrl(url) {
  if (!url || url.indexOf('gifts') === -1) return;
  if (document.querySelector('script[data-gradzilla-gifts-script="1"]') || document.querySelector('script[src$="/gifts.js"]') || document.querySelector('script[src="gifts.js"]')) return;
  var script = document.createElement('script');
  script.src = '/gifts.js';
  script.setAttribute('data-gradzilla-gifts-script', '1');
  document.body.appendChild(script);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () {
    initBdayRsvpModal();
    initBdayAddToCalendar();
    initGradweekRsvpModal();
    initGradweekAddToCalendar();
    initNyGradPartyRsvpModal();
    initNyGradAddToCalendar();
    initJaGradPartyRsvpModal();
    initJaGradAddToCalendar();
    initPlanChecklists();
    ensureGiftsScriptForUrl(window.location.href || '');
  });
} else {
  initBdayRsvpModal();
  initBdayAddToCalendar();
  initGradweekRsvpModal();
  initGradweekAddToCalendar();
  initNyGradPartyRsvpModal();
  initNyGradAddToCalendar();
  initJaGradPartyRsvpModal();
  initJaGradAddToCalendar();
  initPlanChecklists();
  ensureGiftsScriptForUrl(window.location.href || '');
}

window.addEventListener('gradzilla-page-accessible', function (e) {
  var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
  runPageEffectsForUrl(url);
});

window.addEventListener('gradzilla-soft-nav-done', function (e) {
  var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
  ensureGiftsScriptForUrl(url);
  if (url.indexOf('birthday-party') !== -1 && url.indexOf('coordination') === -1) {
    initBdayRsvpModal();
    initBdayAddToCalendar();
  }
  if (url.indexOf('gradweek-boston') !== -1) {
    initGradweekRsvpModal();
    initGradweekAddToCalendar();
  }
  if (url.indexOf('ny-grad-party') !== -1 && url.indexOf('ny-grad-party-plan') === -1) {
    initNyGradPartyRsvpModal();
    initNyGradAddToCalendar();
  }
  if (url.indexOf('ja-grad-party') !== -1) {
    initJaGradPartyRsvpModal();
    initJaGradAddToCalendar();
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
