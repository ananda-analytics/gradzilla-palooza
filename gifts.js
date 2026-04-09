(function () {
  function getApiBase() {
    if (window.gradzillaAuth) return window.gradzillaAuth.getApiBase();
    return '';
  }

  function getAuthHeaders() {
    try {
      return window.gradzillaAuth ? window.gradzillaAuth.getAuthHeaders() : { 'Content-Type': 'application/json' };
    } catch (e) {
      return { 'Content-Type': 'application/json' };
    }
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s == null ? '' : String(s);
    return div.innerHTML;
  }

  function isGiftsPage() {
    var path = (window.location && window.location.pathname) ? window.location.pathname : '';
    return path.indexOf('gifts') !== -1;
  }

  function renderList(items, isAdmin) {
    var list = document.getElementById('gifts-list');
    var empty = document.getElementById('gifts-empty');
    if (!list || !empty) return;
    list.innerHTML = '';
    if (!items || !items.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'gifts-item';
      var amount = item.amount ? '<span class="gifts-item-amount">' + escapeHtml(item.amount) + '</span>' : '';
      var desc = item.description ? '<p class="gifts-item-description">' + escapeHtml(item.description) + '</p>' : '';
      var link = item.url ? '<a class="gifts-item-link" href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">Open gift link</a>' : '';
      var adminControls = '';
      if (isAdmin) {
        adminControls = '<div class="gifts-admin-actions">' +
          '<button type="button" data-action="edit">Edit</button>' +
          '<button type="button" data-action="delete">Delete</button>' +
        '</div>';
      }
      li.innerHTML =
        '<div class="gifts-item-header"><h4>' + escapeHtml(item.title) + '</h4>' + amount + '</div>' +
        desc +
        link +
        adminControls;
      if (isAdmin) {
        var editBtn = li.querySelector('button[data-action="edit"]');
        var delBtn = li.querySelector('button[data-action="delete"]');
        if (editBtn) {
          editBtn.addEventListener('click', function () {
            editItem(item);
          });
        }
        if (delBtn) {
          delBtn.addEventListener('click', function () {
            deleteItem(item._id);
          });
        }
      }
      list.appendChild(li);
    });
  }

  function loadItems() {
    return fetch(getApiBase() + '/api/gifts')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && Array.isArray(data.gifts)) return data.gifts;
        return [];
      })
      .catch(function () { return []; });
  }

  function setStatus(msg, isError) {
    var el = document.getElementById('gifts-admin-status');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#a20c0c' : '';
  }

  function addItem(payload) {
    return fetch(getApiBase() + '/api/admin/gifts', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }).then(function (r) { return r.json(); });
  }

  function patchItem(id, payload) {
    return fetch(getApiBase() + '/api/admin/gifts/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }).then(function (r) { return r.json(); });
  }

  function removeItem(id) {
    return fetch(getApiBase() + '/api/admin/gifts/' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).then(function (r) { return r.json(); });
  }

  function refresh(isAdmin) {
    loadItems().then(function (items) {
      window.__giftItems = items;
      renderList(items, isAdmin);
    });
  }

  function editItem(item) {
    var title = prompt('Gift title:', item.title || '');
    if (title == null) return;
    title = title.trim();
    if (!title) return;
    var amount = prompt('Amount (optional):', item.amount || '');
    if (amount == null) return;
    var url = prompt('Link (optional):', item.url || '');
    if (url == null) return;
    var description = prompt('Description (optional):', item.description || '');
    if (description == null) return;
    patchItem(item._id, {
      title: title,
      amount: amount.trim(),
      url: url.trim(),
      description: description.trim(),
    }).then(function (data) {
      if (data && data.ok) {
        setStatus('Gift item updated.', false);
        refresh(true);
      } else {
        setStatus((data && data.error) || 'Could not update gift item.', true);
      }
    }).catch(function () {
      setStatus('Network error while updating gift item.', true);
    });
  }

  function deleteItem(id) {
    if (!window.confirm('Delete this gift item?')) return;
    removeItem(id).then(function (data) {
      if (data && data.ok) {
        setStatus('Gift item deleted.', false);
        refresh(true);
      } else {
        setStatus((data && data.error) || 'Could not delete gift item.', true);
      }
    }).catch(function () {
      setStatus('Network error while deleting gift item.', true);
    });
  }

  function initAdminPanel(isAdmin) {
    var panel = document.getElementById('gifts-admin-panel');
    var form = document.getElementById('gifts-admin-form');
    if (!panel || !form) return;
    panel.hidden = !isAdmin;
    if (!isAdmin) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var titleEl = document.getElementById('gift-title');
      var amountEl = document.getElementById('gift-amount');
      var urlEl = document.getElementById('gift-url');
      var descEl = document.getElementById('gift-description');
      var payload = {
        title: (titleEl && titleEl.value ? titleEl.value : '').trim(),
        amount: (amountEl && amountEl.value ? amountEl.value : '').trim(),
        url: (urlEl && urlEl.value ? urlEl.value : '').trim(),
        description: (descEl && descEl.value ? descEl.value : '').trim(),
      };
      if (!payload.title) {
        setStatus('Please add a gift title.', true);
        return;
      }
      setStatus('Saving...', false);
      addItem(payload).then(function (data) {
        if (data && data.ok) {
          form.reset();
          setStatus('Gift item added.', false);
          refresh(true);
        } else {
          setStatus((data && data.error) || 'Could not add gift item.', true);
        }
      }).catch(function () {
        setStatus('Network error while adding gift item.', true);
      });
    });
  }

  function init() {
    if (!isGiftsPage()) return;
    var user = window.gradzillaAuth ? window.gradzillaAuth.getUser() : null;
    var token = window.gradzillaAuth ? window.gradzillaAuth.getToken() : null;
    var isAdmin = !!(token && user && user.isAdmin);

    var finalize = function (adminFlag) {
      initAdminPanel(adminFlag);
      refresh(adminFlag);
    };

    if (token && (!user || typeof user.isAdmin === 'undefined') && window.gradzillaAuth && window.gradzillaAuth.fetchMe) {
      window.gradzillaAuth.fetchMe().then(function (freshUser) {
        finalize(!!(freshUser && freshUser.isAdmin));
      }).catch(function () {
        finalize(isAdmin);
      });
      return;
    }
    finalize(isAdmin);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('gradzilla-soft-nav-done', function () {
    init();
  });
})();
