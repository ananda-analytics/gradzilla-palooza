/**
 * Soft navigation: load new pages via fetch and replace main/footer
 * so the document (and background audio) never unloads.
 */
(function () {
  var main = document.querySelector('main');
  var footer = document.querySelector('.site-footer');
  if (!main || !footer) return;

  function isSameOrigin(href) {
    try {
      var u = new URL(href, window.location.href);
      return u.origin === window.location.origin;
    } catch (e) {
      return false;
    }
  }

  function isInternalLink(link) {
    if (!link || link.tagName !== 'A') return false;
    var href = link.getAttribute('href');
    if (!href || href.startsWith('#') || link.target === '_blank' || link.hasAttribute('download')) return false;
    return isSameOrigin(href);
  }

  function loadPage(url, addToHistory) {
    var fullUrl = new URL(url, window.location.href).href;
    fetch(fullUrl, { headers: { 'Accept': 'text/html' } })
      .then(function (res) { return res.text(); })
      .then(function (html) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(html, 'text/html');
        var newTitle = doc.querySelector('title');
        var newBody = doc.querySelector('body');
        var newMain = doc.querySelector('main');
        var newFooter = doc.querySelector('.site-footer');
        if (newTitle && newTitle.textContent) document.title = newTitle.textContent;
        if (newBody) document.body.className = newBody.className || '';
        if (newMain) {
          main.innerHTML = newMain.innerHTML;
          main.className = newMain.className || '';
          if (newMain.id) main.id = newMain.id; else main.removeAttribute('id');
        }
        if (newFooter) footer.innerHTML = newFooter.innerHTML;
        if (addToHistory) history.pushState({ softNav: true }, '', fullUrl);
        window.scrollTo(0, 0);
        window.dispatchEvent(new CustomEvent('gradzilla-soft-nav-done', { detail: { url: fullUrl } }));
      })
      .catch(function () {
        window.location.href = fullUrl;
      });
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!isInternalLink(link)) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    loadPage(link.getAttribute('href'), true);
  });

  window.addEventListener('popstate', function () {
    loadPage(window.location.href, false);
  });
})();
