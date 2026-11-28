// Room requests always go directly to the server.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).pathname !== '/') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Card Club</title><body style="background:#123b2e;color:#f6efd9;font:20px Georgia;padding:2rem"><h1>Card Club</h1><p>Reconnect to open the table.</p><a style="color:#eebe72" href="">Try again</a></body></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8'}}
  )));
});
