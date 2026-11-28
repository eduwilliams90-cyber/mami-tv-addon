const OWNER = "eduwilliams90-cyber";
const REPO = "mami-tv-addon";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}`;
const CINEMETA = "https://v3-cinemeta.strem.io";
const LOGO = "https://eduwilliams90-cyber.github.io/mami-tv-addon/assets/mami-tv-logo.svg";

const CATALOGS = [
  { type: "movie", id: "mami_destacadas", name: "Mami TV · Películas", source: "catalog/movie/mami_destacadas.json", target: 500 },
  { type: "series", id: "mami_series", name: "Mami TV · Series", source: "catalog/series/mami_series.json", target: 250 },
  { type: "series", id: "mami_realities", name: "Mami TV · Realities", source: "catalog/series/mami_realities.json", target: 150, genre: "Reality" }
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
  const response = await fetch(`${RAW}/${path}`, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!response.ok) throw new Error(`No se pudo leer ${path}: ${response.status}`);
  return response.json();
}
async function getCinemetaPage(type, genre, skip) {
  const params = new URLSearchParams({ skip: String(skip) });
  if (genre) params.set("genre", genre);
  const url = `${CINEMETA}/catalog/${type}/top.json?${params.toString()}`;
  const response = await fetch(url, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!response.ok) throw new Error(`Cinemeta respondió ${response.status}`);
  const data = await response.json();
  return Array.isArray(data.metas) ? data.metas : [];
}
function dailyOrder(items) {
  const day = new Date().toISOString().slice(0, 10);
  const hash = value => {
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  return [...items].sort((a, b) => hash(day + a.id) - hash(day + b.id));
}
function normalize(meta, type) {
  if (!meta || !meta.id || !meta.name) return null;
  return {
    ...meta,
    type,
    poster: meta.poster || `https://images.metahub.space/poster/medium/${encodeURIComponent(meta.id)}/img`,
    posterShape: "poster"
  };
}
async function buildCatalog(entry) {
  const local = await getCatalog(entry.source);
  const localMetas = Array.isArray(local.metas) ? local.metas : [];
  const pageCount = Math.ceil(entry.target / 100);
  const pages = await Promise.all(
    Array.from({ length: pageCount }, (_, i) => getCinemetaPage(entry.type, entry.genre, i * 100))
  );
  const seen = new Set();
  const combined = [];
  for (const raw of [...localMetas, ...pages.flat()]) {
    const meta = normalize(raw, entry.type);
    if (!meta || seen.has(meta.id)) continue;
    if (entry.genre && !(meta.genres || []).some(g => String(g).toLowerCase() === entry.genre.toLowerCase())) continue;
    seen.add(meta.id);
    combined.push(meta);
  }
  // Keep the curated seed first for inclusion, then randomize the complete shelf.
  return dailyOrder(combined).slice(0, entry.target);
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

    if (url.pathname === "/" || url.pathname === "/manifest.json") {
      return json({
        id: "com.mamitv.catalog",
        version: "1.2.0",
        name: "Mami TV",
        description: "500 películas, 250 series y 150 realities para mamá.",
        logo: LOGO,
        resources: ["catalog"],
        types: ["movie", "series"],
        catalogs: shuffle(CATALOGS.map(({ type, id, name }) => ({
          type, id, name,
          extra: [{ name: "skip", isRequired: false }]
        }))),
        behaviorHints: { configurable: false, configurationRequired: false }
      });
    }

    const match = url.pathname.match(/^\/catalog\/(movie|series)\/([a-z0-9_]+)(?:\/skip=(\d+))?\.json$/i);
    if (match) {
      const [, type, id, skipText] = match;
      const entry = CATALOGS.find(c => c.type === type && c.id === id);
      if (!entry) return json({ metas: [] }, 404);
      try {
        const metas = await buildCatalog(entry);
        const skip = Math.max(0, Number(skipText || url.searchParams.get("skip") || 0));
        return json({ metas: metas.slice(skip, skip + 100) });
      } catch (error) {
        // Preserve the hand-curated catalogue if Cinemeta is temporarily unavailable.
        try {
          const payload = await getCatalog(entry.source);
          const fallback = shuffle((payload.metas || []).map(meta => normalize(meta, type)).filter(Boolean));
          const skip = Math.max(0, Number(skipText || url.searchParams.get("skip") || 0));
          return json({ metas: fallback.slice(skip, skip + 100), warning: "Catálogo de respaldo: Cinemeta no respondió." });
        } catch (fallbackError) {
          return json({ metas: [], error: String(error), fallbackError: String(fallbackError) }, 502);
        }
      }
    }
    return json({ error: "Not found" }, 404);
  }
};
