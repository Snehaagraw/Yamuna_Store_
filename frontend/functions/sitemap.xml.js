const BACKEND_SITEMAP_URL = "https://yamuna-store-backend.onrender.com/api/sitemap.xml";
const SITE_BASE_URL = "https://yamunastore.com";

function buildFallbackSitemapXml() {
  const today = new Date().toISOString().split("T")[0];
  const routes = [
    { loc: `${SITE_BASE_URL}/`, changefreq: "daily", priority: "1.0" },
    { loc: `${SITE_BASE_URL}/collections`, changefreq: "daily", priority: "0.95" },
    { loc: `${SITE_BASE_URL}/collections?section=women`, changefreq: "daily", priority: "0.9" },
    { loc: `${SITE_BASE_URL}/collections?section=men`, changefreq: "daily", priority: "0.9" },
    { loc: `${SITE_BASE_URL}/collections?section=kids`, changefreq: "daily", priority: "0.85" },
    { loc: `${SITE_BASE_URL}/collections?section=accessories`, changefreq: "daily", priority: "0.85" },
    { loc: `${SITE_BASE_URL}/about`, changefreq: "monthly", priority: "0.7" },
    { loc: `${SITE_BASE_URL}/help`, changefreq: "monthly", priority: "0.6" },
    { loc: `${SITE_BASE_URL}/shipping-policy`, changefreq: "monthly", priority: "0.5" },
    { loc: `${SITE_BASE_URL}/refund-policy`, changefreq: "monthly", priority: "0.5" },
    { loc: `${SITE_BASE_URL}/terms-and-conditions`, changefreq: "monthly", priority: "0.5" },
    { loc: `${SITE_BASE_URL}/privacy-policy`, changefreq: "monthly", priority: "0.5" },
    { loc: `${SITE_BASE_URL}/connect`, changefreq: "monthly", priority: "0.6" },
  ];

  const items = routes
    .map(
      (r) =>
        `  <url>\n    <loc>${r.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>`;
}

export async function onRequestGet() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(BACKEND_SITEMAP_URL, {
      signal: controller.signal,
      headers: { Accept: "application/xml, text/xml" },
    });
    clearTimeout(timer);

    if (res.ok) {
      const xml = await res.text();
      if (xml.includes("<urlset")) {
        return new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800, s-maxage=3600",
            "X-Sitemap-Source": "backend",
          },
        });
      }
    }
  } catch {
    clearTimeout(timer);
  }

  return new Response(buildFallbackSitemapXml(), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Sitemap-Source": "fallback",
    },
  });
}
