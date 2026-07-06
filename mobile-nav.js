(function () {
  function run() {
    var header = document.querySelector('.site-header');
    if (!header) return;

    var hamburgerSvg = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#1f1f1f"><path d="M120-240v-80h720v80H120Zm0-200v-80h720v80H120Zm0-200v-80h720v80H120Z"/></svg>';

  var menuData = [
    { label: 'Trips', links: [
      { href: 'gradweek-boston.html', text: 'Gradweek in Boston' },
      { href: 'grad-trip-zanzibar.html', text: 'Grad Trip to Zanzibar' }
    ]},
    { label: 'Parties', links: [
      { href: 'birthday-party.html', text: '24th Birthday Party' },
      { href: 'ny-grad-party.html', text: 'Grad Party in NY' },
      { href: 'ja-grad-party.html', text: 'Grad Party in Jamaica' },
      { href: 'inauguration.html', text: 'Inauguration in NYC' }
    ]},
    { label: 'Gifts', href: 'gifts.html' },
    { label: 'Profile', href: 'profile.html' },
    { label: 'People', href: 'people.html', className: 'gradzilla-nav-people' }
  ];

  // Keep desktop nav in sync by injecting a Gifts tab if missing.
  var desktopNav = header.querySelector('.nav');
  if (desktopNav && !desktopNav.querySelector('a[href="gifts.html"]')) {
    var giftsLink = document.createElement('a');
    giftsLink.href = 'gifts.html';
    giftsLink.className = 'nav-link';
    giftsLink.textContent = 'Gifts';
    var peopleLink = desktopNav.querySelector('a[href="people.html"]');
    if (peopleLink) desktopNav.insertBefore(giftsLink, peopleLink);
    else desktopNav.appendChild(giftsLink);
  }

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-mobile-toggle';
  btn.setAttribute('aria-label', 'Open menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = hamburgerSvg;

  var panel = document.createElement('div');
  panel.className = 'nav-mobile';
  panel.setAttribute('aria-hidden', 'true');
  menuData.forEach(function (section) {
    var sectionEl = document.createElement('div');
    sectionEl.className = 'nav-mobile-section';
    if (section.href) {
      var a = document.createElement('a');
      a.href = section.href;
      a.className = 'nav-mobile-trigger nav-mobile-link';
      if (section.className) a.className += ' ' + section.className;
      a.textContent = section.label;
      sectionEl.appendChild(a);
    } else {
      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'nav-mobile-trigger';
      trigger.textContent = section.label;
      trigger.setAttribute('aria-expanded', 'false');
      var linksWrap = document.createElement('div');
      linksWrap.className = 'nav-mobile-links';
      section.links.forEach(function (link) {
        var a = document.createElement('a');
        a.href = link.href;
        a.textContent = link.text;
        linksWrap.appendChild(a);
      });
      sectionEl.appendChild(trigger);
      sectionEl.appendChild(linksWrap);
    }
    panel.appendChild(sectionEl);
  });

  function closeMenu() {
    btn.setAttribute('aria-expanded', 'false');
    panel.setAttribute('aria-hidden', 'true');
    header.classList.remove('nav-mobile-open');
    panel.querySelectorAll('.nav-mobile-section.is-open').forEach(function (s) {
      s.classList.remove('is-open');
      s.querySelector('.nav-mobile-trigger').setAttribute('aria-expanded', 'false');
    });
  }

  function openMenu() {
    btn.setAttribute('aria-expanded', 'true');
    panel.setAttribute('aria-hidden', 'false');
    header.classList.add('nav-mobile-open');
  }

  btn.addEventListener('click', function () {
    if (header.classList.contains('nav-mobile-open')) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  panel.querySelectorAll('.nav-mobile-trigger').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var section = this.closest('.nav-mobile-section');
      var isOpen = section.classList.contains('is-open');
      panel.querySelectorAll('.nav-mobile-section.is-open').forEach(function (s) {
        s.classList.remove('is-open');
        s.querySelector('.nav-mobile-trigger').setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        section.classList.add('is-open');
        this.setAttribute('aria-expanded', 'true');
      }
    });
  });

  panel.querySelectorAll('.nav-mobile-links a, .nav-mobile-link').forEach(function (a) {
    a.addEventListener('click', function () {
      closeMenu();
    });
  });

  document.addEventListener('click', function (e) {
    if (header.classList.contains('nav-mobile-open') && !header.contains(e.target)) {
      closeMenu();
    }
  });

    header.appendChild(btn);
    header.appendChild(panel);

    // Ensure admin-only People link is correctly hidden/shown in mobile menu.
    try {
      if (window.gradzillaAuth && window.gradzillaAuth.updatePeopleNavVisibility) {
        window.gradzillaAuth.updatePeopleNavVisibility();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
