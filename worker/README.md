# Optional click counter (Cloudflare Worker)

**Not deployed, and nothing uses it.** The button it counted came off the site on 27 December 2026, because the City's
data feed turned out to be open already (CHANGELOG.md, "Council's records"). The rest of this page describes how it worked.

This Worker counts how many times visitors press the "Email the Clerk of Council"
button on the Council panel (Methodology & Limits page). The button opens an email
asking the City to publish council votes as a data feed. When the site is built with
`VITE_WORKER_URL` set to this Worker's address, the panel adds a line such as
"This email has been opened 42 times from this site." Without that variable, no count
is shown and nothing calls the Worker.

## What the number means, and what it doesn't

A press opens a draft in the visitor's own mail app. The count can't tell whether the
email was sent, it counts repeat presses by the same person, and anyone can add to it
by calling the endpoint. Treat it as a rough sign of interest. Never describe it as a
count of residents or of emails sent.

## Deploy

```bash
cd worker
npx wrangler login
npx wrangler kv namespace create CIVIC_COUNTERS   # copy the printed id into wrangler.toml
npx wrangler deploy
```

Then set `VITE_WORKER_URL` in Vercel (Settings → Environment Variables) to the
Worker's URL, for example `https://cincinnati-civic-counter.<your-account>.workers.dev`,
and redeploy the site so the build picks it up.

## History

Before December 2026 this folder held `api-proxy.js`, which also relayed requests to
the Census, OHGO and OpenRouter (AI) APIs with keys attached. The site stopped using
those routes, so they were removed. A relay that attaches your keys to any caller's
request lets strangers use up your quotas.
