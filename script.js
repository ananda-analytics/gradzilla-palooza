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
  });
} else {
  fireBirthdayConfetti();
  initBdayRsvpModal();
}
window.addEventListener('gradzilla-soft-nav-done', function (e) {
  var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
  if (url.indexOf('birthday-party') !== -1) {
    fireBirthdayConfetti();
    initBdayRsvpModal();
  }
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
