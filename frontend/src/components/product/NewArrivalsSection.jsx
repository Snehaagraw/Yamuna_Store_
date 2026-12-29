import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/client";
import ProductCard from "./ProductCard";
import { DiamondDivider, YamunaWaveDivider } from "../common/BrandLogo";
import palaceArchArt from "../../assets/images/vrindavanPalaceArch.webp";
import {
  getCachedProducts,
  getProductPrimaryImage,
  setCachedProducts,
  sortProductsNewest,
  subscribeCatalogUpdate,
} from "../../utils/catalogCache";

const NEW_ARRIVALS_LIMIT = 8;

function NewArrivalsSection() {
  const navigate = useNavigate();
  const railRef = useRef(null);

  const [allProducts, setAllProducts] = useState(() => getCachedProducts());
  const [loading, setLoading] = useState(() => getCachedProducts().length === 0);

  useEffect(() => {
    let isMounted = true;
    const loadLatest = async () => {
      try {
        const res = await api.get("/api/products/");
        if (!isMounted || !Array.isArray(res.data)) return;
        const list = res.data;
        if (list.length > 0) {
          setCachedProducts(list);
          setAllProducts(list);
        }
      } catch (err) {
        console.warn("Could not load new arrivals band:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadLatest();
    const unsubProds = subscribeCatalogUpdate("products", (data) => {
      if (isMounted) setAllProducts(data);
    });
    return () => {
      isMounted = false;
      unsubProds();
    };
  }, []);

  const products = useMemo(
    () =>
      sortProductsNewest(allProducts)
        .filter((item) => Boolean(getProductPrimaryImage(item)))
        .slice(0, NEW_ARRIVALS_LIMIT),
    [allProducts]
  );

  if (!loading && products.length === 0) return null;

  const isColdLoading = loading && products.length === 0;

  const scrollRail = (dir) => {
    if (!railRef.current) return;
    const step = Math.min(railRef.current.clientWidth * 0.8, 620);
    railRef.current.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <section
      className="new-arrivals-band"
      aria-label="New Arrivals Showcase"
      style={{ "--arch-bg": `url(${palaceArchArt})` }}
    >
      <div className="new-arrivals-backdrop" aria-hidden="true" />
      <div className="new-arrivals-scrim" aria-hidden="true" />

      <div className="new-arrivals-inner">
        <div className="new-arrivals-header">
          <h2>New Arrivals from Vrindavan</h2>
          <DiamondDivider dark />
          <p className="new-arrivals-sub">
            Freshly consecrated hand block prints, pure cotton-linen kurtas, and festive Brij ensembles.
          </p>
        </div>

        <p className="sr-only" role="status">
          {isColdLoading ? "Loading newest arrivals from Vrindavan" : ""}
        </p>

        {isColdLoading ? (
          <div className="new-arrivals-rail" aria-busy="true" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div className="new-arrivals-slot" key={idx}>
                <div className="new-arrivals-skeleton-card">
                  <div className="new-arrivals-skeleton-media shimmer" />
                  <div className="new-arrivals-skeleton-body">
                    <div className="new-arrivals-skeleton-line is-sm shimmer" />
                    <div className="new-arrivals-skeleton-line is-lg shimmer" />
                    <div className="new-arrivals-skeleton-line is-md shimmer" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="new-arrivals-rail-wrap">
            <button
              type="button"
              className="new-arrivals-arrow is-prev"
              onClick={() => scrollRail(-1)}
              aria-label="Scroll previous arrivals"
            >
              ‹
            </button>

            <div className="new-arrivals-rail" ref={railRef}>
              {products.map((item) => (
                <div className="new-arrivals-slot" key={item.id}>
                  <ProductCard
                    product={item}
                    onClick={() => navigate(`/product/${item.id}`)}
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              className="new-arrivals-arrow is-next"
              onClick={() => scrollRail(1)}
              aria-label="Scroll next arrivals"
            >
              ›
            </button>
          </div>
        )}

        <div className="new-arrivals-ctas">
          <Link to="/collections?section=women" className="new-arrivals-pill">
            Shop Women&apos;s
          </Link>
          <Link to="/collections?section=men" className="new-arrivals-pill">
            Shop Men&apos;s
          </Link>
          <Link
            to="/collections?section=accessories"
            className="new-arrivals-pill is-outline"
          >
            Explore Accessories
          </Link>
        </div>
      </div>
      <YamunaWaveDivider seam flip color="rgba(231, 200, 136, 0.68)" />
    </section>
  );
}

export default NewArrivalsSection;
