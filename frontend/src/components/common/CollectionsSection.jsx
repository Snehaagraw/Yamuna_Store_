import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";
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

const MAX_DISPLAY_SLOTS = 4;

function HaveliCornerOrnament({ side }) {
  return (
    <svg
      className={`haveli-corner-ornament is-${side}`}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 52C6 28 24 10 48 6"
        stroke="#c99846"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M12 38C12 22 23 11 39 11"
        stroke="#c99846"
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M13 13C18 13 22 17 22 22C17 22 13 18 13 13Z"
        fill="#c99846"
        opacity="0.55"
      />
      <path
        d="M27 8C30 9.5 31 12.5 29.5 15C26.5 13.5 25.5 10.5 27 8Z"
        fill="#5e1322"
        opacity="0.35"
      />
      <path
        d="M8 27C10.5 25.5 13.5 26.5 15 29.5C12.5 31 9.5 30 8 27Z"
        fill="#5e1322"
        opacity="0.35"
      />
      <circle cx="9" cy="9" r="2.2" fill="#c99846" opacity="0.78" />
      <circle cx="19" cy="9" r="1.3" fill="#c99846" opacity="0.58" />
      <circle cx="9" cy="19" r="1.3" fill="#c99846" opacity="0.58" />
    </svg>
  );
}

const PRIORITY_ORDER = [
  "gopi dress",
  "sarees",
  "lehanga-kurti",
  "dhoti-kurta set",
  "anarkali",
  "kurta",
  "bead-bags",
  "bags",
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

const resolveFlagshipCollections = (categories = [], newestProducts = []) => {
  if (!Array.isArray(categories) || categories.length === 0) return [];

  const sorted = [...categories].sort((a, b) => {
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
    .slice(0, MAX_DISPLAY_SLOTS)
    .map((cat) => {
      const catKey = (cat?.name || "").toLowerCase().trim();
      const latestProduct = newestProducts.find(
        (p) => getProductCatName(p) === catKey && getProductPrimaryImage(p)
      );
      const rawImage = getProductPrimaryImage(latestProduct) || cat?.image || "";
      return {
        id: cat.id,
        title: cat.name,
        category: cat.name,
        image: optimizeCloudinaryUrl(rawImage, { width: 600 }),
      };
    })
    .filter((item) => Boolean(item.image));
};

function CollectionsSection() {
  const [categories, setCategories] = useState(() => getCachedCategories());
  const [products, setProducts] = useState(() => getCachedProducts());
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
    () => resolveFlagshipCollections(categories, newestProducts),
    [categories, newestProducts]
  );

  const isColdLoading = loading && displayCollections.length === 0;

  return (
    <section className="collections-section">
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

      {isColdLoading ? (
        <div
          className="collection-grid"
          aria-busy="true"
          aria-hidden="true"
        >
          {Array.from({ length: MAX_DISPLAY_SLOTS }).map((_, idx) => (
            <div className="collection-card haveli-portal-card is-skeleton" key={idx}>
              <div className="haveli-portal-inner">
                <div className="collection-portal-skeleton shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="collection-grid">
          {displayCollections.map((collection, index) => (
            <Link
              to={`/collections?category=${encodeURIComponent(collection.category)}`}
              className="collection-card haveli-portal-card"
              key={collection.category}
            >
              <HaveliCornerOrnament side="left" />
              <HaveliCornerOrnament side="right" />
              <div className="haveli-portal-inner">
                <div className="haveli-portal-arch">
                  <img
                    src={collection.image}
                    alt={collection.title}
                    className="collection-card-image"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="haveli-portal-scrim" aria-hidden="true" />
                </div>

                <div className="collection-card-content">
                  <span className="collection-card-number">0{index + 1}</span>
                  <h3 className="collection-card-title">{collection.title}</h3>
                  <span className="collection-card-arrow">Explore →</span>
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
