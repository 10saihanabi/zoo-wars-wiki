// Scoped to clips.html. Only respond to this page's inline video requests.
importScripts('./data/clip-config.js');
const block = 3 * 1024 * 1024;
const recent = new Map();

function part(id, session, index, size) {
  const key = [session, id, index, size].join(':');
  const hit = recent.get(key);
  if (hit && Date.now() - hit.time < 90000) return hit.promise;
  const url = new URL(self.ZOO_CLIP_ENDPOINT);
  url.searchParams.set('clip', id);
  url.searchParams.set('part', index);
  const promise = (async () => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 30000);
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: abort.signal,
      });
      const result = await response.json();
      if (!result.ok || !['video/mp4', 'video/quicktime'].includes(result.mime)) throw Error();
      const raw = atob(result.data);
      if (raw.length !== Math.min(block, size - index * block)) throw Error();
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return { bytes, mime: result.mime };
    } finally {
      clearTimeout(timer);
    }
  })();
  recent.set(key, { time: Date.now(), promise });
  promise.catch(() => recent.delete(key));
  if (recent.size > 6) recent.delete(recent.keys().next().value);
  return promise;
}

async function serve(params, range) {
  const id = params.get('clip'),
    size = Number(params.get('size')),
    session = params.get('play');
  if (
    !/^[\w-]{10,100}$/.test(id || '') ||
    !/^\d{1,16}$/.test(session || '') ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > 100000000
  )
    return new Response(null, { status: 400 });
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  let pos = 0,
    end = size - 1;
  if (match) {
    if (!match[1]) pos = Math.max(0, size - Number(match[2]));
    else {
      pos = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    }
  }
  if ((range && !match) || pos > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  const get = (i) => part(id, session, i, size);
  const index = Math.floor(pos / block);
  const first = get(index);
  // Camera recordings often keep the movie index at the end.
  if (!pos && size > block) get(Math.ceil(size / block) - 1);
  const { mime } = await first;
  const headers = {
    'Content-Type': mime,
    'Content-Length': String(end - pos + 1),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (range) headers['Content-Range'] = 'bytes ' + pos + '-' + end + '/' + size;
  let cancelled = false;
  const stream = new ReadableStream({
    async pull(controller) {
      const i = Math.floor(pos / block);
      const { bytes } = await get(i);
      if (cancelled) return;
      const until = Math.min(end + 1, (i + 1) * block);
      controller.enqueue(bytes.slice(pos - i * block, until - i * block));
      pos = until;
      if (pos > end) controller.close();
      else if ((i + 2) * block <= end) get(i + 2);
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, { status: range ? 206 : 200, headers });
}

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method === 'GET' &&
    request.destination === 'video' &&
    url.origin === location.origin &&
    url.pathname === new URL('./clip-media.mp4', location.href).pathname
  )
    event.respondWith(
      serve(url.searchParams, request.headers.get('Range')).catch(
        () => new Response(null, { status: 502 })
      )
    );
});
