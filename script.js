// Gradzilla Palooza — minimal interactions

// Gold confetti when viewing the birthday party page — more confetti, longer show
function fireBirthdayConfetti() {
  var path = (window.location && window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '';
  var page = path.split('/').pop() || '';
  if (page !== 'birthday-party' && page !== 'birthday-party.html') return;
  if (typeof confetti !== 'function') return;
  var golds = ['#FFD700', '#FFC700', '#FFDF00', '#DAA520', '#B8860B', '#F0E68C', '#E9D084', '#C5B358', '#CFB53B'];
  var count = 0;
  var maxBursts = 12;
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
  });
} else {
  fireBirthdayConfetti();
}
window.addEventListener('gradzilla-soft-nav-done', function (e) {
  var url = (e && e.detail && e.detail.url) ? e.detail.url : '';
  if (url.indexOf('birthday-party') !== -1) fireBirthdayConfetti();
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
