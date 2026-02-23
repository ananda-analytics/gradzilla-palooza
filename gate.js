(function () {
  var STORAGE_KEY = 'gradzilla_contact_done';
  // Node.js backend: set via Netlify env GRADZILLA_API_URL (injected at build), or same-origin
  var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
  var API_BASE = (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  var API_URL = API_BASE + '/api/register';

  if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1') {
    return;
  }

  var overlay = document.createElement('div');
  overlay.id = 'gradzilla-gate-overlay';
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'gradzilla-gate-title');
  overlay.setAttribute('role', 'dialog');

  overlay.innerHTML =
    '<div id="gradzilla-gate-box">' +
      '<h2 id="gradzilla-gate-title">Welcome to Ananda\'s Gradzilla Palooza</h2>' +
      '<p>Sign in so that Ananda can keep you updated about all the exciting festivities ahead.<br /><br />Note, your data is protected and will not be used for any exploitative purposes. Ananda literally built this website herself 🦥.</p>' +
      '<form id="gradzilla-gate-form" novalidate>' +
        '<label for="gradzilla-first">First name</label>' +
        '<input type="text" id="gradzilla-first" name="firstName" required autocomplete="given-name" />' +
        '<label for="gradzilla-last">Last name</label>' +
        '<input type="text" id="gradzilla-last" name="lastName" required autocomplete="family-name" />' +
        '<label for="gradzilla-phone">Phone number</label>' +
        '<input type="tel" id="gradzilla-phone" name="phone" required autocomplete="tel" />' +
        '<label for="gradzilla-email">Email address</label>' +
        '<input type="email" id="gradzilla-email" name="email" required autocomplete="email" />' +
        '<button type="submit">Continue</button>' +
        '<p id="gradzilla-gate-error" role="alert"></p>' +
      '</form>' +
    '</div>';

  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/gate.css';
  document.head.appendChild(link);

  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  var form = document.getElementById('gradzilla-gate-form');
  var errorEl = document.getElementById('gradzilla-gate-error');

  function updateFieldFilled(input) {
    if ((input.value || '').trim().length > 0) {
      input.classList.add('gate-field-filled');
    } else {
      input.classList.remove('gate-field-filled');
    }
  }
  var inputs = form.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"]');
  inputs.forEach(function (input) {
    input.addEventListener('input', function () { updateFieldFilled(input); });
    input.addEventListener('change', function () { updateFieldFilled(input); });
    updateFieldFilled(input);
  });
  setTimeout(function () {
    inputs.forEach(function (input) { updateFieldFilled(input); });
  }, 100);
  setTimeout(function () {
    inputs.forEach(function (input) { updateFieldFilled(input); });
  }, 500);

  function hideGate() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, '1');
    }
    overlay.setAttribute('hidden', '');
    document.body.style.overflow = '';
    window.scrollTo(0, 0);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorEl.textContent = '';
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;

    var payload = {
      firstName: (document.getElementById('gradzilla-first').value || '').trim(),
      lastName: (document.getElementById('gradzilla-last').value || '').trim(),
      phone: (document.getElementById('gradzilla-phone').value || '').trim(),
      email: (document.getElementById('gradzilla-email').value || '').trim(),
    };

    if (!payload.firstName || !payload.lastName || !payload.phone || !payload.email) {
      errorEl.textContent = 'Please fill in all fields.';
      btn.disabled = false;
      return;
    }

    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        return res.json()
          .then(function (data) {
            if (res.ok && data && data.ok) {
              hideGate();
            } else {
              errorEl.textContent = (data && data.error) || 'Something went wrong. Try again.';
            }
          })
          .catch(function () {
            errorEl.textContent = 'Something went wrong. Try again.';
          });
      })
      .catch(function () {
        errorEl.textContent = 'Network error. Check your connection and try again.';
      })
      .finally(function () {
        btn.disabled = false;
      });
  });
})();
