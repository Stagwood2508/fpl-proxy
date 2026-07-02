# FPL API Proxy

A tiny CORS proxy for the Fantasy Premier League API, meant to be deployed as a
free Vercel serverless function. The official FPL API blocks direct browser
requests (no CORS headers), but is totally fine with server-to-server calls —
so this function sits in between: your frontend calls this proxy, the proxy
calls FPL, and the response comes back with the right headers.

## Deploy (free, ~5 minutes)

1. **Push this folder to a GitHub repo** (a new empty repo is fine — this is
   the whole project).
2. Go to [vercel.com](https://vercel.com) and sign up/log in with GitHub (free
   Hobby plan, no credit card required).
3. Click **Add New → Project**, select the repo you just created.
4. Leave all settings as default (Vercel auto-detects the `/api` folder — no
   framework preset needed) and click **Deploy**.
5. Once deployed, you'll get a URL like `https://fpl-proxy-yourname.vercel.app`.

## Using it

Any FPL API path works by appending it after `/api/fpl/`:

```
https://fpl-proxy-yourname.vercel.app/api/fpl/bootstrap-static/
https://fpl-proxy-yourname.vercel.app/api/fpl/fixtures/
https://fpl-proxy-yourname.vercel.app/api/fpl/element-summary/328/
https://fpl-proxy-yourname.vercel.app/api/fpl/event/12/live/
```

From your frontend (e.g. the React draft app), replace any hardcoded/static
player data with a fetch like:

```javascript
const res = await fetch("https://fpl-proxy-yourname.vercel.app/api/fpl/bootstrap-static/");
const data = await res.json();
// data.elements = all players, data.teams = all clubs, data.events = gameweeks
```

For last-season stats specifically (which the prototype currently estimates),
`element-summary/{playerId}/` returns a `history_past` array with real
previous-season totals per player — that's the endpoint to swap in.

## Free tier notes

- Vercel's Hobby plan includes 100GB of bandwidth and generous serverless
  function invocations per month, free — comfortably enough for a personal
  league app.
- The proxy caches each response for 5 minutes at Vercel's edge (see
  `Cache-Control` header in the function), so repeated requests from multiple
  managers checking the app don't each trigger a fresh call to FPL.
- No environment variables, database, or paid add-ons required for this piece.

## Next steps once this is live

- Swap the static `PLAYERS` array in the draft prototype for a `bootstrap-static`
  fetch on load.
- Replace the derived "last season" stats with real `history_past` data from
  `element-summary`.
- For live gameweek scoring, poll `event/{id}/live/` during match windows
  instead of the current client-side simulation.
