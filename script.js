// Gradzilla Palooza — minimal interactions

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
