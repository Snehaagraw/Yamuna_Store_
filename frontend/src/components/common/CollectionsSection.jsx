import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";

import collectionCover1 from "../../assets/images/collectionCover1.webp";
import collectionCover2 from "../../assets/images/collectionCover2.webp";
import collectionCover3 from "../../assets/images/collectionCover3.webp";
import collectionCover4 from "../../assets/images/collectionCover4.webp";
import collectionCover5 from "../../assets/images/collectionCover5.webp";

const INITIAL_FLAGSHIP_COLLECTIONS = [
  {
    id: "gopi-dress",
    title: "Gopi Dress",
    category: "Gopi Dress",
    image: collectionCover1,
  },
  {
    id: "sarees",
    title: "Sarees",
    category: "Sarees",
    image: collectionCover2,
  },
  {
    id: "kurties",
    title: "Kurties",
    category: "Kurties",
    image: collectionCover3,
  },
  {
    id: "dhoti-kurta",
    title: "Dhoti Kurta",
    category: "Dhoti Kurta",
    image: collectionCover5,
  },
];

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
    categoryNames: ["bags", "dupatta-harinam chadar", "accessories"],
    section: "accessories",
  },
  {
    key: "all-pieces",
    label: "All Pieces",
    to: "/collections",
    isAllPieces: true,
  },
];

const getProductImage = (product) =>
  product?.images?.[0]?.image ||
  product?.image ||
  (Array.isArray(product?.images) && typeof product.images[0] === "string"
    ? product.images[0]
    : "");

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

const resolveQuickStories = (categories = [], products = []) =>
  QUICK_STORY_SPECS.map((spec) => {
    if (spec.isAllPieces) {
      return spec;
    }

    const matchedProductByCat = products.find((p) => {
      const cat = getProductCatName(p);
      return spec.categoryNames.some((target) => cat === target) && getProductImage(p);
    });

    const matchedCategory = categories.find((c) =>
      spec.categoryNames.some((target) => (c?.name || "").toLowerCase().trim() === target)
    );

    const matchedProductBySection = products.find(
      (p) => getProductSection(p) === spec.section && getProductImage(p)
    );

    const image =
      getProductImage(matchedProductByCat) ||
      matchedCategory?.image ||
      getProductImage(matchedProductBySection) ||
      "";

    return {
      ...spec,
      image,
    };
  });

const FALLBACK_COVERS = {
  "gopi dress": collectionCover1,
  sarees: collectionCover2,
  kurties: collectionCover3,
  dupattas: collectionCover4,
  "dhoti kurta": collectionCover5,
};

const MAX_DISPLAY_SLOTS = 4;

const PRIORITY_ORDER = ["gopi dress", "sarees", "dhoti kurta", "kurties", "dupattas"];

function CollectionsSection() {
  const [collections, setCollections] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_collections");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_FLAGSHIP_COLLECTIONS;
  });

  const [quickStories, setQuickStories] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_quick_stories_v2");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return QUICK_STORY_SPECS;
  });

  useEffect(() => {
    let isMounted = true;
    const fetchCollectionsAndRecentMedia = async () => {
      try {
        const [catRes, prodRes] = await Promise.allSettled([
          api.get("/api/categories/"),
          api.get("/api/products/"),
        ]);
        if (!isMounted) return;

        const categories =
          catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)
            ? catRes.value.data
            : [];

        const rawProdData =
          prodRes.status === "fulfilled" ? prodRes.value?.data : null;
        const products = Array.isArray(rawProdData)
          ? rawProdData
          : Array.isArray(rawProdData?.results)
          ? rawProdData.results
          : [];

        if (categories.length > 0 || products.length > 0) {
          const resolvedStories = resolveQuickStories(categories, products);
          setQuickStories(resolvedStories);
          try {
            sessionStorage.setItem(
              "ys_cached_quick_stories_v2",
              JSON.stringify(resolvedStories)
            );
          } catch {
            // ignore
          }
        }

        if (categories.length > 0) {
          const fallbackList = [
            collectionCover1,
            collectionCover2,
            collectionCover3,
            collectionCover4,
            collectionCover5,
          ];

          const sorted = [...categories].sort((a, b) => {
            const indexA = PRIORITY_ORDER.indexOf(a.name.toLowerCase().trim());
            const indexB = PRIORITY_ORDER.indexOf(b.name.toLowerCase().trim());
            if (indexA !== -1 && indexB !== -1) return indexA - indexB;
            if (indexA !== -1) return -1;
            if (indexB !== -1) return 1;
            return 0;
          });

          const limited = sorted.slice(0, MAX_DISPLAY_SLOTS);

          const dynamicCollections = limited.map((cat, index) => {
            const key = cat.name.toLowerCase().trim();
            const fallback =
              FALLBACK_COVERS[key] || fallbackList[index % fallbackList.length];

            return {
              id: cat.id,
              title: cat.name,
              category: cat.name,
              image: cat.image || fallback,
            };
          });

          setCollections(dynamicCollections);
          try {
            sessionStorage.setItem(
              "ys_cached_collections",
              JSON.stringify(dynamicCollections)
            );
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error(
          "Failed to load dynamic collections for home section:",
          err
        );
      }
    };

    fetchCollectionsAndRecentMedia();
    return () => {
      isMounted = false;
    };
  }, []);

  const displayCollections = collections.slice(0, MAX_DISPLAY_SLOTS);

  return (
    <section className="collections-section">
      {/* Mobile Story Strip (Live Product Thumbnails + Explore All Arrow) */}
      <div className="mobile-story-strip" aria-label="Quick category browse">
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
                <img src={story.image} alt={story.label} loading="lazy" />
              ) : (
                <span className="mobile-story-icon-circle" aria-hidden="true" />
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

      <div className="collection-grid">
        {displayCollections.map((collection, index) => (
            <Link
              to={`/collections?category=${encodeURIComponent(collection.category)}`}
              className="collection-card haveli-portal-card"
              key={collection.category}
            >
              <div className="haveli-portal-inner">
                <div className="haveli-portal-arch">
                  <img
                    src={collection.image}
                    alt={collection.title}
                    className="collection-card-image"
                    loading="lazy"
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
    </section>
  );
}

export default CollectionsSection;
