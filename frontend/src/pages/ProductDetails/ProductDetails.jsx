import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import api from "../../api/client";

import Navbar from "../../components/navbar/Navbar";
import Footer from "../../components/footer/Footer";
import { useCart } from "../../context/CartContext";
import { useCurrency } from "../../context/CurrencyContext";
import ProductImageZoom from "../../components/product/ProductImageZoom";
import { calculateIndiaPost, parseWeightInGrams } from "../../utils/shippingCalculator";
import { getCachedProducts, optimizeCloudinaryUrl } from "../../utils/catalogCache";

import "./ProductDetails.css";

const resolveImageColor = (img, imgIndex, productColors = []) => {
  const raw = String(img?.color || "").trim();
  if (raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return String(parsed[imgIndex] ?? parsed[0] ?? "").trim();
      }
    } catch {
      // ignore malformed json
    }
  }
  if (raw) return raw;
  return productColors[imgIndex] ? String(productColors[imgIndex]).trim() : "";
};

const checkColorOutOfStock = (productObj, colorName) => {
  if (!productObj?.color_inventory || !colorName) return false;
  const inv = productObj.color_inventory;
  const key = Object.keys(inv).find(
    (k) => k.trim().toLowerCase() === colorName.trim().toLowerCase()
  );
  if (!key) return false;
  const val = inv[key];
  if (val === undefined || val === null) return false;
  if (typeof val === "boolean") return !val;
  if (typeof val === "number") return val <= 0;
  const s = String(val).trim().toLowerCase();
  return s === "out of stock" || s === "sold out" || s === "0";
};

