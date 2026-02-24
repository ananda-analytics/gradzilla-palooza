self.addEventListener('push', function (event) {
  var data = { title: 'Gradzilla Palooza', body: '', url: '/' };
  try {
    if (event.data) {
      var parsed = event.data.json();
      if (parsed.title) data.title = parsed.title;
      if (parsed.body) data.body = parsed.body;
      if (parsed.url) data.url = parsed.url;
    }
  } catch (e) {}
  var options = {
    body: data.body,
    icon: '/profile-pic.jpeg',
    badge: '/profile-pic.jpeg',
    data: { url: data.url },
  };
  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = event.notification.data && event.notification.data.url;
  if (url) {
    var fullUrl = (url.indexOf('http') === 0) ? url : (self.location.origin + (url.indexOf('/') === 0 ? url : '/' + url));
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          if (clientList[i].url && clientList[i].focus) {
            if (clientList[i].navigate) {
              clientList[i].navigate(fullUrl);
              return clientList[i].focus();
            }
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(fullUrl);
      })
    );
  }
});
