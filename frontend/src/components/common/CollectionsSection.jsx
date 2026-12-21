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
    hindi: "गोपी वस्त्र",
    category: "Gopi Dress",
    image: collectionCover1,
  },
  {
    id: "sarees",
    title: "Sarees",
    hindi: "साड़ी संग्रह",
    category: "Sarees",
    image: collectionCover2,
  },
  {
    id: "kurties",
    title: "Kurties",
    hindi: "कुर्ती संग्रह",
    category: "Kurties",
    image: collectionCover3,
  },
  {
    id: "dhoti-kurta",
    title: "Dhoti Kurta",
    hindi: "धोती कुर्ता",
    category: "Dhoti Kurta",
    image: collectionCover5,
  },
];

const QUICK_STORIES = [
  { label: "Gopi Dress", to: "/collections?category=Gopi%20Dress", image: collectionCover1 },
  { label: "Sarees", to: "/collections?category=Sarees", image: collectionCover2 },
  { label: "Kurtas", to: "/collections?section=men", image: collectionCover5 },
  { label: "Yogi Pants", to: "/collections?category=Yogi%20Pants", image: collectionCover3 },
  { label: "Accessories", to: "/collections?section=accessories", image: collectionCover4 },
  { label: "All Pieces", to: "/collections", image: collectionCover1 },
];

const HINDI_LABELS = {
  "gopi dress": "गोपी वस्त्र",
  sarees: "साड़ी संग्रह",
  kurties: "कुर्ती संग्रह",
  kurta: "कुर्ता",
  "dhoti kurta": "धोती कुर्ता",
  "dhoti-kurta set": "धोती कुर्ता",
  dupattas: "दुपट्टा व चादर",
  accessories: "भक्ति सामग्री",
  anarkali: "अनारकली",
};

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

  useEffect(() => {
    let isMounted = true;
    const fetchCategories = async () => {
      try {
        const response = await api.get("/api/categories/");
        if (!isMounted) return;

        if (response.data && Array.isArray(response.data) && response.data.length > 0) {
          const fallbackList = [
            collectionCover1,
            collectionCover2,
            collectionCover3,
            collectionCover4,
            collectionCover5,
          ];

          const sorted = [...response.data].sort((a, b) => {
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
              hindi: HINDI_LABELS[key] || "वृन्दावन संग्रह",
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

    fetchCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  const displayCollections = collections.slice(0, MAX_DISPLAY_SLOTS);

  return (
    <section className="collections-section">
      {/* Mobile Story Strip (Gen-Z Instant Tap Navigation) */}
      <div className="mobile-story-strip" aria-label="Quick category browse">
        {QUICK_STORIES.map((story) => (
          <Link to={story.to} className="mobile-story-item" key={story.label}>
            <span className="mobile-story-ring">
              <img src={story.image} alt={story.label} loading="lazy" />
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
        {displayCollections.map((collection, index) => {
          const hindiSubtitle =
            collection.hindi ||
            HINDI_LABELS[(collection.title || "").toLowerCase().trim()] ||
            "वृन्दावन संग्रह";

          return (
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
                  <span className="collection-card-hindi">{hindiSubtitle}</span>
                  <span className="collection-card-number">0{index + 1}</span>
                  <h3 className="collection-card-title">{collection.title}</h3>
                  <span className="collection-card-arrow">Explore →</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default CollectionsSection;