function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { addToCart, cartItems } = useCart();
  const { formatPrice, selectedCurrency } = useCurrency();

  const findCachedProduct = (targetId) => {
    const cachedAll = getCachedProducts();
    if (cachedAll.length > 0) {
      const hit = cachedAll.find((p) => String(p.id) === String(targetId));
      if (hit) return hit;
    }
    return null;
  };

  const [product, setProduct] = useState(() => findCachedProduct(id));
  const [selectedImage, setSelectedImage] = useState(0);
  const [loading, setLoading] = useState(() => !findCachedProduct(id));
  const [error, setError] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState("description");

  const isColorOutOfStock = (colorName) => checkColorOutOfStock(product, colorName);

  const addedToCart = useMemo(() => {
    if (!product) return false;
    return cartItems.some(
      (item) =>
        item.id === product.id &&
        (item.size || "") === (selectedSize || "") &&
        (item.color || "") === (selectedColor || "")
    );
  }, [product, cartItems, selectedSize, selectedColor]);

  useEffect(() => {
    let isMounted = true;
    const cachedHit = findCachedProduct(id);
    if (cachedHit) {
      setProduct(cachedHit);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const fetchProduct = async () => {
      try {
        setError("");

        const response = await api.get(`/api/products/${id}/`);
        if (isMounted && response.data) {
          setProduct(response.data);
        }
      } catch (err) {
        console.error("Failed to load product details:", err);
        if (isMounted && !cachedHit) {
          setError("We couldn't find this product.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchProduct();

    // Auto-refresh when user switches back to this tab
    const handleFocus = () => {
      api.get(`/api/products/${id}/`).then((res) => {
        if (isMounted && res.data) setProduct(res.data);
      }).catch(() => {});
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, [id]);

  useEffect(() => {
    if (product?.sizes && product.sizes.length > 0) {
      // Pick first size that is in-stock, or fallback to first size
      const availableSize =
        product.sizes.find(
          (s) =>
            !(
              product.size_inventory &&
              product.size_inventory[s] !== undefined &&
              Number(product.size_inventory[s]) <= 0
            )
        ) || product.sizes[0];
      setSelectedSize(availableSize);
    } else {
      setSelectedSize("");
    }

    if (product?.colors && product.colors.length > 0) {
      // Pick first color print that is in-stock, or fallback to first color
      const availableColor =
        product.colors.find((c) => !checkColorOutOfStock(product, c)) ||
        product.colors[0];
      setSelectedColor(availableColor);

      // Auto-focus matching image for available color if present
      const imgs = product.images || [];
      const matchedIdx = imgs.findIndex(
        (img, idx) =>
          resolveImageColor(img, idx, product.colors).toLowerCase() ===
          availableColor.trim().toLowerCase()
      );
      if (matchedIdx >= 0) {
        setSelectedImage(matchedIdx);
      } else {
        setSelectedImage(0);
      }
    } else {
      setSelectedColor("");
    }
  }, [product]);

  // Dynamic SEO metadata & Schema.org Product structured data for Google & search engines
  useEffect(() => {
    if (!product) return;

    const originalTitle = document.title;
    const categoryName = product.category_details?.name || product.category || "Devotional Clothing";
    const formattedPrice = `₹${Number(product.price).toLocaleString("en-IN")}`;

    // 1. Dynamic Search Title
    document.title = `${product.name} (${categoryName}) - ${formattedPrice} | Yamuna Store Vrindavan`;

    // 2. Dynamic Meta Description
    let metaDesc = document.querySelector('meta[name="description"]');
    const originalDesc = metaDesc ? metaDesc.getAttribute("content") : "";
    const cleanDesc = product.description ? product.description.replace(/[\r\n]+/g, " ").slice(0, 150) : "";
    const productDescText = `Buy authentic ${product.name} (${categoryName}) at ${formattedPrice} from Yamuna Store Vrindavan. ${cleanDesc}. Handcrafted devotional attire with worldwide delivery.`;
    if (metaDesc) {
      metaDesc.setAttribute("content", productDescText);
    }

    // 3. Open Graph Tags (WhatsApp, Facebook, Google Rich Snippets)
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const originalOgTitle = ogTitle ? ogTitle.getAttribute("content") : "";
    if (ogTitle) ogTitle.setAttribute("content", `${product.name} | Yamuna Store Vrindavan`);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    const originalOgDesc = ogDesc ? ogDesc.getAttribute("content") : "";
    if (ogDesc) ogDesc.setAttribute("content", productDescText);

    const ogImage = document.querySelector('meta[property="og:image"]');
    const originalOgImage = ogImage ? ogImage.getAttribute("content") : "";
    const primaryImg = product.images?.[0]?.image;
    if (ogImage && primaryImg) ogImage.setAttribute("content", primaryImg);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    const originalOgUrl = ogUrl ? ogUrl.getAttribute("content") : "";
    if (ogUrl) ogUrl.setAttribute("content", `https://yamunastore.com/product/${product.id}`);

    // 4. Schema.org Product Structured Data (JSON-LD)
    let scriptTag = document.getElementById("product-schema-jsonld");
    if (!scriptTag) {
      scriptTag = document.createElement("script");
      scriptTag.id = "product-schema-jsonld";
      scriptTag.type = "application/ld+json";
      document.head.appendChild(scriptTag);
    }

    const indiaShippingEstimate = calculateIndiaPost(
      parseWeightInGrams(product.weight, categoryName)
    ).estimatedFee;

    const schemaData = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": product.name,
      "image": product.images?.map((img) => img.image).filter(Boolean) || [],
      "description": product.description || `Handcrafted ${product.name} from Yamuna Store Vrindavan`,
      "sku": `YS-PRD-${product.id}`,
      "category": categoryName,
      "brand": {
        "@type": "Brand",
        "name": "Yamuna Store Vrindavan"
      },
      ...(product.reviews_count > 0
        ? {
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": product.average_rating || 5.0,
              "reviewCount": product.reviews_count || 1
            }
          }
        : {}),
      "offers": {
        "@type": "Offer",
        "url": `https://yamunastore.com/product/${product.id}`,
        "priceCurrency": "INR",
        "price": Number(product.price),
        "priceValidUntil": "2027-12-31",
        "validFrom": product.created_at
          ? new Date(product.created_at).toISOString().split("T")[0]
          : "2024-01-01",
        "availability":
          product.stock_status === "In Stock"
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        "itemCondition": "https://schema.org/NewCondition",
        "seller": {
          "@type": "Organization",
          "name": "Yamuna Store Vrindavan",
          "url": "https://yamunastore.com"
        },
        "hasMerchantReturnPolicy": {
          "@type": "MerchantReturnPolicy",
          "applicableCountry": "IN",
          "returnPolicyCategory": "https://schema.org/MerchantReturnNotPermitted",
          "merchantReturnLink": "https://yamunastore.com/refund-policy"
        },
        "shippingDetails": {
          "@type": "OfferShippingDetails",
          "shippingRate": {
            "@type": "MonetaryAmount",
            "value": indiaShippingEstimate || 106,
            "currency": "INR"
          },
          "shippingDestination": {
            "@type": "DefinedRegion",
            "addressCountry": "IN"
          },
          "deliveryTime": {
            "@type": "ShippingDeliveryTime",
            "handlingTime": {
              "@type": "QuantitativeValue",
              "minValue": 1,
              "maxValue": 2,
              "unitCode": "d"
            },
            "transitTime": {
              "@type": "QuantitativeValue",
              "minValue": 2,
              "maxValue": 6,
              "unitCode": "d"
            }
          }
        }
      }
    };

    scriptTag.textContent = JSON.stringify(schemaData);

    return () => {
      document.title = originalTitle;
      if (metaDesc && originalDesc) metaDesc.setAttribute("content", originalDesc);
      if (ogTitle && originalOgTitle) ogTitle.setAttribute("content", originalOgTitle);
      if (ogDesc && originalOgDesc) ogDesc.setAttribute("content", originalOgDesc);
      if (ogImage && originalOgImage) ogImage.setAttribute("content", originalOgImage);
      if (ogUrl && originalOgUrl) ogUrl.setAttribute("content", originalOgUrl);
      if (scriptTag) scriptTag.remove();
    };
  }, [product]);

  const currentCartItem = cartItems.find(
    (item) =>
      item.id === product?.id &&
      (item.size || "") === (selectedSize || "") &&
      (item.color || "") === (selectedColor || "")
  );
  const cartQuantity = currentCartItem ? currentCartItem.quantity : 0;

  const selectedSizeStock =
    product?.size_inventory && selectedSize
      ? product.size_inventory[selectedSize]
      : undefined;

  const isSelectedSizeOutOfStock =
    selectedSizeStock !== undefined && Number(selectedSizeStock) <= 0;

  const hasColors = Boolean(product?.colors && product.colors.length > 0);
  const allColorsOutOfStock =
    hasColors && product.colors.every((c) => isColorOutOfStock(c));
  const isSelectedColorOutOfStock =
    Boolean(selectedColor) && isColorOutOfStock(selectedColor);

  const hasSizes = Boolean(product?.sizes && product.sizes.length > 0);
  const allSizesOutOfStock =
    hasSizes &&
    product.sizes.every(
      (sz) =>
        product.size_inventory &&
        product.size_inventory[sz] !== undefined &&
        Number(product.size_inventory[sz]) <= 0
    );

  const isOutOfStock =
    !product ||
    product.stock_status === "Out of Stock" ||
    allColorsOutOfStock ||
    allSizesOutOfStock ||
    isSelectedSizeOutOfStock ||
    isSelectedColorOutOfStock;

  const maxAllowedStock =
    selectedSizeStock !== undefined ? Number(selectedSizeStock) : 99;

  const isMaxStockReached =
    !isOutOfStock &&
    selectedSizeStock !== undefined &&
    cartQuantity >= Number(selectedSizeStock);

  const remainingAvailableStock = Math.max(0, maxAllowedStock - cartQuantity);

  const handleSelectColor = (colorName, colorIndex) => {
    setSelectedColor(colorName);
    const imgs = product?.images || [];
    const target = colorName.trim().toLowerCase();
    // 1) Find image with matching color
    const matchedIdx = imgs.findIndex(
      (img, idx) =>
        resolveImageColor(img, idx, product?.colors || []).toLowerCase() === target
    );
    if (matchedIdx >= 0) {
      setSelectedImage(matchedIdx);
    } else if (imgs[colorIndex]) {
      // 2) Fallback to positional mapping
      setSelectedImage(colorIndex);
    }
  };

  const handleThumbnailClick = (imgIndex) => {
    setSelectedImage(imgIndex);
    const imgs = product?.images || [];
    const clickedImg = imgs[imgIndex];
    const resolved = resolveImageColor(clickedImg, imgIndex, product?.colors || []);
    if (resolved) {
      // Match the exact color label in product.colors if present
      const exactColor = (product?.colors || []).find(
        (c) => c.trim().toLowerCase() === resolved.toLowerCase()
      );
      setSelectedColor(exactColor || resolved);
    }
  };

  const handleAddToCart = () => {
    if (!product || isOutOfStock || isMaxStockReached) {
      return;
    }

    const currentImg = product.images?.[selectedImage]?.image || null;
    addToCart(product, selectedSize, quantity, selectedColor, currentImg);
  };

  const rawBaseSizePrice = useMemo(() => {
    if (!product) return 0;
    if (
      selectedSize &&
      product.size_prices &&
      product.size_prices[selectedSize] !== undefined &&
      product.size_prices[selectedSize] !== "" &&
      !isNaN(Number(product.size_prices[selectedSize]))
    ) {
      return Number(product.size_prices[selectedSize]);
    }
    return Number(product.price || 0);
  }, [product, selectedSize]);

  const currentSizeWeight = useMemo(() => {
    if (!product) return "";
    const custom =
      selectedSize && product.size_weights
        ? product.size_weights[selectedSize]
        : null;
    if (custom && String(custom).trim() !== "") {
      return String(custom).trim();
    }
    return product.weight || "";
  }, [product, selectedSize]);

  const rawOrigNum = product?.original_price ? Number(product.original_price) : null;
  let discountPercent = Number(product?.discount_percent) || 0;
  let activePrice = Number(rawBaseSizePrice);
  let effectiveOriginalPrice = rawOrigNum;

  if (discountPercent > 0) {
    if (effectiveOriginalPrice && activePrice >= effectiveOriginalPrice) {
      activePrice = Math.round(effectiveOriginalPrice * (1 - discountPercent / 100));
    } else if (!effectiveOriginalPrice) {
      effectiveOriginalPrice = Math.round(activePrice / (1 - discountPercent / 100));
    }
  } else if (effectiveOriginalPrice && effectiveOriginalPrice > activePrice) {
    discountPercent = Math.round(((effectiveOriginalPrice - activePrice) / effectiveOriginalPrice) * 100);
  }

  const hasDiscount =
    (effectiveOriginalPrice !== null && effectiveOriginalPrice > activePrice) ||
    discountPercent > 0;

  const priceInfo = formatPrice(activePrice);
  const originalPriceInfo = effectiveOriginalPrice && hasDiscount
    ? formatPrice(effectiveOriginalPrice)
    : null;
  const savingsAmount =
    effectiveOriginalPrice && effectiveOriginalPrice > activePrice
      ? effectiveOriginalPrice - activePrice
      : 0;

  const hasMultipleSizePrices = useMemo(() => {
    if (!product?.sizes || !product?.size_prices) return false;
    const prices = Object.values(product.size_prices)
      .map(Number)
      .filter((p) => !isNaN(p) && p > 0);
    return new Set(prices).size > 1;
  }, [product]);

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="product-details-page">
          <div className="product-details-message">
            <div className="product-details-spinner">🌸</div>
            <p>Loading sacred attire from Vrindavan...</p>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  if (error || !product) {
    return (
      <>
        <Navbar />
        <main className="product-details-page">
          <div className="product-details-message">
            <h2>Product Not Found</h2>
            <p>The sacred garment you're looking for is unavailable.</p>
            <button
              type="button"
              onClick={() => navigate("/collections")}
              className="product-details-back-button"
            >
              Explore Collection
            </button>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const images = product.images || [];
  const rawSelectedImageUrl = images[selectedImage]?.image || null;
  const selectedImageUrl = rawSelectedImageUrl
    ? optimizeCloudinaryUrl(rawSelectedImageUrl, { width: 1100 })
    : null;

  return (
    <>
      <Navbar />

      <main className="product-details-page">
        <section className="product-details-container">
          {/* Breadcrumb Navigation */}
          <nav className="product-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="crumb-sep">›</span>
            <Link to="/collections">Collections</Link>
            {product.category && (
              <>
                <span className="crumb-sep">›</span>
                <Link
                  to={`/collections?category=${encodeURIComponent(
                    product.category
                  )}`}
                >
                  {product.category}
                </Link>
              </>
            )}
            <span className="crumb-sep">›</span>
            <span className="crumb-current">{product.name}</span>
          </nav>

          <div className="product-details-layout">
            {/* LEFT COLUMN: Gallery with Magnifying Glass Zoom */}
            <div className="product-details-gallery">
              <ProductImageZoom
                src={selectedImageUrl}
                alt={product.name}
                zoomScale={2.5}
              />

              {/* Thumbnails Row */}
              {images.length > 1 && (
                <div className="product-details-thumbnails-wrapper">
                  <div className="product-details-thumbnails">
                    {images.map((image, index) => {
                      const imgColorLabel = resolveImageColor(image, index, product.colors || []);
                      return (
                        <button
                          type="button"
                          key={image.id || index}
                          className={
                            selectedImage === index
                              ? "product-thumbnail active"
                              : "product-thumbnail"
                          }
                          onClick={() => handleThumbnailClick(index)}
                          title={imgColorLabel ? `View ${imgColorLabel}` : `View photo ${index + 1}`}
                          aria-label={imgColorLabel ? `View ${imgColorLabel} photo ${index + 1}` : `View photo ${index + 1}`}
                        >
                          <img
                            src={optimizeCloudinaryUrl(image.image, { width: 240 })}
                            alt={`${product.name} view ${index + 1}`}
                            loading="lazy"
                            decoding="async"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="thumbnails-counter">
                    Photo {selectedImage + 1} of {images.length}
                  </span>
                </div>
              )}

              {/* Gallery Trust Highlights */}
              <div className="gallery-trust-strip">
                <div className="gallery-trust-item">
                  <span className="gallery-trust-icon">🌸</span>
                  <span>Handcrafted in Vrindavan Dham</span>
                </div>
                <div className="gallery-trust-item">
                  <span className="gallery-trust-icon">✨</span>
                  <span>100% Temple-Grade Pure Fabrics</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Product Information & Buying Options */}
            <div className="product-details-info">
              {/* Category Eyebrow, Collection Badges & Stock Pill */}
              <div className="product-meta-header">
                <span className="product-category-eyebrow">
                  VRINDAVAN DHAM · {product.category || "DEVOTIONAL WEAR"}
                </span>

                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  {product.is_new_collection && (
                    <span className="product-info-tag">New Collection</span>
                  )}
                  {product.is_best_seller && (
                    <span className="product-info-tag is-bestseller">Best Seller</span>
                  )}
                  <span
                    className={`product-stock-pill ${
                      isOutOfStock ? "out-of-stock" : "in-stock"
                    }`}
                  >
                    <span className="stock-dot" />
                    {isOutOfStock
                      ? "Out of Stock"
                      : selectedSizeStock !== undefined && selectedSizeStock <= 5
                      ? `Only ${selectedSizeStock} Left!`
                      : "In Stock · Ready to Dispatch"}
                  </span>
                </div>
              </div>

              {/* Product Title */}
              <h1 className="product-main-title">{product.name}</h1>

              {/* Price Area */}
              <div className="product-price-container">
                {priceInfo.isConverted ? (
                  <div className="product-converted-price-block">
                    <div className="converted-main-row">
                      <span className="product-price-amount">
                        {priceInfo.formatted}
                      </span>
                      {hasDiscount && (
                        <span className="product-detail-mrp-container" style={{ display: "inline-flex", alignItems: "baseline", gap: "5px" }}>
                          <span style={{ fontSize: "14px", color: "#6b7280", fontWeight: 600 }}>MRP:</span>
                          <span className="product-detail-original-mrp">
                            {originalPriceInfo.formatted}
                          </span>
                        </span>
                      )}
                      {hasDiscount && (
                        <span className="product-detail-discount-badge">
                          {discountPercent}% OFF
                        </span>
                      )}
                      <span className="product-currency-badge">
                        {selectedCurrency.flag} {selectedCurrency.code}
                      </span>
                      {hasMultipleSizePrices && selectedSize && (
                        <span className="product-size-price-tag">
                          Size: {selectedSize}
                        </span>
                      )}
                    </div>
                    <div className="product-inr-reference-row">
                      <span>Approx. conversion · Charged in INR:</span>
                      <strong>{priceInfo.originalInr}</strong>
                      {hasDiscount && (
                        <span className="detail-inr-mrp"> (MRP: ₹{Number(effectiveOriginalPrice).toLocaleString("en-IN")})</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="product-standard-price-row">
                    <span className="product-currency-symbol">₹</span>
                    <span className="product-price-amount">
                      {Number(activePrice).toLocaleString("en-IN")}
                    </span>
                    {hasDiscount && (
                      <span className="product-detail-mrp-container" style={{ display: "inline-flex", alignItems: "baseline", gap: "5px" }}>
                        <span style={{ fontSize: "14px", color: "#6b7280", fontWeight: 600 }}>MRP:</span>
                        <span className="product-detail-original-mrp">
                          ₹{Number(effectiveOriginalPrice).toLocaleString("en-IN")}
                        </span>
                      </span>
                    )}
                    {hasDiscount && (
                      <span className="product-detail-discount-badge">
                        {discountPercent}% OFF
                      </span>
                    )}
                    {hasMultipleSizePrices && selectedSize && (
                      <span className="product-size-price-tag">
                        Size: {selectedSize}
                      </span>
                    )}
                  </div>
                )}
                <div className="product-tax-and-savings-row">
                  <span className="product-tax-text">
                    Inclusive of all taxes
                  </span>
                  {hasDiscount && (
                    <span className="product-detail-savings-text">
                      ✨ You save ₹{savingsAmount.toLocaleString("en-IN")} ({discountPercent}% OFF)
                    </span>
                  )}
                </div>
                {product.discount_label && (
                  <div className="product-detail-offer-banner">
                    <span className="offer-banner-icon">🏷️</span>
                    <span className="offer-banner-text">{product.discount_label}</span>
                  </div>
                )}
              </div>


              {/* Quick Specs Highlight Bar (Only for real attributes entered by admin) */}
              {(product.fabric || currentSizeWeight || product.origin || product.occasion) && (
                <div className="product-quick-specs-grid">
                  {product.fabric && (
                    <div className="spec-card">
                      <span className="spec-label">Fabric</span>
                      <strong className="spec-value">🪡 {product.fabric}</strong>
                    </div>
                  )}

                  {currentSizeWeight && (
                    <div className="spec-card spec-card-weight">
                      <span className="spec-label">
                        Weight {selectedSize ? `(${selectedSize})` : ""}
                      </span>
                      <strong className="spec-value">⚖️ {currentSizeWeight}</strong>
                    </div>
                  )}

                  <div className="spec-card">
                    <span className="spec-label">Country of Origin</span>
                    <strong className="spec-value">📍 {product.origin || "India (Vrindavan)"}</strong>
                  </div>

                  {product.occasion && (
                    <div className="spec-card">
                      <span className="spec-label">Occasion</span>
                      <strong className="spec-value">🌸 {product.occasion}</strong>
                    </div>
                  )}
                </div>
              )}

              <div className="product-details-divider" />

              {/* Color Selection (Interactive Variant Swatches) */}
              {product.colors?.length > 0 && (
                <div className="product-option-block">
                  <div className="option-label-row">
                    <span className="option-title">Select Color / Print</span>
                    {selectedColor && (
                      <span className="selected-color-pill">
                        Chosen: <strong>{selectedColor}</strong>
                        {isSelectedColorOutOfStock && (
                          <span className="selected-color-status-soldout"> · Out of Stock</span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="product-color-options">
                    {product.colors.map((color, index) => {
                      const isSelected =
                        (selectedColor || "").trim().toLowerCase() ===
                        color.trim().toLowerCase();
                      const isSoldOut = isColorOutOfStock(color);

                      // Optional thumbnail preview of the dress for this color
                      const colorImg =
                        images.find(
                          (img, imgIdx) =>
                            resolveImageColor(img, imgIdx, product.colors || []).toLowerCase() ===
                            color.trim().toLowerCase()
                        )?.image ||
                        (images[index]?.image ? images[index].image : null);

                      return (
                        <button
                          key={`${color}-${index}`}
                          type="button"
                          className={`product-color-btn ${
                            isSelected ? "active" : ""
                          } ${isSoldOut ? "sold-out" : ""}`}
                          onClick={() => handleSelectColor(color, index)}
                          title={
                            isSoldOut
                              ? `${color} (Out of Stock)`
                              : `Select ${color}`
                          }
                          aria-label={`Select color ${color}`}
                        >
                          {colorImg && (
                            <span className="color-btn-thumb-wrap">
                              <img
                                src={colorImg}
                                alt={color}
                                className="color-btn-thumb"
                              />
                            </span>
                          )}
                          <span className="color-btn-text">{color}</span>
                          {isSoldOut && (
                            <span className="color-btn-soldout-chip">Sold Out</span>
                          )}
                          {isSelected && !isSoldOut && (
                            <span className="color-btn-check">✓</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isSelectedColorOutOfStock && (
                    <div className="variant-out-of-stock-alert">
                      <span className="alert-icon">⚠️</span>
                      <div className="alert-content">
                        <strong>This print ({selectedColor}) is currently out of stock.</strong>
                        <p>Please select another available print above to place your order.</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Size Selection */}
              {product.sizes?.length > 0 && (
                <div className="product-option-block">
                  <div className="option-label-row">
                    <span className="option-title">Select Size</span>
                    {selectedSizeStock !== undefined && (
                      <span
                        className={`size-stock-hint ${
                          selectedSizeStock <= 5 ? "urgent" : ""
                        }`}
                      >
                        {Number(selectedSizeStock) <= 0
                          ? "Size Sold Out"
                          : Number(selectedSizeStock) <= 5
                          ? `⚡ Only ${selectedSizeStock} ${Number(selectedSizeStock) === 1 ? "piece" : "pieces"} left in ${selectedSize}`
                          : `${selectedSizeStock} available in size ${selectedSize}`}
                      </span>
                    )}
                  </div>

                  <div className="product-size-buttons">
                    {product.sizes.map((size) => {
                      const isSoldOut =
                        product.size_inventory &&
                        product.size_inventory[size] !== undefined &&
                        Number(product.size_inventory[size]) <= 0;

                      const customSizePrice =
                        product.size_prices &&
                        product.size_prices[size] !== undefined &&
                        product.size_prices[size] !== ""
                          ? Number(product.size_prices[size])
                          : null;

                      const showCustomPrice =
                        hasMultipleSizePrices &&
                        customSizePrice !== null &&
                        customSizePrice > 0;

                      return (
                        <button
                          key={size}
                          type="button"
                          className={`product-size-btn ${
                            selectedSize === size ? "active" : ""
                          } ${isSoldOut ? "sold-out" : ""} ${
                            showCustomPrice ? "has-custom-price" : ""
                          }`}
                          onClick={() => {
                            setSelectedSize(size);
                            setQuantity(1);
                          }}
                          disabled={isSoldOut}
                          title={
                            isSoldOut
                              ? `${size} (Sold Out)`
                              : showCustomPrice
                              ? `Select size ${size} - ${formatPrice(customSizePrice).formatted}`
                              : `Select size ${size}`
                          }
                        >
                          <span className="size-btn-label">{size}</span>
                          {showCustomPrice && (
                            <span className="size-btn-price-chip">
                              {formatPrice(customSizePrice).formatted}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Stepper & Add to Cart Action */}
              <div className="product-actions-block">
                <div className="product-quantity-stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1 || isOutOfStock}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className="stepper-value">{quantity}</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() =>
                      setQuantity((q) =>
                        Math.min(remainingAvailableStock || 10, q + 1)
                      )
                    }
                    disabled={
                      quantity >= (remainingAvailableStock || 10) ||
                      isOutOfStock ||
                      isMaxStockReached
                    }
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  className="product-add-cart-button"
                  disabled={isOutOfStock || isMaxStockReached}
                  onClick={handleAddToCart}
                >
                  {allColorsOutOfStock
                    ? "All Prints Sold Out"
                    : allSizesOutOfStock
                    ? "All Sizes Sold Out"
                    : isSelectedColorOutOfStock
                    ? "Selected Print Sold Out"
                    : isSelectedSizeOutOfStock
                    ? "Selected Size Sold Out"
                    : isOutOfStock
                    ? "Out of Stock"
                    : isMaxStockReached
                    ? `All in Cart (${cartQuantity}) ✓`
                    : addedToCart
                    ? "Added to Cart ✓"
                    : "Add to Cart"}
                </button>
              </div>

              {/* Added to Cart Feedback Banner */}
              {addedToCart && (
                <div className="product-added-banner">
                  <div className="added-banner-text">
                    <span>✓</span>
                    <span>Item added to your devotional cart</span>
                  </div>
                  <button
                    type="button"
                    className="added-banner-cart-btn"
                    onClick={() => navigate("/cart")}
                  >
                    View Cart ({cartQuantity}) →
                  </button>
                </div>
              )}

              {/* Sacred Vrindavan Trust Guarantees */}
              <div className="product-trust-grid">
                <div className="trust-card">
                  <span className="trust-icon">🌸</span>
                  <div className="trust-info">
                    <strong>Sacred Crafting</strong>
                    <p>Woven with purity and devotion in Sri Vrindavan Dham.</p>
                  </div>
                </div>

                <div className="trust-card">
                  <span className="trust-icon">📦</span>
                  <div className="trust-info">
                    <strong>Worldwide Shipping</strong>
                    <p>Carefully dispatched across India & all international destinations.</p>
                  </div>
                </div>

                <div className="trust-card">
                  <span className="trust-icon">⚖️</span>
                  <div className="trust-info">
                    <strong>Weight-Based Shipping</strong>
                    <p>Transparent rates accurately calculated by parcel weight at checkout.</p>
                  </div>
                </div>

                <div className="trust-card">
                  <span className="trust-icon">✨</span>
                  <div className="trust-info">
                    <strong>Devotee Care</strong>
                    <p>Dedicated size support and WhatsApp assistance for your order.</p>
                  </div>
                </div>
              </div>

              {/* Information Tabs (Description / Fabric & Care / Shipping) */}
              <div className="product-tabs-wrapper">
                <div className="product-tabs-header">
                  <button
                    type="button"
                    className={`tab-header-btn ${
                      activeTab === "description" ? "active" : ""
                    }`}
                    onClick={() => setActiveTab("description")}
                  >
                    Description
                  </button>
                  <button
                    type="button"
                    className={`tab-header-btn ${
                      activeTab === "details" ? "active" : ""
                    }`}
                    onClick={() => setActiveTab("details")}
                  >
                    Fabric & Care
                  </button>
                  <button
                    type="button"
                    className={`tab-header-btn ${
                      activeTab === "shipping" ? "active" : ""
                    }`}
                    onClick={() => setActiveTab("shipping")}
                  >
                    Shipping & Delivery
                  </button>
                </div>

                <div className="product-tabs-body">
                  {activeTab === "description" && (
                    <div className="tab-pane-content">
                      {(() => {
                        const rawDesc =
                          product.description ||
                          "Thoughtfully created for darshan, temple visits, festive celebrations, and devotional contemplation.";
                        const hasDashBullets =
                          /(?:^|\n)\s*[-•]\s*/.test(rawDesc) ||
                          (rawDesc.match(/(?:^|\s)-[A-Za-z0-9₹%]/g) || []).length >= 2;

                        if (!hasDashBullets) {
                          return <p style={{ whiteSpace: "pre-line" }}>{rawDesc}</p>;
                        }

                        const normalized = rawDesc
                          .replace(/\r\n/g, "\n")
                          .replace(/\s+(?=-[A-Za-z0-9₹%])/g, "\n");
                        const lines = normalized
                          .split("\n")
                          .map((l) => l.trim())
                          .filter(Boolean);

                        const introLines = [];
                        const bullets = [];
                        for (const line of lines) {
                          if (/^[-•]/.test(line)) {
                            const cleaned = line.replace(/^[-•]\s*/, "").trim();
                            if (cleaned) bullets.push(cleaned);
                          } else if (bullets.length === 0) {
                            introLines.push(line);
                          } else {
                            bullets.push(line);
                          }
                        }

                        return (
                          <>
                            {introLines.length > 0 && (
                              <p className="product-desc-intro">{introLines.join(" ")}</p>
                            )}
                            {bullets.length > 0 && (
                              <ul className="product-desc-bullets">
                                {bullets.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}

                  {activeTab === "details" && (
                    <div className="tab-pane-content">
                      <div className="tab-specs-list">
                        {product.fabric && (
                          <div className="tab-spec-row">
                            <span>Material Fabric</span>
                            <strong>{product.fabric}</strong>
                          </div>
                        )}
                        {currentSizeWeight && (
                          <div className="tab-spec-row">
                            <span>Approx. Weight {selectedSize && product.size_weights?.[selectedSize] ? `(${selectedSize})` : ""}</span>
                            <strong>{currentSizeWeight}</strong>
                          </div>
                        )}
                        <div className="tab-spec-row">
                          <span>Wash & Care</span>
                          <strong>Gentle hand wash or gentle dry clean. Shade dry to protect colors.</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "shipping" && (
                    <div className="tab-pane-content">
                      <div className="tab-specs-list">
                        <div className="tab-spec-row">
                          <span>Pan-India Dispatch</span>
                          <strong>Delivered in 3–5 business days via reliable express couriers.</strong>
                        </div>
                        <div className="tab-spec-row">
                          <span>International Delivery</span>
                          <strong>Worldwide delivery in 7–12 business days with end-to-end tracking.</strong>
                        </div>
                        <div className="tab-spec-row">
                          <span>Shipping Calculation</span>
                          <strong>Shipping costs are transparently calculated at checkout based on total weight.</strong>
                        </div>
                        <div className="tab-spec-row">
                          <span>Returns & Exchanges</span>
                          <strong>No returns via mail. Refunds & exchanges are applicable only after direct conversation with owner (+91 6397972342).</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default ProductDetails;
