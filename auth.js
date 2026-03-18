(function () {
  var TOKEN_KEY = 'gradzilla_token';
  var USER_KEY = 'gradzilla_user';
  var USER_ID_KEY = 'gradzilla_user_id';
  var USER_PHONE_KEY = 'gradzilla_user_phone';

  function getApiBase() {
    var raw = (typeof window !== 'undefined' && window.GRADZILLA_API_URL) ? window.GRADZILLA_API_URL : '';
    return (raw === '{{GRADZILLA_API_URL}}' || raw === '') ? '' : raw;
  }

  function getToken() {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    } catch (e) { return null; }
  }

  function setToken(token) {
    try {
      if (typeof localStorage !== 'undefined' && token) localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {}
  }

  function clearToken() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(USER_ID_KEY);
        localStorage.removeItem(USER_PHONE_KEY);
      }
    } catch (e) {}
  }

  function getAuthHeaders() {
    var t = getToken();
    var h = { 'Content-Type': 'application/json' };
    if (t) h['Authorization'] = 'Bearer ' + t;
    return h;
  }

  function setUser(user) {
    try {
      if (typeof localStorage !== 'undefined' && user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        if (user._id) localStorage.setItem(USER_ID_KEY, user._id);
        else localStorage.removeItem(USER_ID_KEY);
        if (user.phone) localStorage.setItem(USER_PHONE_KEY, user.phone);
        else localStorage.removeItem(USER_PHONE_KEY);
      }
    } catch (e) {}
  }

  function getUser() {
    try {
      var raw = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_KEY) : null;
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function fetchMe() {
    var base = getApiBase();
    return fetch(base + '/api/me', { headers: getAuthHeaders() })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.user) {
          setUser(data.user);
          return data.user;
        }
        return null;
      })
      .catch(function () { return null; });
  }

  function updatePeopleNavVisibility() {
    var user = getUser();
    var token = getToken();
    var show = !!(token && user && user.isAdmin);
    try {
      document.querySelectorAll('.gradzilla-nav-people').forEach(function (el) {
        if (show) el.classList.add('gradzilla-nav-people-visible');
        else el.classList.remove('gradzilla-nav-people-visible');
      });
    } catch (e) {}
  }

  window.gradzillaAuth = {
    getToken: getToken,
    setToken: setToken,
    clearToken: clearToken,
    getAuthHeaders: getAuthHeaders,
    getUser: getUser,
    setUser: setUser,
    fetchMe: fetchMe,
    getApiBase: getApiBase,
    updatePeopleNavVisibility: updatePeopleNavVisibility,
  };

  function initNavVisibility() {
    updatePeopleNavVisibility();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNavVisibility);
  } else {
    initNavVisibility();
  }
})();
