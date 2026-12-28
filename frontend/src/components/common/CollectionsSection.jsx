import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";
import collectionBackdropArt from "../../assets/images/collectionCardFrameArt.webp";
import {
  getCachedCategories,
  getCachedProducts,
  getProductPrimaryImage,
  optimizeCloudinaryUrl,
  setCachedCategories,
  setCachedProducts,
  sortProductsNewest,
  subscribeCatalogUpdate,
} from "../../utils/catalogCache";

const QUICK_STORY_SPECS = [
  {
    key: "gopi-dress",
    label: "Gopi Dress",
    to: "/collections?category=Gopi%20Dress",
    categoryNames: ["gopi dress"],
    section: "women",
  },
  {
    key: "sarees",
    label: "Sarees",
    to: "/collections?category=Sarees",
    categoryNames: ["sarees"],
    section: "women",
  },
  {
    key: "kurtas",
    label: "Kurtas",
    to: "/collections?section=men",
    categoryNames: ["kurta", "dhoti-kurta set", "dhoti kurta"],
    section: "men",
  },
  {
    key: "yogi-pants",
    label: "Yogi Pants",
    to: "/collections?category=Yogi%20Pants",
    categoryNames: ["yogi pants"],
    section: "men",
  },
  {
    key: "accessories",
    label: "Accessories",
    to: "/collections?section=accessories",
    categoryNames: ["bead-bags", "bags", "dupatta-harinam chadar", "accessories"],
    section: "accessories",
  },
  {
    key: "all-pieces",
    label: "All Pieces",
    to: "/collections",
    isAllPieces: true,
  },
];

const SHOWCASE_TABS = [
  { key: "curated", label: "Curated Flagship" },
  { key: "women", label: "Women's Attire" },
  { key: "men", label: "Men's Attire" },
  { key: "accessories", label: "Accessories" },
];

const SECTION_LABELS = {
  women: "Women's",
  men: "Men's",
  kids: "Kids'",
  accessories: "Unisex",
};

const MAX_DISPLAY_SLOTS = 4;

const PRIORITY_ORDER = [
  "gopi dress",
  "sarees",
  "lehanga-kurti",
  "dhoti-kurta set",
  "anarkali",
  "kurta",
  "bead-bags",
  "yogi pants",
  "bags",
  "dupatta-harinam chadar",
];

const getProductCatName = (product) =>
  (typeof product?.category === "string"
    ? product.category
    : product?.category_details?.name || ""
  )
    .toLowerCase()
    .trim();

const getProductSection = (product) =>
  (product?.category_details?.section || product?.section || "")
    .toLowerCase()
    .trim();

const resolveQuickStories = (categories = [], newestProducts = []) =>
  QUICK_STORY_SPECS.map((spec) => {
    if (spec.isAllPieces) return spec;

    const matchedProductByCat = newestProducts.find((p) => {
      const cat = getProductCatName(p);
      return spec.categoryNames.some((target) => cat === target) && getProductPrimaryImage(p);
    });

    const matchedCategory = categories.find((c) =>
      spec.categoryNames.some((target) => (c?.name || "").toLowerCase().trim() === target)
    );

    const matchedProductBySection = newestProducts.find(
      (p) => getProductSection(p) === spec.section && getProductPrimaryImage(p)
    );

    const rawImage =
      getProductPrimaryImage(matchedProductByCat) ||
      matchedCategory?.image ||
      getProductPrimaryImage(matchedProductBySection) ||
      "";

    return {
      ...spec,
      image: optimizeCloudinaryUrl(rawImage, { width: 240 }),
    };
  });

const resolveShowcaseCollections = (categories = [], newestProducts = [], activeTab = "curated") => {
  if (!Array.isArray(categories) || categories.length === 0) return [];

  const filtered =
    activeTab === "curated"
      ? categories
      : categories.filter((c) => (c?.section || "women").toLowerCase().trim() === activeTab);

  const sorted = [...filtered].sort((a, b) => {
    const nameA = (a?.name || "").toLowerCase().trim();
    const nameB = (b?.name || "").toLowerCase().trim();
    const indexA = PRIORITY_ORDER.indexOf(nameA);
    const indexB = PRIORITY_ORDER.indexOf(nameB);
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return 0;
  });

  return sorted
    .map((cat) => {
      const catKey = (cat?.name || "").toLowerCase().trim();
      const matchingProducts = newestProducts.filter((p) => getProductCatName(p) === catKey);
      const latestWithImage = matchingProducts.find((p) => Boolean(getProductPrimaryImage(p)));
      const rawImage = getProductPrimaryImage(latestWithImage) || cat?.image || "";
      const secKey = (cat?.section || "women").toLowerCase().trim();
      return {
        id: cat.id,
        title: cat.name,
        category: cat.name,
        sectionLabel: SECTION_LABELS[secKey] || "Atelier",
        count: matchingProducts.length || Number(cat.product_count || 0),
        image: optimizeCloudinaryUrl(rawImage, { width: 600 }),
      };
    })
    .filter((item) => Boolean(item.image) && (activeTab !== "curated" || item.count > 0))
    .slice(0, MAX_DISPLAY_SLOTS);
};

