import { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/client";
import { useCurrency } from "../../context/CurrencyContext";

function FeaturedProducts() {
  const [products, setProducts] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_featured");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [];
  });
  const [loading, setLoading] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_featured");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return false;
      }
    } catch (e) {}
    return true;
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const fetchFeaturedProducts = async () => {
      try {
        const response = await api.get("/api/products/");
        if (!isMounted) return;

        if (
          response.data &&
          Array.isArray(response.data) &&
          response.data.length > 0
        ) {
          const apiProducts = response.data
            .map((p) => {
              const img =
                p.images?.[0]?.image ||
                p.image ||
                (Array.isArray(p.images) && typeof p.images[0] === "string"
                  ? p.images[0]
                  : null);

              const catName =
                typeof p.category === "string"
                  ? p.category
                  : p.category_details?.name ||
                    p.category?.name ||
                    "Sacred Attire";

              const badge = p.is_best_seller
                ? "Best Seller"
                : p.is_new_collection
                ? "New Arrival"
                : "Sacred Vrindavan";

              return {
                id: p.id,
                name: p.name,
                categoryName: catName,
                price: Number(p.price) || 0,
                image: img,
                badge,
                is_best_seller: p.is_best_seller,
                is_new_collection: p.is_new_collection,
              };
            })
            .filter((p) => Boolean(p.image));

          let featuredList = apiProducts.filter(
            (p) => p.is_best_seller || p.is_new_collection
          );

          if (featuredList.length === 0) {
            featuredList = apiProducts;
          } else if (featuredList.length < 6) {
            const nonFeatured = apiProducts.filter(
              (p) => !featuredList.some((f) => f.id === p.id)
            );
            featuredList = [...featuredList, ...nonFeatured];
          }

          const topFeatured = featuredList.slice(0, 6);
          setProducts(topFeatured);
          try {
            sessionStorage.setItem(
              "ys_cached_featured",
              JSON.stringify(topFeatured)
            );
          } catch (e) {}
        } else {
          setProducts([]);
        }
      } catch (error) {
        console.error("Unable to load featured products:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchFeaturedProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  const nextProduct = useCallback(() => {
    if (products.length === 0) return;
    setActiveIndex((current) => (current + 1) % products.length);
  }, [products.length]);

  const previousProduct = useCallback(() => {
    if (products.length === 0) return;
    setActiveIndex(
      (current) => (current - 1 + products.length) % products.length
    );
  }, [products.length]);

  // Touch Swipe Gesture Handling (Finger swiping on mobile phones)
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  const handleTouchStart = (e) => {
    setIsPaused(true);
    if (e.touches && e.touches[0]) {
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleTouchEnd = (e) => {
    setIsPaused(false);
    if (touchStartX.current === null || touchStartY.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaX = touchStartX.current - touchEndX;
    const deltaY = touchStartY.current - touchEndY;

    // Minimum swipe threshold: 38px, horizontal movement must dominate vertical scrolling
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 38) {
      if (deltaX > 0) {
        // Swiped left -> advance forward
        nextProduct();
      } else {
        // Swiped right -> go backward
        previousProduct();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Keyboard Arrow Key Navigation (Left / Right Arrow)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          document.activeElement?.tagName
        )
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        previousProduct();
      } else if (e.key === "ArrowRight") {
        nextProduct();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previousProduct, nextProduct]);

  useEffect(() => {
    if (products.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % products.length);
    }, 5500);

    return () => clearInterval(timer);
  }, [products.length, isPaused]);

  if (!loading && products.length === 0) {
    return null;
  }

  const isSkeleton = loading && products.length === 0;

  const getProduct = (offset) => {
    if (products.length === 0) return null;
    return products[
      (activeIndex + offset + products.length) % products.length
    ];
  };

  const previous = getProduct(-1);
  const active = getProduct(0);
  const next = getProduct(1);

  const handleCardClick = (product) => {
    if (product.id) {
      navigate(`/product/${product.id}`);
    } else {
      navigate("/collections");
    }
  };

  return (
    <section
      className="featured-products-section"
      aria-label="Featured Sacred Vrindavan Attire"
    >
      <div className="featured-products-background-circle" />

      <div className="featured-products-content">
        <p className="featured-products-eyebrow">
          ॥ श्री राधेश्याम ॥ · CURATED SPOTLIGHT
        </p>

        <h2>
          A little more
          <br />
          <span>meaning</span> in
          <br />
          what you wear.
        </h2>

        <p className="featured-products-description">
          We handcraft and select pieces that carry the spirit of
          Vrindavan into everyday life — pure, comfortable and consecrated
          for moments of devotion, darshan, and temple seva.
        </p>

        <Link
          to="/collections"
          className="featured-products-button"
        >
          EXPLORE THE COLLECTION
          <span>→</span>
        </Link>
      </div>

      <div
        className="featured-products-showcase"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        tabIndex={0}
        role="region"
        aria-label="Featured collection carousel. Swipe with finger or use arrow keys."
      >
        {isSkeleton ? (
          <div className="featured-skeleton-card">
            <div className="featured-skeleton-shimmer" />
            <div className="featured-skeleton-inner">
              <span className="featured-skeleton-badge">॥ श्री राधेश्याम ॥</span>
              <span className="featured-skeleton-text">Curating Sacred Spotlight...</span>
            </div>
          </div>
        ) : (
          <>
            <button
          type="button"
          className="featured-products-arrow featured-products-arrow-left"
          onClick={previousProduct}
          aria-label="Previous featured creation"
          title="Previous (Left Arrow)"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        {previous && (
          <div
            className="featured-product-card featured-product-card-back-left"
            onClick={previousProduct}
            role="button"
            tabIndex={0}
            title={`Switch to: ${previous.name}`}
            aria-label={`Previous creation: ${previous.name}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                previousProduct();
              }
            }}
          >
            <img src={previous.image} alt={previous.name} />
            <div className="featured-side-card-overlay">
              <span>← {previous.name}</span>
            </div>
          </div>
        )}

        {active && (
          <div
            className="featured-product-card featured-product-card-main"
            onClick={() => handleCardClick(active)}
            role="button"
            tabIndex={0}
            aria-label={`View ${active.name}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                handleCardClick(active);
              }
            }}
          >
            <img src={active.image} alt={active.name} />

            <div className="featured-product-info">
              <div className="featured-product-meta-line">
                <p>{active.categoryName}</p>
                {active.badge && (
                  <span className="featured-product-badge-inline">{active.badge}</span>
                )}
              </div>
              <h3>{active.name}</h3>
              <div className="featured-product-bottom-row">
                <span className="featured-product-price">
                  {formatPrice(active.price).formatted}
                </span>
                <span className="featured-product-cta-text">
                  View Details →
                </span>
              </div>
            </div>
          </div>
        )}

        {next && (
          <div
            className="featured-product-card featured-product-card-back-right"
            onClick={nextProduct}
            role="button"
            tabIndex={0}
            title={`Switch to: ${next.name}`}
            aria-label={`Next creation: ${next.name}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                nextProduct();
              }
            }}
          >
            <img src={next.image} alt={next.name} />
            <div className="featured-side-card-overlay">
              <span>{next.name} →</span>
            </div>
          </div>
        )}

        <button
          type="button"
          className="featured-products-arrow featured-products-arrow-right"
          onClick={nextProduct}
          aria-label="Next featured creation"
          title="Next (Right Arrow)"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        <div className="featured-products-pagination">
          <span className="pagination-line" />

          {products.map((item, index) => (
            <button
              key={`${item.name}-${index}`}
              type="button"
              className={`featured-pagination-dot ${
                index === activeIndex ? "active" : ""
              }`}
              onClick={() => setActiveIndex(index)}
              aria-label={`Show featured creation ${index + 1}: ${item.name}`}
            />
          ))}

          <span className="pagination-line" />
        </div>
      </>
    )}
  </div>
    </section>
  );
}

export default FeaturedProducts;