const UPSTREAM_BASE = "https://yamuna-store-backend.onrender.com";
const FRESH_TTL_MS = 30 * 1000; // 30 seconds fresh edge/KV cache
const MAX_STALE_MS = 24 * 60 * 60 * 1000; // 24 hours stale-while-revalidate
const KV_EXPIRATION_TTL_SEC = 14 * 24 * 60 * 60; // 14 days persistent KV safety net
const ORIGIN_TIMEOUT_MS = 10000; // Fail fast to KV/snapshot if origin is sleeping or challenged
const CACHEABLE_PREFIXES = ["products", "categories", "reviews"];

function buildCorsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Cache-Control",
    "Access-Control-Expose-Headers": "X-YS-Cache, x-ys-cached-at",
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

function buildKvKey(url, pathParts, rootSegment) {
  if (!rootSegment) return null;
  if (rootSegment === "products" && pathParts.length === 2 && pathParts[1]) {
    return `catalog:v1:product:${pathParts[1]}`;
  }
  if (pathParts.length > 1) return null;
  const cleanParams = new URLSearchParams(url.search);
  cleanParams.delete("_t");
  cleanParams.delete("fresh");
  cleanParams.sort();
  const qs = cleanParams.toString();
  return `catalog:v1:${rootSegment}:${qs || "all"}`;
}

function makeJsonResponse(bodyText, cacheLabel, cachedAt = Date.now(), method = "GET") {
  return new Response(method === "HEAD" ? null : bodyText, {
    status: 200,
    headers: buildCorsHeaders({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=15, stale-while-revalidate=600",
      "x-ys-cached-at": String(cachedAt),
      "X-YS-Cache": cacheLabel,
    }),
  });
}

async function readKvEntry(kv, kvKey) {
  if (!kv || !kvKey) return null;
  try {
    const raw = await kv.get(kvKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.body === "string") {
      return parsed;
    }
  } catch {
    // ignore KV read issues
  }
  return null;
}

async function writeKvEntry(kv, kvKey, bodyText, cachedAt) {
  if (!kv || !kvKey || !bodyText) return;
  try {
    await kv.put(
      kvKey,
      JSON.stringify({ body: bodyText, cachedAt }),
      { expirationTtl: KV_EXPIRATION_TTL_SEC }
    );
  } catch {
    // ignore KV write limits/issues
  }
}

async function fetchFromOriginAndCache(cache, cacheKey, upstreamUrl, env, kvKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ORIGIN_TIMEOUT_MS);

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
    const now = Date.now();
    const cachedResponse = makeJsonResponse(bodyText, "ORIGIN", now, "GET");

    await Promise.allSettled([
      cache.put(cacheKey, cachedResponse.clone()),
      writeKvEntry(env?.CATALOG_KV, kvKey, bodyText, now),
    ]);

    return { bodyText, cachedAt: now, response: cachedResponse };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function readStaticSnapshot(context, requestUrl, pathParts, rootSegment) {
  const assets = context?.env?.ASSETS;
  if (!assets || !CACHEABLE_PREFIXES.includes(rootSegment)) return null;

  try {
    const snapshotUrl = new URL(`/fallback-catalog/${rootSegment}.json`, requestUrl);
    const assetRes = await assets.fetch(new Request(snapshotUrl.toString(), { method: "GET" }));
    if (!assetRes.ok) return null;

    const rawText = await assetRes.text();
    if (rootSegment === "products" && pathParts.length === 2 && pathParts[1]) {
      const list = JSON.parse(rawText);
      if (!Array.isArray(list)) return null;
      const found = list.find((p) => String(p?.id) === String(pathParts[1]));
      return found ? JSON.stringify(found) : null;
    }

    const reqUrl = new URL(requestUrl);
    const sectionParam = reqUrl.searchParams.get("section")?.toLowerCase();
    if (sectionParam && sectionParam !== "all") {
      const list = JSON.parse(rawText);
      if (Array.isArray(list)) {
        const filtered = list.filter(
          (item) =>
            String(item?.section || item?.category_details?.section || "").toLowerCase() ===
            sectionParam
        );
        return JSON.stringify(filtered);
      }
    }

    return rawText;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, params, env } = context;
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
  const kvKey = buildKvKey(url, pathParts, rootSegment);

  // 1. Same-datacenter Edge Cache check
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
      context.waitUntil(fetchFromOriginAndCache(cache, cacheKey, upstreamUrl, env, kvKey));
      const staleHeaders = new Headers(cachedRes.headers);
      staleHeaders.set("X-YS-Cache", "STALE");
      return new Response(method === "HEAD" ? null : cachedRes.body, {
        status: 200,
        headers: staleHeaders,
      });
    }
  }

  // 2. Global Cloudflare KV check (persists across all cities even on cold Edge POPs)
  const kvEntry = !forceFresh ? await readKvEntry(env?.CATALOG_KV, kvKey) : null;
  if (kvEntry) {
    const kvAge = Date.now() - Number(kvEntry.cachedAt || 0);
    if (kvAge >= FRESH_TTL_MS) {
      context.waitUntil(fetchFromOriginAndCache(cache, cacheKey, upstreamUrl, env, kvKey));
    }
    const kvLabel = kvAge < FRESH_TTL_MS ? "KV-HIT" : "KV-STALE";
    const kvResp = makeJsonResponse(kvEntry.body, kvLabel, kvEntry.cachedAt, method);
    if (method === "GET") {
      context.waitUntil(cache.put(cacheKey, kvResp.clone()));
    }
    return kvResp;
  }

  // 3. Origin fetch (updates both Edge Cache & KV when Render responds cleanly)
  const freshOrigin = await fetchFromOriginAndCache(cache, cacheKey, upstreamUrl, env, kvKey);
  if (freshOrigin) {
    return new Response(method === "HEAD" ? null : freshOrigin.bodyText, {
      status: 200,
      headers: freshOrigin.response.headers,
    });
  }

  // 4. Stale / KV fallback if origin failed or timed out
  if (cachedRes) {
    const fallbackHeaders = new Headers(cachedRes.headers);
    fallbackHeaders.set("X-YS-Cache", "STALE-ON-ERROR");
    return new Response(method === "HEAD" ? null : cachedRes.body, {
      status: 200,
      headers: fallbackHeaders,
    });
  }

  const emergencyKv = kvKey ? await readKvEntry(env?.CATALOG_KV, kvKey) : null;
  if (emergencyKv) {
    return makeJsonResponse(emergencyKv.body, "KV-FALLBACK", emergencyKv.cachedAt, method);
  }

  // 5. Built-in Cloudflare Pages static catalog snapshot (zero-downtime fallback)
  const snapshotBody = await readStaticSnapshot(context, request.url, pathParts, rootSegment);
  if (snapshotBody) {
    return makeJsonResponse(snapshotBody, "SNAPSHOT", Date.now(), method);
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
