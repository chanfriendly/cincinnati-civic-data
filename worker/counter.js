/**
 * Cincinnati Civic Data Platform — optional click counter (Cloudflare Worker)
 *
 * Not deployed. The site works without it.
 *
 * The one thing it does: count presses of the "Email the Clerk of Council"
 * button on the Council panel (src/components/ui/CouncilPanel.tsx). When the
 * site is built with VITE_WORKER_URL pointing at this Worker, the panel shows
 * "This email has been opened N times from this site." With VITE_WORKER_URL
 * unset, the panel shows no count.
 *
 *   GET  /api/counter/:name  → { count: N }
 *   POST /api/counter/:name  → adds 1, returns { count: N }
 *
 * What the number means: a press opens a draft in the visitor's mail app. It
 * does not prove an email was sent, one person can press more than once, and
 * anyone can POST to the endpoint. Treat it as a rough signal of interest.
 *
 * Earlier versions of this file also forwarded requests to the Census, OHGO
 * and OpenRouter (AI) APIs with keys attached. The site no longer uses any of
 * those routes, and a key-attaching relay that answers anyone is a way for
 * strangers to spend the keys' quotas, so they were removed in December 2026.
 *
 * Deploy: see worker/README.md.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS, ...extra },
  });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (!pathname.startsWith('/api/counter/')) {
      return json({ error: 'Not found' }, 404);
    }
    if (request.method !== 'GET' && request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }

    const name = pathname.slice('/api/counter/'.length).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!name) return json({ error: 'Counter name required' }, 400);

    const kv = env.CIVIC_COUNTERS;
    if (!kv) return json({ count: null, error: 'Counter storage not configured' }, 503);

    const raw = await kv.get(name);
    let count = raw ? parseInt(raw, 10) || 0 : 0;
    if (request.method === 'POST') {
      count += 1;
      await kv.put(name, String(count));
    }
    return json({ count }, 200, { 'Cache-Control': 'no-store' });
  },
};
