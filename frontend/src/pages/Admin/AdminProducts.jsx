import { useEffect, useRef, useState } from "react";
import api from "../../api/client";
import { optimizeCloudinaryUrl } from "../../utils/catalogCache";

import "./AdminProducts.css";

function ProductImageCarousel({ product }) {
  const images = product.images || [];

  const [currentIndex, setCurrentIndex] = useState(0);

  const carouselRef = useRef(null);

  useEffect(() => {
    setCurrentIndex(0);

    if (carouselRef.current) {
      carouselRef.current.scrollLeft = 0;
    }
  }, [images.length]);

  const scrollToImage = (index) => {
    if (!carouselRef.current || images.length === 0) {
      return;
    }

    const nextIndex = Math.max(
      0,
      Math.min(index, images.length - 1)
    );

    const width = carouselRef.current.clientWidth;

    carouselRef.current.scrollTo({
      left: width * nextIndex,
      behavior: "smooth",
    });

    setCurrentIndex(nextIndex);
  };

  const handleScroll = () => {
    if (
      !carouselRef.current ||
      images.length <= 1
    ) {
      return;
    }

    const width = carouselRef.current.clientWidth;

    if (width === 0) {
      return;
    }

    const index = Math.round(
      carouselRef.current.scrollLeft / width
    );

    setCurrentIndex(
      Math.max(
        0,
        Math.min(index, images.length - 1)
      )
    );
  };

  if (images.length === 0) {
    return (
      <div className="admin-product-image">
        <div className="admin-product-no-image">
          No Image
        </div>
      </div>
    );
  }

  return (
    <div className="admin-product-image-carousel">
      <div
        className="admin-product-image-track"
        ref={carouselRef}
        onScroll={handleScroll}
      >
        {images.map((image, index) => (
          <div
            className="admin-product-image-slide"
            key={image.id || index}
          >
            <img
              src={optimizeCloudinaryUrl(image.image, { width: 480 })}
              alt={`${product.name} ${index + 1}`}
              loading="lazy"
              decoding="async"
              draggable="false"
            />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            className="admin-image-arrow admin-image-arrow-left"
            onClick={() =>
              scrollToImage(currentIndex - 1)
            }
            disabled={currentIndex === 0}
            aria-label="Previous image"
          >
            ‹
          </button>

          <button
            type="button"
            className="admin-image-arrow admin-image-arrow-right"
            onClick={() =>
              scrollToImage(currentIndex + 1)
            }
            disabled={
              currentIndex === images.length - 1
            }
            aria-label="Next image"
          >
            ›
          </button>

          <div className="admin-image-dots">
            {images.map((image, index) => (
              <button
                type="button"
                key={image.id || index}
                className={
                  index === currentIndex
                    ? "admin-image-dot active"
                    : "admin-image-dot"
                }
                onClick={() =>
                  scrollToImage(index)
                }
                aria-label={`Show image ${
                  index + 1
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AdminProducts({
  onAddProduct,
  onEditProduct,
}) {
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [deletingProductId, setDeletingProductId] =
    useState(null);
  const [updatingStockId, setUpdatingStockId] =
    useState(null);
  const [editingWeightId, setEditingWeightId] =
    useState(null);
  const [inlineWeightValue, setInlineWeightValue] =
    useState("");
  const [updatingWeightId, setUpdatingWeightId] =
    useState(null);
  const [activeSectionFilter, setActiveSectionFilter] =
    useState("all");
  const prevSizeStockRef = useRef({});

  const handleSaveInlineWeight = async (product) => {
    const newWeight = (inlineWeightValue || "").trim();
    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      alert("Your admin session has expired. Please log in again.");
      return;
    }

    setUpdatingWeightId(product.id);

    // Instant optimistic update in real time
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, weight: newWeight } : p
      )
    );
    setEditingWeightId(null);

    try {
      await api.patch(
        `/api/products/${product.id}/`,
        { weight: newWeight },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error("Failed to update weight:", err);
      // Revert on error
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, weight: product.weight } : p
        )
      );
      alert("Failed to update weight on server. Please try again.");
    } finally {
      setUpdatingWeightId(null);
    }
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/api/products/"
      );

      setProducts(response.data);
    } catch (err) {
      console.error(err);

      setError(
        err?.code === "ECONNABORTED" || !err?.response
          ? "The server is taking a moment to wake up. Please tap Retry."
          : "Unable to load products right now. Please tap Retry."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStockStatus = async (product) => {
    const newStatus =
      product.stock_status === "In Stock" ? "Out of Stock" : "In Stock";
    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      alert("Your admin session has expired. Please log in again.");
      return;
    }

    setUpdatingStockId(product.id);

    // Optimistic UI update in real time
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, stock_status: newStatus } : p
      )
    );

    try {
      await api.patch(
        `/api/products/${product.id}/`,
        { stock_status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error("Failed to update stock status:", err);
      // Revert on error
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, stock_status: product.stock_status } : p
        )
      );
      alert("Failed to update stock status on server. Please try again.");
    } finally {
      setUpdatingStockId(null);
    }
  };

  const handleToggleColorStock = async (product, colorName) => {
    const inv = { ...(product.color_inventory || {}) };
    const colorKey =
      Object.keys(inv).find(
        (k) => k.trim().toLowerCase() === colorName.trim().toLowerCase()
      ) || colorName;

    const currentVal = inv[colorKey] || "In Stock";
    const isCurrentlyOut =
      currentVal === "Out of Stock" ||
      currentVal === "sold out" ||
      currentVal === "0" ||
      currentVal === 0 ||
      currentVal === false;

    const newColorStatus = isCurrentlyOut ? "In Stock" : "Out of Stock";
    inv[colorKey] = newColorStatus;

    // Check if all colors are now out of stock
    const colorsList = product.colors || [];
    const allColorsOut =
      colorsList.length > 0 &&
      colorsList.every((c) => {
        const k =
          Object.keys(inv).find(
            (x) => x.trim().toLowerCase() === c.trim().toLowerCase()
          ) || c;
        const v = inv[k];
        return (
          v === "Out of Stock" ||
          v === "sold out" ||
          v === "0" ||
          v === 0 ||
          v === false
        );
      });

    let newStockStatus = product.stock_status;
    if (allColorsOut) {
      newStockStatus = "Out of Stock";
    } else if (newColorStatus === "In Stock" && product.stock_status === "Out of Stock") {
      newStockStatus = "In Stock";
    }

    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      alert("Your admin session has expired. Please log in again.");
      return;
    }

    setUpdatingStockId(`${product.id}-${colorName}`);

    // Instant optimistic UI update
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? { ...p, color_inventory: inv, stock_status: newStockStatus }
          : p
      )
    );

    try {
      await api.patch(
        `/api/products/${product.id}/`,
        { color_inventory: inv, stock_status: newStockStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error("Failed to update print stock status:", err);
      // Revert
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? {
                ...p,
                color_inventory: product.color_inventory,
                stock_status: product.stock_status,
              }
            : p
        )
      );
      alert("Failed to update print stock status on server. Please try again.");
    } finally {
      setUpdatingStockId(null);
    }
  };

  const handleToggleSizeStock = async (product, sizeName) => {
    const inv = { ...(product.size_inventory || {}) };
    const sizeKey =
      Object.keys(inv).find(
        (k) => k.trim().toLowerCase() === sizeName.trim().toLowerCase()
      ) || sizeName;

    const currentRaw = inv[sizeKey];
    const isCurrentlyOut = currentRaw !== undefined && Number(currentRaw) <= 0;

    const memKey = `${product.id}-${sizeName}`;
    if (!isCurrentlyOut) {
      const prevNum = currentRaw !== undefined && Number(currentRaw) > 0 ? Number(currentRaw) : 10;
      prevSizeStockRef.current[memKey] = prevNum;
      inv[sizeKey] = 0;
    } else {
      inv[sizeKey] = prevSizeStockRef.current[memKey] || 10;
    }

    const sizesList = product.sizes || [];
    const allSizesOut =
      sizesList.length > 0 &&
      sizesList.every((sz) => {
        const k =
          Object.keys(inv).find(
            (x) => x.trim().toLowerCase() === sz.trim().toLowerCase()
          ) || sz;
        return inv[k] !== undefined && Number(inv[k]) <= 0;
      });

    let newStockStatus = product.stock_status;
    if (allSizesOut) {
      newStockStatus = "Out of Stock";
    } else if (isCurrentlyOut && product.stock_status === "Out of Stock") {
      newStockStatus = "In Stock";
    }

    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      alert("Your admin session has expired. Please log in again.");
      return;
    }

    setUpdatingStockId(`${product.id}-size-${sizeName}`);

    // Instant optimistic UI update
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? { ...p, size_inventory: inv, stock_status: newStockStatus }
          : p
      )
    );

    try {
      await api.patch(
        `/api/products/${product.id}/`,
        { size_inventory: inv, stock_status: newStockStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error("Failed to update size stock status:", err);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? {
                ...p,
                size_inventory: product.size_inventory,
                stock_status: product.stock_status,
              }
            : p
        )
      );
      alert("Failed to update size stock status on server. Please try again.");
    } finally {
      setUpdatingStockId(null);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleDeleteProduct = async (product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) {
      return;
    }

    const token = localStorage.getItem(
      "admin_access_token"
    );

    if (!token) {
      setError(
        "Your admin session has expired. Please log in again."
      );
      return;
    }

    try {
      setDeletingProductId(product.id);
      setError("");

      await api.delete(
        `/api/products/${product.id}/`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setProducts((previousProducts) =>
        previousProducts.filter(
          (item) => item.id !== product.id
        )
      );
    } catch (err) {
      console.error(err);

      if (err.response?.status === 401) {
        setError(
          "Your admin session has expired. Please log in again."
        );
      } else if (err.response?.data) {
        console.error(
          "Product deletion error:",
          err.response.data
        );

        setError(
          "Unable to delete the product. Please try again."
        );
      } else {
        setError(
          "Unable to connect to the server. Please try again."
        );
      }
    } finally {
      setDeletingProductId(null);
    }
  };

  return (
    <section className="admin-products-section">
      <div className="admin-products-top">
        <div className="admin-products-heading">
          <span>STORE MANAGEMENT</span>

          <h2>Products</h2>

          <p>
            Add, edit and manage your Yamuna Store
            products.
          </p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={onAddProduct}
        >
          + Add Product
        </button>
      </div>

      {!loading && !error && products.length > 0 && (
        <div className="admin-cat-section-tabs">
          <button
            type="button"
            className={`admin-cat-section-tab ${activeSectionFilter === "all" ? "active" : ""}`}
            onClick={() => setActiveSectionFilter("all")}
          >
            All Products ({products.length})
          </button>
          <button
            type="button"
            className={`admin-cat-section-tab ${activeSectionFilter === "women" ? "active" : ""}`}
            onClick={() => setActiveSectionFilter("women")}
          >
            Women's ({products.filter((p) => (p.section || "women") === "women").length})
          </button>
          <button
            type="button"
            className={`admin-cat-section-tab ${activeSectionFilter === "men" ? "active" : ""}`}
            onClick={() => setActiveSectionFilter("men")}
          >
            Men's ({products.filter((p) => p.section === "men").length})
          </button>
          <button
            type="button"
            className={`admin-cat-section-tab ${activeSectionFilter === "kids" ? "active" : ""}`}
            onClick={() => setActiveSectionFilter("kids")}
          >
            Kids' ({products.filter((p) => p.section === "kids").length})
          </button>
          <button
            type="button"
            className={`admin-cat-section-tab ${activeSectionFilter === "accessories" ? "active" : ""}`}
            onClick={() => setActiveSectionFilter("accessories")}
          >
            Accessories ({products.filter((p) => p.section === "accessories").length})
          </button>
        </div>
      )}

      {loading && (
        <div className="admin-products-message">
          <p>Loading products...</p>
        </div>
      )}

      {error && (
        <div
          className="admin-products-error"
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <p style={{ margin: 0 }}>{error}</p>
          <button
            type="button"
            className="admin-primary-button"
            onClick={fetchProducts}
          >
            Retry
          </button>
        </div>
      )}

      {!loading &&
        !error &&
        products.length === 0 && (
          <div className="admin-products-empty">
            <h3>No products yet</h3>

            <p>
              Add your first Yamuna Store product
              to get started.
            </p>

            <button
              type="button"
              className="admin-primary-button"
              onClick={onAddProduct}
            >
              + Add Product
            </button>
          </div>
        )}

      {!loading &&
        !error &&
        products.length > 0 && (
          <div className="admin-products-grid">
            {products
              .filter((p) => {
                if (activeSectionFilter === "all") return true;
                return (p.section || "women") === activeSectionFilter;
              })
              .map((product) => {
                const sec = product.section || "women";
                return (
                  <article
                    className="admin-product-card"
                    key={product.id}
                  >
                    <ProductImageCarousel
                      product={product}
                    />

                    <div className="admin-product-info">
                      <div className="admin-product-category">
                        <span
                          className={`cat-section-pill section-${sec}`}
                          style={{
                            marginRight: "6px",
                            fontSize: "10px",
                            padding: "2px 8px",
                          }}
                        >
                          {sec === "men"
                            ? "Men"
                            : sec === "kids"
                            ? "Kids"
                            : sec === "accessories"
                            ? "Accessories"
                            : "Women"}
                        </span>
                        {product.category}
                      </div>

                  <h3>{product.name}</h3>

                  {(() => {
                    const priceNum = Number(product.price);
                    const origNum = product.original_price ? Number(product.original_price) : null;
                    const disc = Number(product.discount_percent) || 0;
                    const hasDiscount = (origNum !== null && origNum > priceNum) || disc > 0;
                    const effectiveOrig = origNum && origNum > priceNum
                      ? origNum
                      : disc > 0
                      ? Math.round(priceNum / (1 - disc / 100))
                      : priceNum;
                    const effectiveDisc = disc > 0
                      ? disc
                      : effectiveOrig > priceNum
                      ? Math.round(((effectiveOrig - priceNum) / effectiveOrig) * 100)
                      : 0;

                    return (
                      <div className="admin-product-price-row">
                        <span className="admin-product-price">
                          ₹{priceNum.toLocaleString("en-IN")}
                        </span>
                        {hasDiscount && effectiveOrig > priceNum && (
                          <>
                            <span className="admin-product-original-mrp" title="Actual MRP">
                              MRP ₹{effectiveOrig.toLocaleString("en-IN")}
                            </span>
                            <span className="admin-product-discount-pill">
                              {effectiveDisc}% OFF
                            </span>
                          </>
                        )}
                        {product.discount_label && (
                          <span className="admin-product-offer-tag" title="Special Seasonal Offer">
                            🏷️ {product.discount_label}
                          </span>
                        )}
                      </div>
                    );
                  })()}


                  {product.description && (
                    <p className="admin-product-description">
                      {product.description}
                    </p>
                  )}

                  {product.fabric && (
                    <p className="admin-product-fabric">
                      <strong>Fabric:</strong>{" "}
                      {product.fabric}
                    </p>
                  )}

                  <div className="admin-product-weight-row">
                    <strong>Weight:</strong>{" "}
                    {editingWeightId === product.id ? (
                      <form
                        className="admin-weight-inline-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveInlineWeight(product);
                        }}
                      >
                        <input
                          type="text"
                          className="admin-weight-inline-input"
                          value={inlineWeightValue}
                          onChange={(e) => setInlineWeightValue(e.target.value)}
                          placeholder="e.g. 450g"
                          autoFocus
                          disabled={updatingWeightId === product.id}
                        />
                        <button
                          type="submit"
                          className="admin-weight-inline-btn save"
                          disabled={updatingWeightId === product.id}
                          title="Save weight"
                        >
                          ✓
                        </button>
                        <button
                          type="button"
                          className="admin-weight-inline-btn cancel"
                          onClick={() => setEditingWeightId(null)}
                          disabled={updatingWeightId === product.id}
                          title="Cancel"
                        >
                          ✕
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="admin-weight-badge-btn"
                        onClick={() => {
                          setEditingWeightId(product.id);
                          setInlineWeightValue(product.weight || "");
                        }}
                        title="Click to instantly edit weight"
                      >
                        <span>{product.weight ? `⚖️ ${product.weight}` : "⚖️ Not set"}</span>
                        <span className="admin-weight-edit-pencil"> ✏️</span>
                      </button>
                    )}
                  </div>

                  {product.colors &&
                    product.colors.length > 0 && (
                      <div className="admin-product-colors">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                          <strong>Prints & Stock:</strong>
                          <span style={{ fontSize: "10.5px", color: "var(--maroon)", opacity: 0.8 }}>⚡ Click to toggle stock</span>
                        </div>

                        <div className="admin-product-color-list">
                          {product.colors.map((color, index) => {
                            const inv = product.color_inventory || {};
                            const colorKey = Object.keys(inv).find(
                              (k) => k.trim().toLowerCase() === color.trim().toLowerCase()
                            );
                            const val = colorKey !== undefined ? inv[colorKey] : "In Stock";
                            const isOut =
                              val === "Out of Stock" ||
                              val === "sold out" ||
                              val === "0" ||
                              val === 0 ||
                              val === false;

                            const isUpdating = updatingStockId === `${product.id}-${color}`;

                            return (
                              <button
                                key={`${color}-${index}`}
                                type="button"
                                className={`admin-color-tag admin-color-toggle-btn ${isOut ? "out-of-stock" : "in-stock"}`}
                                onClick={() => handleToggleColorStock(product, color)}
                                title={`Click to instantly mark ${color} as ${isOut ? "In Stock" : "Out of Stock"}`}
                                disabled={isUpdating}
                              >
                                <span className={`status-dot ${isOut ? "red" : "green"}`} />
                                <span>{color}</span>
                                {isOut ? (
                                  <small className="tag-out-lbl"> (Sold Out)</small>
                                ) : (
                                  <small className="tag-in-lbl"> (In Stock)</small>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {product.sizes &&
                    product.sizes.length > 0 && (
                      <div className="admin-product-sizes">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                          <strong>Sizes & Stock:</strong>
                          <span style={{ fontSize: "10.5px", color: "var(--maroon)", opacity: 0.8 }}>⚡ Click to toggle stock</span>
                        </div>

                        <div className="admin-product-size-list">
                          {product.sizes.map((size, index) => {
                            const inv = product.size_inventory || {};
                            const sizeKey = Object.keys(inv).find(
                              (k) => k.trim().toLowerCase() === size.trim().toLowerCase()
                            );
                            const stock =
                              sizeKey !== undefined
                                ? Number(inv[sizeKey])
                                : null;
                            const customPrice =
                              product.size_prices &&
                              product.size_prices[size] !== undefined &&
                              product.size_prices[size] !== ""
                                ? Number(product.size_prices[size])
                                : null;
                            const customWeight =
                              product.size_weights &&
                              product.size_weights[size] !== undefined &&
                              product.size_weights[size] !== "" &&
                              product.size_weights[size].trim().toLowerCase() !== (product.weight || "").trim().toLowerCase()
                                ? product.size_weights[size].trim()
                                : null;
                            const isSoldOut = stock !== null && stock <= 0;
                            const isUpdating = updatingStockId === `${product.id}-size-${size}`;

                            return (
                              <button
                                key={`${size}-${index}`}
                                type="button"
                                className={`admin-product-size-tag admin-size-toggle-btn ${
                                  isSoldOut ? "sold-out" : "in-stock"
                                }`}
                                onClick={() => handleToggleSizeStock(product, size)}
                                disabled={isUpdating}
                                title={`Click to instantly mark size ${size} as ${
                                  isSoldOut ? "In Stock" : "Out of Stock (0 pcs)"
                                }`}
                              >
                                <span className={`status-dot ${isSoldOut ? "red" : "green"}`} />
                                <span>{size}</span>
                                {customPrice !== null && <span>· ₹{customPrice}</span>}
                                {isSoldOut ? (
                                  <small style={{ color: "#dc2626", fontWeight: 700 }}>(Sold Out)</small>
                                ) : (
                                  <small style={{ color: "#166534", opacity: 0.8 }}>
                                    ({stock !== null ? `${stock} pcs` : "In Stock"})
                                  </small>
                                )}
                                {customWeight && <span>· ⚖️ {customWeight}</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  <div className="admin-product-status">
                    <button
                      type="button"
                      className={`admin-stock-toggle-btn ${
                        product.stock_status === "In Stock"
                          ? "status-in-stock"
                          : "status-out-stock"
                      }`}
                      onClick={() => handleToggleStockStatus(product)}
                      title={`Click to instantly toggle product stock status (Currently: ${product.stock_status})`}
                      disabled={updatingStockId === product.id}
                    >
                      <span className={`status-dot ${product.stock_status === "In Stock" ? "green" : "red"}`} />
                      <span>{product.stock_status}</span>
                      <small className="toggle-hint-chip">Click to toggle</small>
                    </button>

                    {product.is_best_seller && (
                      <span className="product-tag">
                        Best Seller
                      </span>
                    )}

                    {product.is_new_collection && (
                      <span className="product-tag">
                        New
                      </span>
                    )}

                    {product.discount_label && (
                      <span className="product-tag product-tag-offer">
                        🏷️ {product.discount_label}
                      </span>
                    )}
                  </div>


                  <div className="admin-product-actions">
                    <button
                      type="button"
                      className="admin-edit-button"
                      onClick={() =>
                        onEditProduct(product)
                      }
                      disabled={
                        deletingProductId !== null
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="admin-delete-button"
                      onClick={() =>
                        handleDeleteProduct(product)
                      }
                      disabled={
                        deletingProductId ===
                        product.id
                      }
                    >
                      {deletingProductId ===
                      product.id
                        ? "Deleting..."
                        : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          </div>
        )}
    </section>
  );
}

export default AdminProducts;