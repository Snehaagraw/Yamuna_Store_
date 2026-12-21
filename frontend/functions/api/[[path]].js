const UPSTREAM_BASE = "https://yamuna-store-backend.onrender.com";
const FRESH_TTL_MS = 30 * 1000; // 30 seconds fresh edge cache
const MAX_STALE_MS = 24 * 60 * 60 * 1000; // 24 hours stale-while-revalidate / stale-if-error
const CACHEABLE_PREFIXES = ["products", "categories", "reviews"];

function buildCorsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Cache-Control",
    ...extra,
  };
}

function normalizeUpstreamUrl(requestUrl) {
  const url = new URL(requestUrl);
  const cleanParams = new URLSearchParams(url.search);
  cleanParams.delete("_t");
  cleanParams.delete("fresh");
  const qs = cleanParams.toString();
  return `${UPSTREAM_BASE}${url.pathname}${qs ? `?${qs}` : ""}`;
}

function normalizeCacheKey(requestUrl) {
  const url = new URL(requestUrl);
  url.searchParams.delete("_t");
  url.searchParams.delete("fresh");
  return new Request(url.toString(), { method: "GET" });
}

async function fetchFromOriginAndCache(cache, cacheKey, upstreamUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 24000);

  try {
    const res = await fetch(upstreamUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Origin: "https://yamunastore.com",
      },
    });
    clearTimeout(timer);

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("application/json")) {
      return null;
    }

    const bodyText = await res.text();
    const cachedResponse = new Response(bodyText, {
      status: 200,
      headers: buildCorsHeaders({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=15, stale-while-revalidate=600",
        "x-ys-cached-at": String(Date.now()),
        "X-YS-Cache": "ORIGIN",
      }),
    });

    await cache.put(cacheKey, cachedResponse.clone());
    return cachedResponse;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function onRequest(context) {
  const { request, params } = context;
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders() });
  }

  const pathParts = Array.isArray(params.path)
    ? params.path
    : params.path
    ? [params.path]
    : [];
  const rootSegment = String(pathParts[0] || "").toLowerCase();

  if ((method !== "GET" && method !== "HEAD") || !CACHEABLE_PREFIXES.includes(rootSegment)) {
    return new Response(
      JSON.stringify({ error: "Direct backend required for this endpoint" }),
      {
        status: 405,
        headers: buildCorsHeaders({ "Content-Type": "application/json" }),
      }
    );
  }

  const url = new URL(request.url);
  const forceFresh = url.searchParams.get("fresh") === "1";
  const upstreamUrl = normalizeUpstreamUrl(request.url);
  const cache = caches.default;
  const cacheKey = normalizeCacheKey(request.url);

  const cachedRes = await cache.match(cacheKey);
  if (!forceFresh && cachedRes) {
    const cachedAt = Number(cachedRes.headers.get("x-ys-cached-at") || 0);
    const age = Date.now() - cachedAt;

    if (age < FRESH_TTL_MS) {
      const hitHeaders = new Headers(cachedRes.headers);
      hitHeaders.set("X-YS-Cache", "HIT");
      return new Response(method === "HEAD" ? null : cachedRes.body, {
        status: 200,
        headers: hitHeaders,
      });
    }

    if (age < MAX_STALE_MS) {
      context.waitUntil(fetchFromOriginAndCache(cache, cacheKey, upstreamUrl));
      const staleHeaders = new Headers(cachedRes.headers);
      staleHeaders.set("X-YS-Cache", "STALE");
      return new Response(method === "HEAD" ? null : cachedRes.body, {
        status: 200,
        headers: staleHeaders,
      });
    }
  }

  const freshRes = await fetchFromOriginAndCache(cache, cacheKey, upstreamUrl);
  if (freshRes) {
    return new Response(method === "HEAD" ? null : freshRes.body, {
      status: 200,
      headers: freshRes.headers,
    });
  }

  if (cachedRes) {
    const fallbackHeaders = new Headers(cachedRes.headers);
    fallbackHeaders.set("X-YS-Cache", "STALE-ON-ERROR");
    return new Response(method === "HEAD" ? null : cachedRes.body, {
      status: 200,
      headers: fallbackHeaders,
    });
  }

  return new Response(
    JSON.stringify({ error: "Catalog temporarily warming up. Please retry." }),
    {
      status: 503,
      headers: buildCorsHeaders({
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Retry-After": "5",
      }),
    }
  );
}
