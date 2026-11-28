const OWNER = "eduwilliams90-cyber";
const REPO = "mami-tv-addon";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}`;
const LOGO = "https://eduwilliams90-cyber.github.io/mami-tv-addon/assets/mami-tv-logo.svg";

const CATALOGS = [
  { type: "movie", id: "mami_destacadas", name: "Mami TV · Películas", source: "catalog/movie/mami_destacadas.json" },
  { type: "series", id: "mami_series", name: "Mami TV · Series", source: "catalog/series/mami_series.json" },
  { type: "series", id: "mami_realities", name: "Mami TV · Realities", source: "catalog/series/mami_realities.json" }
];

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, OPTIONS",
      "cache-control": "no-store, max-age=0"
    }
  });
}
async function getCatalog(path) {
  const response = await fetch(`${RAW}/${path}`, { cf: { cacheTtl: 60, cacheEverything: true } });
  if (!response.ok) throw new Error(`No se pudo leer ${path}: ${response.status}`);
  return response.json();
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

    if (url.pathname === "/" || url.pathname === "/manifest.json") {
      return json({
        id: "com.mamitv.catalog",
        version: "1.1.0",
        name: "Mami TV",
        description: "Películas, series y realities seleccionados para mamá.",
        logo: LOGO,
        resources: ["catalog"],
        types: ["movie", "series"],
        catalogs: shuffle(CATALOGS.map(({ type, id, name }) => ({ type, id, name }))),
        behaviorHints: { configurable: false, configurationRequired: false }
      });
    }

    const match = url.pathname.match(/^\/catalog\/(movie|series)\/([a-z0-9_]+)\.json$/i);
    if (match) {
      const [, type, id] = match;
      const entry = CATALOGS.find(c => c.type === type && c.id === id);
      if (!entry) return json({ metas: [] }, 404);
      try {
        const payload = await getCatalog(entry.source);
        const metas = Array.isArray(payload.metas) ? payload.metas : [];
        const shuffled = shuffle(metas).map(meta => ({
          ...meta,
          poster: meta.poster || (meta.id ? `https://images.metahub.space/poster/medium/${encodeURIComponent(meta.id)}/img` : undefined),
          posterShape: meta.posterShape || "poster"
        }));
        return json({ metas: shuffled });
      } catch (error) {
        return json({ metas: [], error: String(error) }, 502);
      }
    }
    return json({ error: "Not found" }, 404);
  }
};