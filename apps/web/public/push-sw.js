// Se importa dentro del service worker de Workbox (vite.config.ts → workbox.importScripts).
// Muestra las notificaciones push y abre la app en Solicitudes al tocarlas.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Dailin Creates', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Dailin Creates', {
      body: d.body || '',
      tag: d.tag || undefined,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      // El resumen de la mañana abre el centro de notificaciones: ahí dice qué hacer con cada cosa.
      data: { url: d.tag === 'daily' ? 'centro/avisos' : d.url || 'centro/solicitudes' }
    })
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || 'centro/solicitudes', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      for (const c of cs) if ('focus' in c) { if ('navigate' in c) c.navigate(target).catch(() => {}); return c.focus(); }
      return self.clients.openWindow(target);
    })
  );
});
