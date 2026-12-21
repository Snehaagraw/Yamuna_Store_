import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api/client";

import Navbar from "../../components/navbar/Navbar";
import Footer from "../../components/footer/Footer";
import ProductGrid from "../../components/product/ProductGrid";
import collectionCover1 from "../../assets/images/collectionCover1.webp";
import collectionCover2 from "../../assets/images/collectionCover2.webp";
import collectionCover5 from "../../assets/images/collectionCover5.webp";
import palaceArchArt from "../../assets/images/vrindavanPalaceArch.webp";
import {
  IconLotus,
  IconWomensAttire,
  IconMensAttire,
  IconKidsAttire,
  IconAccessories,
} from "../../components/common/SacredIcons";

import "./Collections.css";

const LOOKBOOK_HIGHLIGHTS = [
  { label: "Gopi Dress", category: "Gopi Dress", image: collectionCover1 },
  { label: "Sarees", category: "Sarees", image: collectionCover2 },
  { label: "Dhoti Kurta", category: "Dhoti Kurta", image: collectionCover5 },
];

const SUBSECTIONS = [
  { key: "all", label: "All Creations", icon: <IconLotus size={22} />, tag: "Complete Catalog" },
  { key: "women", label: "Women's Attire", icon: <IconWomensAttire size={22} />, tag: "Gopi Dresses, Sarees, Kurtis" },
  { key: "men", label: "Men's Attire", icon: <IconMensAttire size={22} />, tag: "Dhoti Kurtas & Vedic Sets" },
  { key: "kids", label: "Kids' Attire", icon: <IconKidsAttire size={22} />, tag: "Little Devotees" },
  { key: "accessories", label: "Accessories", icon: <IconAccessories size={22} />, tag: "Patkas, Bags, Mala Jholis" },
];

const HERO_CONTENT = {
  all: {
    eyebrow: "॥ श्री राधेश्याम ॥ · SACRED VRINDAVAN WARDROBE",
    title: (
      <>
        Wear Your
        <br />
        <em>Devotion.</em>
      </>
    ),
    subtitle:
      "Handcrafted deity poshaks, festive Gopi skirts, dhoti kurtas, and devotional ensembles tailored with spiritual sanctity in Sri Vrindavan Dham.",
  },
  women: {
    eyebrow: "॥ श्री राधावल्लभ ॥ · SACRED WOMEN'S COLLECTION",
    title: (
      <>
        Devotional Grace
        <br />
        <em>& Holy Purity.</em>
      </>
    ),
    subtitle:
      "Handcrafted Gopi dresses, traditional silk sarees, flowy dupattas, and elegant kurtis consecrated in the sacred land of Sri Vrindavan Dham.",
  },
  men: {
    eyebrow: "॥ श्री गिरिराज धरण ॥ · SACRED MEN'S COLLECTION",
    title: (
      <>
        Traditional Dhoti
        <br />
        <em>Kurtas & Sets.</em>
      </>
    ),
    subtitle:
      "Pure handloom cotton & ceremonial silk dhoti kurtas tailored for temple darshan, parikrama, kirtan gatherings, and sacred festivities.",
  },
  kids: {
    eyebrow: "॥ नन्द नन्दन ॥ · SACRED KIDS' COLLECTION",
    title: (
      <>
        Adorn The Little
        <br />
        <em>Devotees of Kanha.</em>
      </>
    ),
    subtitle:
      "Comfortable, breathable, and auspicious traditional attire thoughtfully crafted for holy festivals, temple visits, and family ceremonies.",
  },
  accessories: {
    eyebrow: "॥ श्री यमुना कृपा ॥ · UNISEX DEVOTIONAL ACCESSORIES",
    title: (
      <>
        Sacred Patkas
        <br />
        <em>&amp; Mala Jholis.</em>
      </>
    ),
    subtitle:
      "Unisex devotional essentials including handcrafted patkas, japa mala jholis, cotton cloth bags, and temple accessories consecrated in Sri Vrindavan Dham.",
  },
};



const PAGE_SIZE = 12;

const normalizeText = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[-_]/g, " ");

const isCategoryMatch = (product, targetCategory) => {
  if (!targetCategory || targetCategory === "All" || targetCategory.startsWith("All")) {
    return true;
  }
  const target = normalizeText(targetCategory);
  if (target === "all" || target === "all pieces") return true;

  const prodCat = normalizeText(product.category);
  const prodCatName = normalizeText(product.category_details?.name);
  const prodCatSlug = normalizeText(product.category_details?.slug);

  return (
    prodCat === target ||
    prodCatName === target ||
    prodCatSlug === target
  );
};

