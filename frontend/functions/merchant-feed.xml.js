const PRODUCTS_API_URL = "https://yamuna-store-backend.onrender.com/api/products/";
const SITE_BASE_URL = "https://yamunastore.com";

const CATEGORY_DEFAULT_WEIGHTS = {
  "gopi dress": 600,
  sarees: 500,
  "dhoti kurta": 450,
  kurties: 350,
  dupattas: 200,
  accessories: 150,
  default: 400,
};

function escapeXml(value) {
  return String(value ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function parseWeightGrams(weightInput, fallbackCategory = "") {
  if (typeof weightInput === "number" && !Number.isNaN(weightInput) && weightInput > 0) {
    return weightInput <= 15 ? Math.round(weightInput * 1000) : Math.round(weightInput);
  }
  if (typeof weightInput === "string" && weightInput.trim()) {
    const raw = weightInput.trim().toLowerCase();
    const match = raw.match(/([\d.]+)/);
    if (match) {
      const val = parseFloat(match[1]);
      if (!Number.isNaN(val) && val > 0) {
        if (raw.includes("kg") || raw.includes("kilo") || (val < 10 && !raw.includes("g"))) {
          return Math.round(val * 1000);
        }
        return Math.round(val);
      }
    }
  }
  const catKey = String(fallbackCategory || "").toLowerCase().trim();
  for (const [key, grams] of Object.entries(CATEGORY_DEFAULT_WEIGHTS)) {
    if (key !== "default" && catKey.includes(key)) {
      return grams;
    }
  }
  return CATEGORY_DEFAULT_WEIGHTS.default;
}

function resolveColorImagePairs(product) {
  const images = Array.isArray(product?.images) ? product.images : [];
  const colorInv = product?.color_inventory || {};
  const ordered = [];
  const outOfStockUrls = [];

  for (const img of images) {
    const url = String(img?.image || "").trim();
    if (!url || !url.startsWith("http")) continue;
    const color = String(img?.color || "").trim();
    const isOut = color && String(colorInv[color] || "").toLowerCase() === "out of stock";
    if (isOut) {
      outOfStockUrls.push(url);
    } else {
      ordered.push(url);
    }
  }

  return [...new Set([...ordered, ...outOfStockUrls])];
}

function buildProductTitle(product, categoryName) {
  const rawName = String(product?.name || "Devotional Garment").trim();
  const section = String(product?.section || "").toLowerCase();
  const fabric = String(product?.fabric || "").trim();
  const colors = Array.isArray(product?.colors) ? product.colors.filter(Boolean) : [];

  const sectionPrefix =
    section === "women"
      ? "Women's"
      : section === "men"
      ? "Men's"
      : section === "kids"
      ? "Kids'"
      : "Unisex";

  const parts = [];
  const lowerName = rawName.toLowerCase();
  if (!lowerName.includes("women") && !lowerName.includes("men") && !lowerName.includes("kid") && !lowerName.includes("unisex")) {
    parts.push(sectionPrefix);
  }
  if (fabric && !lowerName.includes(fabric.toLowerCase())) {
    parts.push(fabric);
  }
  parts.push(rawName);

  if (categoryName && !lowerName.includes(categoryName.toLowerCase()) && !categoryName.toLowerCase().includes(lowerName)) {
    parts.push(`(${categoryName})`);
  }

  if (colors.length > 0 && colors.length <= 2) {
    const colorLabel = colors.join(" / ");
    if (!lowerName.includes(colors[0].toLowerCase())) {
      parts.push(`- ${colorLabel}`);
    }
  }

  parts.push("| Yamuna Store Vrindavan");
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 150);
}

function buildProductDescription(product, categoryName) {
  const rawDesc = String(product?.description || "")
    .replace(/\r\n/g, " ")
    .replace(/\s+/g, " ")
    .replace(/(^|\s)-\s*/g, "$1")
    .trim();

  const fabric = String(product?.fabric || "").trim();
  const section = String(product?.section || "").toLowerCase();
  const colors = Array.isArray(product?.colors) ? product.colors.filter(Boolean) : [];
  const sizes = Array.isArray(product?.sizes) ? product.sizes.filter(Boolean) : [];

  const sentences = [];
  if (rawDesc) {
    sentences.push(rawDesc.endsWith(".") ? rawDesc : `${rawDesc}.`);
  } else {
    sentences.push(`Authentic handcrafted ${product?.name || "devotional attire"} from Yamuna Store Vrindavan.`);
  }

  const meta = [];
  if (categoryName) meta.push(`Category: ${categoryName}`);
  if (fabric) meta.push(`Fabric: ${fabric}`);
  if (section) meta.push(`Collection: ${section.charAt(0).toUpperCase() + section.slice(1)}`);
  if (colors.length > 0) meta.push(`Colors: ${colors.slice(0, 6).join(", ")}`);
  if (sizes.length > 0) meta.push(`Sizes: ${sizes.join(", ")}`);

  if (meta.length > 0) {
    sentences.push(`${meta.join(". ")}.`);
  }

  sentences.push(
    "Handcrafted devotional attire from Sri Vrindavan Dham, suitable for temple seva, kirtan, puja, yoga, and festive wear."
  );

  return sentences.join(" ").replace(/\s+/g, " ").trim().slice(0, 4800);
}

function resolveGoogleCategory(categoryName, section) {
  const cat = `${categoryName || ""} ${section || ""}`.toLowerCase();
  if (cat.includes("bag") || cat.includes("jholi")) {
    return "Apparel & Accessories > Handbags, Wallets & Cases";
  }
  if (cat.includes("patka") || cat.includes("chadar") || cat.includes("dupatta") || section === "accessories") {
    return "Apparel & Accessories > Clothing Accessories";
  }
  if (cat.includes("saree") || cat.includes("gopi") || cat.includes("lehanga") || cat.includes("dhoti")) {
    return "Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing";
  }
  if (cat.includes("anarkali") || cat.includes("skirt") || cat.includes("dress")) {
    return "Apparel & Accessories > Clothing > Dresses";
  }
  if (cat.includes("pant")) {
    return "Apparel & Accessories > Clothing > Pants";
  }
  if (cat.includes("t-shirt") || cat.includes("kurta")) {
    return "Apparel & Accessories > Clothing > Shirts & Tops";
  }
  return "Apparel & Accessories > Clothing";
}

function resolveGender(section, categoryName) {
  const sec = String(section || "").toLowerCase();
  const cat = String(categoryName || "").toLowerCase();
  if (sec === "women" || cat.includes("women") || cat.includes("gopi") || cat.includes("saree") || cat.includes("anarkali")) {
    return "female";
  }
  if (sec === "men" || cat.includes("men") || cat.includes("dhoti")) {
    return "male";
  }
  return "unisex";
}

function resolveFirstAvailableSize(product) {
  const sizes = Array.isArray(product?.sizes) ? product.sizes.filter(Boolean) : [];
  if (sizes.length === 0) return "Free Size";
  const inv = product?.size_inventory || {};
  for (const size of sizes) {
    const qty = inv[size];
    if (qty === undefined || qty === null || Number(qty) > 0) {
      return String(size).trim();
    }
  }
  return String(sizes[0]).trim();
}

function resolveColorAttribute(product) {
  const colors = Array.isArray(product?.colors) ? product.colors.filter(Boolean) : [];
  if (colors.length > 0) {
    return colors.slice(0, 3).map((c) => String(c).trim()).join("/");
  }
  const lower = String(product?.name || "").toLowerCase();
  for (const known of ["white", "black", "red", "blue", "pink", "yellow", "green", "cream", "saffron", "maroon"]) {
    if (lower.includes(known)) {
      return known.charAt(0).toUpperCase() + known.slice(1);
    }
  }
  return "Multicolor";
}

function buildMerchantFeedXml(products) {
  const itemsXml = [];

  for (const product of products) {
    const id = product?.id;
    const priceNum = Number(product?.price || 0);
    const images = resolveColorImagePairs(product);
    if (!id || !(priceNum > 0) || images.length === 0) {
      continue;
    }

    const categoryName =
      product?.category_details?.name ||
      (typeof product?.category === "string" ? product.category : "") ||
      "Devotional Clothing";
    const section = String(product?.section || product?.category_details?.section || "women").toLowerCase();
    const title = buildProductTitle(product, categoryName);
    const description = buildProductDescription(product, categoryName);
    const link = `${SITE_BASE_URL}/product/${id}`;
    const originalPriceNum = Number(product?.original_price || priceNum);
    const discountPercent = Number(product?.discount_percent || 0);
    const hasSale = discountPercent > 0 && originalPriceNum > priceNum;

    const availability =
      String(product?.stock_status || "").toLowerCase() === "out of stock"
        ? "out_of_stock"
        : "in_stock";

    const weightGrams = parseWeightGrams(product?.weight, categoryName);
    const googleCategory = resolveGoogleCategory(categoryName, section);
    const gender = resolveGender(section, categoryName);
    const ageGroup = section === "kids" ? "kids" : "adult";
    const colorAttr = resolveColorAttribute(product);
    const sizeAttr = resolveFirstAvailableSize(product);
    const fabric = String(product?.fabric || "").trim();

    const lines = [
      "    <item>",
      `      <g:id>YS-${escapeXml(id)}</g:id>`,
      `      <g:title>${escapeXml(title)}</g:title>`,
      `      <g:description>${escapeXml(description)}</g:description>`,
      `      <g:link>${escapeXml(link)}</g:link>`,
      `      <g:image_link>${escapeXml(images[0])}</g:image_link>`,
    ];

    for (const extraImg of images.slice(1, 10)) {
      lines.push(`      <g:additional_image_link>${escapeXml(extraImg)}</g:additional_image_link>`);
    }

    lines.push(
      `      <g:availability>${availability}</g:availability>`,
      `      <g:price>${(hasSale ? originalPriceNum : priceNum).toFixed(2)} INR</g:price>`
    );

    if (hasSale) {
      lines.push(`      <g:sale_price>${priceNum.toFixed(2)} INR</g:sale_price>`);
    }

    lines.push(
      "      <g:brand>Yamuna Store</g:brand>",
      "      <g:condition>new</g:condition>",
      "      <g:identifier_exists>false</g:identifier_exists>",
      `      <g:google_product_category>${escapeXml(googleCategory)}</g:google_product_category>`,
      `      <g:product_type>${escapeXml(`${section} > ${categoryName}`)}</g:product_type>`,
      `      <g:gender>${gender}</g:gender>`,
      `      <g:age_group>${ageGroup}</g:age_group>`,
      `      <g:color>${escapeXml(colorAttr)}</g:color>`,
      `      <g:size>${escapeXml(sizeAttr)}</g:size>`,
      `      <g:shipping_weight>${weightGrams} g</g:shipping_weight>`
    );

    if (fabric) {
      lines.push(`      <g:material>${escapeXml(fabric.slice(0, 200))}</g:material>`);
    }

    lines.push("    </item>");
    itemsXml.push(lines.join("\n"));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>Yamuna Store Vrindavan - Product Catalog</title>",
    `    <link>${SITE_BASE_URL}</link>`,
    "    <description>Authentic devotional clothing and temple attire handcrafted in Sri Vrindavan Dham.</description>",
    ...itemsXml,
    "  </channel>",
    "</rss>",
  ].join("\n");
}

export async function onRequest(context) {
  const method = context.request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let products = null;
  let feedSource = "origin";

  try {
    const res = await fetch(PRODUCTS_API_URL, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);

    if (res.ok && (res.headers.get("content-type") || "").includes("application/json")) {
      const parsed = await res.json();
      if (Array.isArray(parsed) && parsed.length > 0) {
        products = parsed;
      }
    }
  } catch {
    clearTimeout(timer);
  }

  if (!products && context.env?.CATALOG_KV) {
    try {
      const kvRaw = await context.env.CATALOG_KV.get("catalog:v1:products:all");
      if (kvRaw) {
        const kvParsed = JSON.parse(kvRaw);
        const list = kvParsed?.body ? JSON.parse(kvParsed.body) : null;
        if (Array.isArray(list) && list.length > 0) {
          products = list;
          feedSource = "kv";
        }
      }
    } catch {
      // ignore KV error
    }
  }

  if (!products && context.env?.ASSETS) {
    try {
      const snapUrl = new URL("/fallback-catalog/products.json", context.request.url);
      const snapRes = await context.env.ASSETS.fetch(new Request(snapUrl.toString()));
      if (snapRes.ok) {
        const snapList = await snapRes.json();
        if (Array.isArray(snapList) && snapList.length > 0) {
          products = snapList;
          feedSource = "snapshot";
        }
      }
    } catch {
      // ignore snapshot error
    }
  }

  if (!products) {
    return new Response("Upstream product catalog temporarily unavailable", {
      status: 503,
      headers: {
        "Retry-After": "30",
        "Cache-Control": "no-store",
      },
    });
  }

  const xmlBody = buildMerchantFeedXml(products);
  return new Response(method === "HEAD" ? null : xmlBody, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=3600",
      "X-Feed-Items": String(products.length),
      "X-Feed-Source": feedSource,
    },
  });
}
