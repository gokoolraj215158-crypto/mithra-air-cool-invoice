// Receive files shared with the installed app. Keep each share separate.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const target = new URL('share-invoice', self.registration.scope);
  if (event.request.method !== 'POST' || url.origin !== target.origin || url.pathname !== target.pathname) return;
  event.respondWith((async () => {
    try {
      const form = await event.request.formData();
      const file = form.get('document');
      if (!(file instanceof File)) throw new Error('No file shared');
      const token = crypto.randomUUID();
      const key = new URL(`shared-document/${token}`, self.registration.scope);
      const cache = await caches.open('mithra-shared-documents-v1');
      await cache.put(key.href, new Response(file, { headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name)
      } }));
      const app = new URL('index.html', self.registration.scope);
      app.searchParams.set('shared', token);
      return Response.redirect(app.href, 303);
    } catch (error) {
      const app = new URL('index.html', self.registration.scope);
      app.searchParams.set('shareError', '1');
      return Response.redirect(app.href, 303);
    }
  })());
});
