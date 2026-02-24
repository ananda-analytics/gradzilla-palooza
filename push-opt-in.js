(function () {
  var STORAGE_KEY = 'gradzilla_push_subscribed';
  var USER_ID_KEY = 'gradzilla_user_id';

  function getApiBase() {
    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) || '';
    return (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  }

  function hasPassedGate() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem('gradzilla_contact_done') === '1';
    } catch (e) {
      return false;
    }
  }

  function getUserId() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(USER_ID_KEY) : null;
    } catch (e) {
      return null;
    }
  }

  function run() {
    if (!hasPassedGate() || !getUserId()) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') return;
    } catch (e) {}

    var banner = document.createElement('div');
    banner.id = 'gradzilla-push-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Notifications');
    banner.innerHTML =
      '<p class="gradzilla-push-banner-text">Get reminders and updates from Ananda.</p>' +
      '<button type="button" class="gradzilla-push-banner-btn" id="gradzilla-push-enable">Enable notifications</button>' +
      '<button type="button" class="gradzilla-push-banner-dismiss" id="gradzilla-push-dismiss" aria-label="Dismiss">×</button>';
    banner.className = 'gradzilla-push-banner';
    document.body.appendChild(banner);

    function hideBanner() {
      banner.remove();
    }

    function markSubscribed() {
      try {
        localStorage.setItem(STORAGE_KEY, '1');
      } catch (e) {}
    }

    document.getElementById('gradzilla-push-dismiss').addEventListener('click', hideBanner);

    document.getElementById('gradzilla-push-enable').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      btn.textContent = 'Enabling…';
      var apiBase = getApiBase();

      function fail(msg) {
        btn.disabled = false;
        btn.textContent = 'Enable notifications';
        alert(msg || 'Could not enable notifications. Try again later.');
      }

      Promise.resolve()
        .then(function () {
          return Notification.requestPermission();
        })
        .then(function (permission) {
          if (permission !== 'granted') {
            fail('Notifications were not allowed.');
            return null;
          }
          return navigator.serviceWorker.register('/sw.js');
        })
        .then(function (reg) {
          if (!reg) return null;
          return reg.ready;
        })
        .then(function (reg) {
          if (!reg) return null;
          if (!apiBase) {
            fail('Server not configured for push.');
            return null;
          }
          return fetch(apiBase + '/api/push-vapid-public')
            .then(function (r) { return r.json(); })
            .then(function (data) { return { reg: reg, data: data }; });
        })
        .then(function (out) {
          if (!out || !out.data || !out.data.ok || !out.data.publicKey) {
            fail('Could not get push key.');
            return null;
          }
          return out.reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(out.data.publicKey),
          });
        })
        .then(function (subscription) {
          if (!subscription) return null;
          var sub = subscription.toJSON ? subscription.toJSON() : {
            endpoint: subscription.endpoint,
            keys: subscription.getKey && subscription.getKey ? { p256dh: btoa(String.fromCharCode.apply(null, new Uint8Array(subscription.getKey('p256dh')))), auth: btoa(String.fromCharCode.apply(null, new Uint8Array(subscription.getKey('auth')))) } : {},
          };
          if (!sub.keys) sub.keys = {};
          return fetch(apiBase + '/api/push-subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: sub, userId: getUserId() }),
          }).then(function (r) { return r.json(); });
        })
        .then(function (result) {
          if (result && result.ok) {
            markSubscribed();
            hideBanner();
          } else {
            fail((result && result.error) || 'Subscribe failed.');
          }
        })
        .catch(function (err) {
          console.error('Push opt-in error:', err);
          fail();
        });
    });
  }

  function urlBase64ToUint8Array(base64String) {
    var padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    var rawData = atob(base64);
    var outputArray = new Uint8Array(rawData.length);
    for (var i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