function CollectionsSection() {
  const [categories, setCategories] = useState(() => getCachedCategories());
  const [products, setProducts] = useState(() => getCachedProducts());
  const [activeTab, setActiveTab] = useState("curated");
  const [loading, setLoading] = useState(
    () => getCachedCategories().length === 0 && getCachedProducts().length === 0
  );

  useEffect(() => {
    let isMounted = true;
    const fetchCollectionsAndRecentMedia = async () => {
      try {
        const [catRes, prodRes] = await Promise.allSettled([
          api.get("/api/categories/"),
          api.get("/api/products/"),
        ]);
        if (!isMounted) return;

        if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
          setCategories(catRes.value.data);
          setCachedCategories(catRes.value.data);
        }

        const rawProdData =
          prodRes.status === "fulfilled" ? prodRes.value?.data : null;
        const prodList = Array.isArray(rawProdData)
          ? rawProdData
          : Array.isArray(rawProdData?.results)
          ? rawProdData.results
          : [];

        if (prodList.length > 0) {
          setProducts(prodList);
          setCachedProducts(prodList);
        }
      } catch (err) {
        console.error("Failed to load dynamic collections for home section:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchCollectionsAndRecentMedia();
    const unsubCats = subscribeCatalogUpdate("categories", (data) => {
      if (isMounted) setCategories(data);
    });
    const unsubProds = subscribeCatalogUpdate("products", (data) => {
      if (isMounted) setProducts(data);
    });
    return () => {
      isMounted = false;
      unsubCats();
      unsubProds();
    };
  }, []);

  const newestProducts = useMemo(() => sortProductsNewest(products), [products]);
  const quickStories = useMemo(
    () => resolveQuickStories(categories, newestProducts),
    [categories, newestProducts]
  );
  const displayCollections = useMemo(
    () => resolveShowcaseCollections(categories, newestProducts, activeTab),
    [categories, newestProducts, activeTab]
  );

  const isColdLoading = loading && displayCollections.length === 0;

  return (
    <section
      className="collections-section"
      style={{ "--collections-wallpaper": `url(${collectionBackdropArt})` }}
    >
      <div className="collections-wallpaper" aria-hidden="true" />
      <div className="collections-wallpaper-veil" aria-hidden="true" />

      <p className="sr-only" role="status">
        {isColdLoading ? "Loading latest Yamuna Store collections" : ""}
      </p>

      {/* Mobile Story Strip (Live Latest Product Thumbnails + Explore All Arrow) */}
      <div
        className={`mobile-story-strip${isColdLoading ? " is-skeleton" : ""}`}
        aria-label="Quick category browse"
        aria-busy={isColdLoading || undefined}
      >
        {quickStories.map((story) => (
          <Link to={story.to} className="mobile-story-item" key={story.key || story.label}>
            <span className="mobile-story-ring">
              {story.isAllPieces ? (
                <span className="mobile-story-icon-circle" aria-hidden="true">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </span>
              ) : story.image ? (
                <img src={story.image} alt={story.label} loading="lazy" decoding="async" />
              ) : (
                <span className="mobile-story-skeleton-fill" aria-hidden="true" />
              )}
            </span>
            <span className="mobile-story-label">{story.label}</span>
          </Link>
        ))}
      </div>

      <div className="collections-section-header">
        <div>
          <p className="collections-section-eyebrow">
            <span className="eyebrow-hindi">॥ भक्ति और शृंगार ॥</span>
            <span>CURATED ATELIER</span>
          </p>
          <h2>
            Clothing for <em>every Devotee.</em>
          </h2>
        </div>

        <Link to="/collections" className="collections-section-link">
          VIEW ALL COLLECTIONS&nbsp;→
        </Link>
      </div>

      {/* Interactive Wardrobe Tabs */}
      <div className="collections-showcase-tabs" role="tablist" aria-label="Filter showcase by collection">
        {SHOWCASE_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`collections-tab-pill ${activeTab === tab.key ? "is-active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isColdLoading ? (
        <div
          className="collection-grid"
          aria-busy="true"
          aria-hidden="true"
        >
          {Array.from({ length: MAX_DISPLAY_SLOTS }).map((_, idx) => (
            <div className="editorial-collection-card is-skeleton" key={idx}>
              <div className="editorial-card-media">
                <div className="collection-portal-skeleton shimmer" />
              </div>
              <div className="editorial-card-caption">
                <div className="collection-plate-skel shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="collection-grid">
          {displayCollections.map((collection, index) => (
            <Link
              to={`/collections?category=${encodeURIComponent(collection.category)}`}
              className="editorial-collection-card"
              key={`${activeTab}-${collection.category}`}
            >
              <div className="editorial-card-media">
                <img
                  src={collection.image}
                  alt={collection.title}
                  className="editorial-card-image"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div className="editorial-card-caption">
                <div className="editorial-caption-meta">
                  <span>0{index + 1} · {collection.sectionLabel}</span>
                  {collection.count > 0 && (
                    <span className="editorial-caption-count">
                      {collection.count} {collection.count === 1 ? "Piece" : "Pieces"}
                    </span>
                  )}
                </div>

                <div className="editorial-caption-main">
                  <h3 className="editorial-card-title">{collection.title}</h3>
                  <span className="editorial-card-arrow" aria-hidden="true">→</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export default CollectionsSection;