const getProductSection = (product) => {
  return (
    product.section ||
    product.category_details?.section ||
    "women"
  ).toLowerCase();
};

function Collections() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read URL params
  const rawSectionParam = searchParams.get("section")?.toLowerCase();
  const initialSection = ["women", "men", "kids", "accessories"].includes(rawSectionParam)
    ? rawSectionParam
    : "all";

  const rawCategoryParam = searchParams.get("category");

  const [activeSection, setActiveSection] = useState(initialSection);
  const [activeCategory, setActiveCategory] = useState(rawCategoryParam || "All");
  const [categories, setCategories] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_categories_v2");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_categories_v2");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return false;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [products, setProducts] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_products_v2");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("search") || "");
  const [sortBy, setSortBy] = useState("Featured");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [loading, setLoading] = useState(() => {
    try {
      const cached = sessionStorage.getItem("ys_cached_products_v2");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return false;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [error, setError] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [gridColumns, setGridColumns] = useState(3);

  // Price Filter States
  const PRICE_PRESETS = [
    { id: "all", label: "All Prices", min: "", max: "" },
    { id: "under-1500", label: "Under ₹1,500", min: "", max: "1500" },
    { id: "1500-3000", label: "₹1,500 – ₹3,000", min: "1500", max: "3000" },
    { id: "3000-5000", label: "₹3,000 – ₹5,000", min: "3000", max: "5000" },
    { id: "above-5000", label: "Above ₹5,000", min: "5000", max: "" },
  ];

  const [priceRangePreset, setPriceRangePreset] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [customMinInput, setCustomMinInput] = useState("");
  const [customMaxInput, setCustomMaxInput] = useState("");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Sync state if URL search params change externally (e.g. Navbar click)
  useEffect(() => {
    const secParam = searchParams.get("section")?.toLowerCase();
    if (["women", "men", "kids", "accessories"].includes(secParam)) {
      setActiveSection(secParam);
    } else {
      setActiveSection("all");
    }

    const catParam = searchParams.get("category");
    if (catParam) {
      setActiveCategory(catParam);
    } else {
      setActiveCategory("All");
    }

    const qParam = searchParams.get("search");
    if (qParam !== null) {
      setSearchTerm(qParam);
    }
  }, [searchParams]);

  // Reset pagination when any filter changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeSection, activeCategory, searchTerm, sortBy, onlyInStock, minPrice, maxPrice]);

  // Fetch dynamic categories from backend
  useEffect(() => {
    let isMounted = true;
    const fetchCategories = async () => {
      try {
        if (categories.length === 0) setIsCategoriesLoading(true);
        const response = await api.get("/api/categories/");
        if (isMounted && Array.isArray(response.data)) {
          setCategories(response.data);
          try {
            sessionStorage.setItem("ys_cached_categories_v2", JSON.stringify(response.data));
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error("Failed to fetch dynamic categories in Collections:", err);
      } finally {
        if (isMounted) {
          setIsCategoriesLoading(false);
        }
      }
    };

    fetchCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch products
  useEffect(() => {
    let isMounted = true;
    const fetchProducts = async () => {
      try {
        if (products.length === 0) setLoading(true);
        setError("");

        const response = await api.get("/api/products/");
        if (!isMounted) return;
        const list = Array.isArray(response.data) ? response.data : [];
        setProducts(list);
        if (list.length > 0) {
          try {
            sessionStorage.setItem("ys_cached_products_v2", JSON.stringify(list));
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error("Failed to fetch products:", err);
        if (isMounted && products.length === 0) {
          setError(
            "Unable to load the collection right now. The server may be waking up — please refresh in a few seconds."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  // Calculate product counts per Sub-Section
  const sectionCounts = useMemo(() => {
    const counts = { all: products.length, women: 0, men: 0, kids: 0, accessories: 0 };
    products.forEach((p) => {
      const sec = getProductSection(p);
      if (counts[sec] !== undefined) {
        counts[sec] += 1;
      } else {
        counts.women += 1;
      }
    });
    return counts;
  }, [products]);

  const normalizeSection = (sec) => String(sec || "women").trim().toLowerCase();

  // Dynamic SEO page title for collections
  useEffect(() => {
    const originalTitle = document.title;
    let sectionTitle = "Sacred Devotional Collections";
    if (activeSection === "women") sectionTitle = "Women's Sacred Attire & Gopi Dresses";
    else if (activeSection === "men") sectionTitle = "Men's Traditional Dhoti Kurtas & Vedic Sets";
    else if (activeSection === "kids") sectionTitle = "Kids' Devotional Clothing";
    else if (activeSection === "accessories") sectionTitle = "Devotional Accessories, Patkas & Mala Jholis";

    const catSuffix =
      activeCategory &&
      !["all", "all women's", "all men's", "all kids'", "all accessories"].includes(activeCategory.toLowerCase())
        ? ` - ${activeCategory}`
        : "";

    document.title = `${sectionTitle}${catSuffix} | Yamuna Store Vrindavan`;

    return () => {
      document.title = originalTitle;
    };
  }, [activeSection, activeCategory]);

  // Filter categories for the active sub-section
  const displayedCategories = useMemo(() => {
    let list = [];
    const currentSec = normalizeSection(activeSection);

    if (currentSec === "all") {
      const seen = new Set();
      categories.forEach((c) => {
        const catName = String(c?.name || "").trim();
        if (catName && !seen.has(catName.toLowerCase())) {
          seen.add(catName.toLowerCase());
          list.push(catName);
        }
      });
    } else {
      list = categories
        .filter((c) => normalizeSection(c.section) === currentSec)
        .map((c) => String(c?.name || "").trim())
        .filter(Boolean);
    }

    const firstPill =
      currentSec === "women"
        ? "All Women's"
        : currentSec === "men"
        ? "All Men's"
        : currentSec === "kids"
        ? "All Kids'"
        : currentSec === "accessories"
        ? "All Accessories"
        : "All Pieces";

    return [firstPill, ...list];
  }, [activeSection, categories]);

  // Category counts within current active section
  const categoryCounts = useMemo(() => {
    const counts = {};
    const firstPill = displayedCategories[0];
    if (firstPill) {
      counts[firstPill] =
        activeSection === "all"
          ? products.length
          : products.filter((p) => getProductSection(p) === activeSection).length;
    }

    displayedCategories.slice(1).forEach((catName) => {
      counts[catName] = products.filter((p) => {
        const matchesSec =
          activeSection === "all" || getProductSection(p) === activeSection;
        return matchesSec && isCategoryMatch(p, catName);
      }).length;
    });

    return counts;
  }, [products, activeSection, displayedCategories]);

  // Sub-section click handler
  const handleSectionChange = (sectionKey) => {
    setActiveSection(sectionKey);
    setActiveCategory("All");
    const newParams = new URLSearchParams(searchParams);
    if (sectionKey === "all") {
      newParams.delete("section");
    } else {
      newParams.set("section", sectionKey);
    }
    newParams.delete("category");
    setSearchParams(newParams, { replace: true });
  };

  // Category click handler
  const handleCategoryClick = (categoryName) => {
    const isFirstPill = categoryName === displayedCategories[0];
    const newParams = new URLSearchParams(searchParams);

    if (isFirstPill || categoryName === "All") {
      setActiveCategory("All");
      newParams.delete("category");
    } else {
      setActiveCategory(categoryName);
      newParams.set("category", categoryName);
    }
    setSearchParams(newParams, { replace: true });
  };

  // Price filter helpers
  const hasActivePriceFilter =
    priceRangePreset !== "all" || minPrice !== "" || maxPrice !== "";

  const activePriceLabel = useMemo(() => {
    const matchedPreset = PRICE_PRESETS.find((p) => p.id === priceRangePreset);
    if (matchedPreset && matchedPreset.id !== "all") {
      return matchedPreset.label;
    }
    if (minPrice !== "" && maxPrice !== "") {
      return `₹${Number(minPrice).toLocaleString("en-IN")} – ₹${Number(maxPrice).toLocaleString("en-IN")}`;
    }
    if (minPrice !== "") {
      return `Above ₹${Number(minPrice).toLocaleString("en-IN")}`;
    }
    if (maxPrice !== "") {
      return `Under ₹${Number(maxPrice).toLocaleString("en-IN")}`;
    }
    return "Price Range";
  }, [priceRangePreset, minPrice, maxPrice]);

  const handleSelectPricePreset = (preset) => {
    setPriceRangePreset(preset.id);
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
    setCustomMinInput(preset.min);
    setCustomMaxInput(preset.max);
  };

  const handleApplyCustomPrice = (e) => {
    e?.preventDefault();
    const cleanMin = customMinInput.trim();
    const cleanMax = customMaxInput.trim();

    setMinPrice(cleanMin);
    setMaxPrice(cleanMax);
    setPriceRangePreset(cleanMin || cleanMax ? "custom" : "all");
  };

  const handleClearPriceFilter = () => {
    setPriceRangePreset("all");
    setMinPrice("");
    setMaxPrice("");
    setCustomMinInput("");
    setCustomMaxInput("");
  };

  // Clear all filters
  const clearAllFilters = () => {
    setActiveSection("all");
    setActiveCategory("All");
    setSearchTerm("");
    setOnlyInStock(false);
    handleClearPriceFilter();
    setIsMobileFiltersOpen(false);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete("section");
    newParams.delete("category");
    setSearchParams(newParams, { replace: true });
  };

  // Filtered and sorted products
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // 1. Sub-Section Filter
    if (activeSection !== "all") {
      result = result.filter(
        (product) => getProductSection(product) === activeSection
      );
    }

    // 2. Category Filter
    if (activeCategory && activeCategory !== "All" && activeCategory !== displayedCategories[0]) {
      result = result.filter((product) =>
        isCategoryMatch(product, activeCategory)
      );
    }

    // 3. In-Stock Filter
    if (onlyInStock) {
      result = result.filter(
        (product) =>
          product.stock_status !== "Out of Stock" &&
          !(
            typeof product.stock_status === "string" &&
            product.stock_status.toLowerCase().includes("out")
          )
      );
    }

    // 4. Price Filter
    if (minPrice !== "" && !isNaN(Number(minPrice))) {
      result = result.filter(
        (product) => Number(product.price || 0) >= Number(minPrice)
      );
    }
    if (maxPrice !== "" && !isNaN(Number(maxPrice))) {
      result = result.filter(
        (product) => Number(product.price || 0) <= Number(maxPrice)
      );
    }

    // 5. Search Filter
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase().trim();
      result = result.filter((product) => {
        const name = (product.name || "").toLowerCase();
        const cat = (product.category || "").toLowerCase();
        const catName = (product.category_details?.name || "").toLowerCase();
        const desc = (product.description || "").toLowerCase();
        const fabric = (product.fabric || "").toLowerCase();
        const sec = (product.section || "").toLowerCase();

        return (
          name.includes(search) ||
          cat.includes(search) ||
          catName.includes(search) ||
          desc.includes(search) ||
          fabric.includes(search) ||
          sec.includes(search)
        );
      });
    }

    // 6. Sorting
    if (sortBy === "Featured") {
      result.sort((a, b) => {
        const aFeatured =
          (a.is_new_collection ? 2 : 0) + (a.is_best_seller ? 1 : 0);
        const bFeatured =
          (b.is_new_collection ? 2 : 0) + (b.is_best_seller ? 1 : 0);
        return bFeatured - aFeatured;
      });
    }

    if (sortBy === "Newest") {
      result.sort(
        (a, b) =>
          new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
    }

    if (sortBy === "Price: Low to High") {
      result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }

    if (sortBy === "Price: High to Low") {
      result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }

    return result;
  }, [products, activeSection, activeCategory, displayedCategories, onlyInStock, minPrice, maxPrice, searchTerm, sortBy]);

  const paginatedProducts = useMemo(() => {
    return filteredProducts.slice(0, visibleCount);
  }, [filteredProducts, visibleCount]);

  const isFirstPillActive =
    activeCategory === "All" || activeCategory === displayedCategories[0];

  const hasActiveFilters =
    activeSection !== "all" ||
    !isFirstPillActive ||
    onlyInStock ||
    Boolean(searchTerm.trim()) ||
    hasActivePriceFilter;

  const currentHero = HERO_CONTENT[activeSection] || HERO_CONTENT.all;

  return (
    <>
      <Navbar />

      <main className="collections-page">
        {/* Collections Top Lookbook Hero */}
        <section
          className="collections-hero"
          style={{ "--hero-arch-art": `url(${palaceArchArt})` }}
        >
          <div className="collections-hero-backdrop" aria-hidden="true" />
          <div className="collections-hero-inner">
            <div className="collections-hero-text">
              <span className="collections-eyebrow">
                {currentHero.eyebrow}
              </span>

              <h1>{currentHero.title}</h1>

              <p>{currentHero.subtitle}</p>

              <div className="collections-hero-ribbon">
                <span className="hero-ribbon-item">
                  🌸 Consecrated in Sri Vrindavan Dham
                </span>
                <span className="hero-ribbon-item">
                  📦 Pan-India &amp; Global Express
                </span>
                <span className="hero-ribbon-item">
                  ⚖️ Fair Weight Shipping
                </span>
              </div>
            </div>

            {/* Staggered Gold-Bordered Lookbook Frames (Top Collection Showcase) */}
            <div className="collections-hero-lookbook" aria-label="Featured collections preview">
              {LOOKBOOK_HIGHLIGHTS.map((card, i) => (
                <button
                  key={card.category}
                  type="button"
                  className={`hero-lookbook-arch arch-pos-${i + 1}`}
                  onClick={() => handleCategoryClick(card.category)}
                  title={`Explore ${card.label}`}
                >
                  <img src={card.image} alt={card.label} />
                  <span className="hero-lookbook-caption">{card.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="collections-hero-scallop" aria-hidden="true" />
        </section>

        <section className="collections-content">
          {/* 1. Horizontal Wardrobe Section Tabs */}
          <div className="collections-subsections-nav">
            <div className="subsections-tabs-wrapper">
              {SUBSECTIONS.map((sec) => {
                const isActive = activeSection === sec.key;
                const count = sectionCounts[sec.key];

                return (
                  <button
                    key={sec.key}
                    type="button"
                    className={`subsection-tab-btn ${isActive ? "active" : ""}`}
                    onClick={() => handleSectionChange(sec.key)}
                    aria-label={`View ${sec.label}`}
                  >
                    <span className="subsection-tab-icon">{sec.icon}</span>
                    <div className="subsection-tab-info">
                      <span className="subsection-tab-title">{sec.label}</span>
                      <small className="subsection-tab-tag">{sec.tag}</small>
                    </div>
                    {count !== undefined && (
                      <span className="subsection-tab-count">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Two-Column Catalog Layout: Left Vertical Sidebar + Right Product Grid */}
          <div className="collections-catalog-layout">
            {/* Mobile Filter Backdrop */}
            {isMobileFiltersOpen && (
              <div
                className="collections-sidebar-backdrop"
                onClick={() => setIsMobileFiltersOpen(false)}
                aria-hidden="true"
              />
            )}

            {/* Left Vertical Filter Sidebar */}
            <aside
              className={`collections-sidebar ${isMobileFiltersOpen ? "is-open" : ""}`}
              aria-label="Filter collections"
            >
              <div className="sidebar-mobile-header">
                <h3>Filters &amp; Categories</h3>
                <button
                  type="button"
                  className="sidebar-close-btn"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  ✕
                </button>
              </div>

              {/* Sidebar Block 1: Search */}
              <div className="sidebar-filter-block">
                <h4 className="sidebar-block-title">Search Catalog</h4>
                <div className="sidebar-search-wrap">
                  <span className="deck-search-icon" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <line x1="20" y1="20" x2="16.2" y2="16.2" />
                    </svg>
                  </span>
                  <input
                    type="search"
                    className="sidebar-search-input"
                    placeholder="Kurta, Gopi Dress, Saree..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label="Search within active collection"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="deck-search-clear"
                      onClick={() => setSearchTerm("")}
                      aria-label="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Sidebar Block 2: Vertical Category List */}
              <div className="sidebar-filter-block">
                <h4 className="sidebar-block-title">
                  Categories
                  {isCategoriesLoading && (
                    <span className="sidebar-loading-dot">·</span>
                  )}
                </h4>
                <div className="sidebar-category-list">
                  {displayedCategories.map((catName, index) => {
                    const isSelected =
                      index === 0
                        ? isFirstPillActive
                        : normalizeText(activeCategory) === normalizeText(catName);
                    const count = categoryCounts[catName];

                    return (
                      <button
                        key={catName}
                        type="button"
                        className={`sidebar-cat-btn ${isSelected ? "active" : ""}`}
                        onClick={() => {
                          handleCategoryClick(catName);
                          setIsMobileFiltersOpen(false);
                        }}
                      >
                        <span className="sidebar-cat-dot" aria-hidden="true" />
                        <span className="sidebar-cat-name">{catName}</span>
                        {count !== undefined && (
                          <span className="sidebar-cat-count">{count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sidebar Block 3: Availability */}
              <div className="sidebar-filter-block">
                <h4 className="sidebar-block-title">Availability</h4>
                <button
                  type="button"
                  className={`sidebar-stock-toggle ${onlyInStock ? "active" : ""}`}
                  onClick={() => setOnlyInStock(!onlyInStock)}
                >
                  <span className="toggle-dot" />
                  <span>In Stock Only</span>
                </button>
              </div>

              {/* Sidebar Block 4: Price Range */}
              <div className="sidebar-filter-block">
                <div className="sidebar-block-header">
                  <h4 className="sidebar-block-title">Price Range (₹)</h4>
                  {hasActivePriceFilter && (
                    <button
                      type="button"
                      className="popover-reset-btn"
                      onClick={handleClearPriceFilter}
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="sidebar-price-presets">
                  {PRICE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`sidebar-price-btn ${
                        priceRangePreset === preset.id ? "active" : ""
                      }`}
                      onClick={() => handleSelectPricePreset(preset)}
                    >
                      <span className="sidebar-cat-dot" aria-hidden="true" />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>

                <form className="sidebar-custom-price" onSubmit={handleApplyCustomPrice}>
                  <div className="custom-price-inputs-row">
                    <div className="price-input-wrap">
                      <span className="currency-prefix">₹</span>
                      <input
                        type="number"
                        placeholder="Min"
                        value={customMinInput}
                        onChange={(e) => setCustomMinInput(e.target.value)}
                        min="0"
                        aria-label="Minimum price"
                      />
                    </div>
                    <span className="price-range-dash">–</span>
                    <div className="price-input-wrap">
                      <span className="currency-prefix">₹</span>
                      <input
                        type="number"
                        placeholder="Max"
                        value={customMaxInput}
                        onChange={(e) => setCustomMaxInput(e.target.value)}
                        min="0"
                        aria-label="Maximum price"
                      />
                    </div>
                  </div>
                  <button type="submit" className="sidebar-apply-price-btn">
                    Apply Price Range
                  </button>
                </form>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="sidebar-reset-all-btn"
                  onClick={clearAllFilters}
                >
                  Reset All Filters
                </button>
              )}
            </aside>

            {/* Right Main Column: Toolbar + Active Chips + Product Grid */}
            <div className="collections-main-col">
              {/* Top Sort & Mobile Filter Bar */}
              <div className="collections-toolbar">
                <div className="toolbar-left">
                  <button
                    type="button"
                    className="mobile-filter-trigger-btn"
                    onClick={() => setIsMobileFiltersOpen(true)}
                  >
                    <span>☰ Filters</span>
                    {hasActiveFilters && <span className="filter-active-badge" />}
                  </button>

                  <span className="collections-results-count">
                    {loading
                      ? "Curating sacred collection..."
                      : `Showing ${paginatedProducts.length} of ${
                          filteredProducts.length
                        } ${
                          filteredProducts.length === 1 ? "sacred piece" : "sacred pieces"
                        }`}
                  </span>
                </div>

                <div className="toolbar-right">
                  <div className="deck-sort-box">
                    <span className="deck-sort-label">Sort:</span>
                    <select
                      className="deck-sort-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      aria-label="Sort products"
                    >
                      <option value="Featured">Featured</option>
                      <option value="Newest">Newest Arrivals</option>
                      <option value="Price: Low to High">Price: Low to High</option>
                      <option value="Price: High to Low">Price: High to Low</option>
                    </select>
                  </div>

                  <div className="deck-density-toggle" aria-label="Layout view">
                    <button
                      type="button"
                      className={`density-btn ${gridColumns === 3 ? "active" : ""}`}
                      onClick={() => setGridColumns(3)}
                      title="Spacious 3-column view"
                    >
                      <span>|||</span>
                    </button>
                    <button
                      type="button"
                      className={`density-btn ${gridColumns === 4 ? "active" : ""}`}
                      onClick={() => setGridColumns(4)}
                      title="Compact 4-column view"
                    >
                      <span>||||</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Filters Ribbon */}
              {hasActiveFilters && (
                <div className="collections-active-filters">
                  <span className="active-filters-label">Active:</span>

                  {activeSection !== "all" && (
                    <span className="active-filter-chip">
                      Section:{" "}
                      <strong>
                        {SUBSECTIONS.find((s) => s.key === activeSection)?.label}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleSectionChange("all")}
                        aria-label="Remove section filter"
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {!isFirstPillActive && (
                    <span className="active-filter-chip">
                      Category: <strong>{activeCategory}</strong>
                      <button
                        type="button"
                        onClick={() => handleCategoryClick("All")}
                        aria-label="Remove category filter"
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {onlyInStock && (
                    <span className="active-filter-chip">
                      <strong>In Stock Only</strong>
                      <button
                        type="button"
                        onClick={() => setOnlyInStock(false)}
                        aria-label="Remove in-stock filter"
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {hasActivePriceFilter && (
                    <span className="active-filter-chip">
                      Price: <strong>{activePriceLabel}</strong>
                      <button
                        type="button"
                        onClick={handleClearPriceFilter}
                        aria-label="Remove price filter"
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  {searchTerm.trim() && (
                    <span className="active-filter-chip">
                      Search: <strong>"{searchTerm}"</strong>
                      <button
                        type="button"
                        onClick={() => setSearchTerm("")}
                        aria-label="Remove search filter"
                      >
                        ✕
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    className="clear-all-filters-btn"
                    onClick={clearAllFilters}
                  >
                    Reset All
                  </button>
                </div>
              )}

              {/* Skeleton Shimmer Loading State */}
              {loading && (
                <div className={`product-grid columns-${gridColumns}`}>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="collection-skeleton-card">
                      <div className="skeleton-image shimmer" />
                      <div className="skeleton-info">
                        <div className="skeleton-line skeleton-category shimmer" />
                        <div className="skeleton-line skeleton-title shimmer" />
                        <div className="skeleton-line skeleton-price shimmer" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {error && !loading && (
                <div className="collections-message collections-error">
                  <p>{error}</p>
                </div>
              )}

              {/* Empty State */}
              {!loading && !error && filteredProducts.length === 0 && (
                <div className="collections-empty-state">
                  <div className="collections-empty-icon">
                    <IconLotus size={38} />
                  </div>
                  <h3>
                    {!isFirstPillActive
                      ? `No pieces found in "${activeCategory}"`
                      : activeSection !== "all"
                      ? `No pieces currently found in ${SUBSECTIONS.find((s) => s.key === activeSection)?.label}`
                      : onlyInStock
                      ? "All pieces in this selection are currently consecrated or reserved"
                      : searchTerm
                      ? `No sacred pieces matching "${searchTerm}"`
                      : "No products currently available"}
                  </h3>
                  <p>
                    {!isFirstPillActive
                      ? `We are handcrafting sacred attire for ${activeCategory}. In the meantime, discover all available creations.`
                      : activeSection !== "all"
                      ? `New designs for this section are being prepared by Vrindavan artisans.`
                      : "Try checking your spelling or clearing active filters to browse all Vrindavan attire."}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="collections-browse-all-btn"
                      onClick={clearAllFilters}
                    >
                      Browse All Sacred Pieces ({products.length})
                    </button>
                  )}
                </div>
              )}

              {/* Products Grid & Load More */}
              {!loading && !error && filteredProducts.length > 0 && (
                <>
                  <div className={`collections-grid-wrapper columns-${gridColumns}`}>
                    <ProductGrid
                      products={paginatedProducts}
                      onProductClick={(product) =>
                        navigate(`/product/${product.id}`)
                      }
                    />
                  </div>

                  {filteredProducts.length > visibleCount && (
                    <div className="collections-load-more-container">
                      <div className="collections-progress-wrap">
                        <div className="collections-progress-bar">
                          <div
                            className="collections-progress-fill"
                            style={{
                              width: `${Math.min(
                                100,
                                (paginatedProducts.length / filteredProducts.length) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <span className="collections-progress-text">
                          Showing {paginatedProducts.length} of{" "}
                          {filteredProducts.length} pieces
                        </span>
                      </div>

                      <button
                        type="button"
                        className="collections-load-more-btn"
                        onClick={() =>
                          setVisibleCount((prev) => prev + PAGE_SIZE)
                        }
                      >
                        Load More Sacred Pieces ↓
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default Collections;