(function () {
  var audio = document.createElement('audio');
  audio.id = 'bg-music';
  audio.loop = true;
  audio.preload = 'auto';
  audio.src = '/audio/party-shot.mp3';

  var svgOn = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#1f1f1f"><path d="M560-131v-82q90-26 145-100t55-168q0-94-55-168T560-749v-82q124 28 202 125.5T840-481q0 127-78 224.5T560-131ZM120-360v-240h160l200-200v640L280-360H120Zm440 40v-322q47 22 73.5 66t26.5 96q0 51-26.5 94.5T560-320ZM400-606l-86 86H200v80h114l86 86v-252ZM300-480Z"/></svg>';
  var svgOff = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#1f1f1f"><path d="M792-56 671-177q-25 16-53 27.5T560-131v-82q14-5 27.5-10t25.5-12L480-368v208L280-360H120v-240h128L56-792l56-56 736 736-56 56Zm-8-232-58-58q17-31 25.5-65t8.5-70q0-94-55-168T560-749v-82q124 28 202 125.5T840-481q0 53-14.5 102T784-288ZM650-422l-90-90v-130q47 22 73.5 66t26.5 96q0 15-2.5 29.5T650-422ZM480-592 376-696l104-104v208Zm-80 238v-94l-72-72H200v80h114l86 86Zm-36-130Z"/></svg>';

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'music-toggle';
  btn.className = 'music-toggle';
  btn.setAttribute('aria-label', 'Mute or unmute background music');
  btn.innerHTML = '<span class="music-icon music-on" aria-hidden="true">' + svgOn + '</span><span class="music-icon music-off" aria-hidden="true" hidden>' + svgOff + '</span>';

  function updateIcon() {
    var on = btn.querySelector('.music-on');
    var off = btn.querySelector('.music-off');
    if (audio.muted) {
      on.setAttribute('hidden', '');
      off.removeAttribute('hidden');
    } else {
      off.setAttribute('hidden', '');
      on.removeAttribute('hidden');
    }
  }

  btn.addEventListener('click', function () {
    audio.muted = !audio.muted;
    updateIcon();
    if (!audio.muted && audio.paused) {
      audio.play().catch(function () {});
    }
  });

  function startPlayback() {
    audio.muted = false;
    updateIcon();
    audio.play().catch(function () {
      audio.muted = true;
      updateIcon();
    });
    function tryStartOnUserGesture() {
      if (audio.paused || audio.muted) {
        audio.muted = false;
        updateIcon();
        audio.play().catch(function () {
          audio.muted = true;
          updateIcon();
        });
      }
      document.removeEventListener('click', tryStartOnUserGesture);
      document.removeEventListener('touchstart', tryStartOnUserGesture);
      document.removeEventListener('keydown', tryStartOnUserGesture);
    }
    document.addEventListener('click', tryStartOnUserGesture, { once: true, passive: true });
    document.addEventListener('touchstart', tryStartOnUserGesture, { once: true, passive: true });
    document.addEventListener('keydown', tryStartOnUserGesture, { once: true });
  }

  function init() {
    document.body.appendChild(audio);
    var header = document.querySelector('.site-header');
    if (header) {
      header.appendChild(btn);
    } else {
      document.body.appendChild(btn);
    }
    function hasAuthToken() {
      try {
        if (window.gradzillaAuth && window.gradzillaAuth.getToken) return !!window.gradzillaAuth.getToken();
      } catch (e) {}
      try {
        return typeof localStorage !== 'undefined' && !!localStorage.getItem('gradzilla_token');
      } catch (e) {}
      return false;
    }

    function gateIsShowing() {
      var overlay = document.getElementById('gradzilla-gate-overlay');
      return !!(overlay && !overlay.hasAttribute('hidden'));
    }

    // Don't autoplay while sign-in gate is shown. Only start once logged in.
    if (hasAuthToken() && !gateIsShowing()) {
      startPlayback();
    } else {
      window.addEventListener('gradzilla-gate-complete', function () {
        startPlayback();
      }, { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
