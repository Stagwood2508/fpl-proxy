// api/fpl/[...path].js
//
// A CORS-enabling proxy for the official (unofficial-but-public) Fantasy
// Premier League API. The FPL API works fine when called server-to-server —
// it's only direct browser fetches that get blocked by CORS. This function
// runs on Vercel's servers, so it can call FPL directly, then re-serves the
// response with headers that let your frontend fetch it.
//
// Deployed, this turns e.g.
//   https://your-app.vercel.app/api/fpl/bootstrap-static/
// into a proxy for
//   https://fantasy.premierleague.com/api/bootstrap-static/
//
// Any FPL API path works the same way — just append it after /api/fpl/.
// Useful ones:
//   /api/fpl/bootstrap-static/                -> all players, teams, gameweeks
//   /api/fpl/fixtures/                        -> full fixture list
//   /api/fpl/element-summary/{playerId}/      -> per-player history, INCLUDING
//                                                 previous-season totals
//                                                 (history_past) — this is what
//                                                 should replace the derived
//                                                 "last season" estimates in
//                                                 the prototype once this is live
//   /api/fpl/event/{gameweekId}/live/         -> live gameweek scoring data

const FPL_BASE = "https://fantasy.premierleague.com/api";

// Set this to your actual frontend origin(s) once you know them, e.g.
// "https://your-app.vercel.app". Using "*" is fine to start with since this
// only proxies public read-only data, but locking it down is good practice
// once the app has a real domain.
const ALLOWED_ORIGIN = "*";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "GET") {
    res.status(405).json({ error: "Only GET is supported" });
    return;
  }

  const { path } = req.query; // array of path segments from [...path], when Vercel populates it
  let segments = Array.isArray(path) ? path : typeof path === "string" ? [path] : [];

  // Fallback: some deployments (notably "No framework detected" projects) don't
  // reliably populate req.query.path for catch-all routes. Parse it straight
  // from the request URL instead, which always works regardless of preset.
  if (segments.length === 0 && req.url) {
    const pathname = req.url.split("?")[0];
    const match = pathname.match(/\/api\/fpl\/(.+)$/);
    if (match) {
      segments = match[1].split("/").filter(Boolean);
    }
  }

  if (segments.length === 0) {
    res.status(400).json({ error: "Missing FPL API path, e.g. /api/fpl/bootstrap-static/" });
    return;
  }

  const targetPath = segments.join("/");
  const targetUrl = `${FPL_BASE}/${targetPath}/`;

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        // FPL's API is picky about requests with no user-agent
        "User-Agent": "Mozilla/5.0 (compatible; FantasyDraftApp/1.0)",
        Accept: "application/json",
      },
    });

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `FPL API returned ${upstream.status}`, path: targetPath });
      return;
    }

    const data = await upstream.json();

    // Cache at the edge for 5 minutes, serve stale for up to a day while
    // revalidating — keeps this well within Vercel's free tier usage even
    // with many concurrent users, since most requests get served from cache.
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=86400");
    res.status(200).json(data);
  } catch (err) {
    res.status(502).json({ error: "Failed to reach FPL API", detail: String(err) });
  }
}
