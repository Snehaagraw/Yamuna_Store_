import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/client";
import { BrandLogo } from "../common/BrandLogo";
import {
  IconLotus,
  IconWomensAttire,
  IconMensAttire,
  IconKidsAttire,
  IconAccessories,
} from "../common/SacredIcons";

const ANNOUNCEMENTS = [
  "॥ राधे राधे ॥ · ROOTED IN SRI VRINDAVAN DHAM",
  "PURE COTTONS, SILKS & HAND BLOCK PRINTS",
  "WORLDWIDE DISPATCH VIA INDIA POST & DHL EXPRESS",
  "CUSTOM SIZING & SEVA GUIDANCE ON WHATSAPP (+91 8533804168)",
  "NEW: UNISEX ACCESSORIES, PATKAS & MALA JHOLIS",
];

const FALLBACK_CATEGORIES = [
  { id: "fb-w-1", name: "Gopi Dress", section: "women" },
  { id: "fb-w-2", name: "Sarees", section: "women" },
  { id: "fb-w-3", name: "Anarkali", section: "women" },
  { id: "fb-w-4", name: "Lehanga-Kurti", section: "women" },
  { id: "fb-w-5", name: "Skirts", section: "women" },
  { id: "fb-m-1", name: "Kurta", section: "men" },
  { id: "fb-m-2", name: "Dhoti", section: "men" },
  { id: "fb-m-3", name: "Dhoti-Kurta Set", section: "men" },
  { id: "fb-m-4", name: "Yogi Pants", section: "men" },
  { id: "fb-m-5", name: "T-Shirt", section: "men" },
  { id: "fb-k-1", name: "Kids Kurta", section: "kids" },
  { id: "fb-k-2", name: "Kids Gopi Dress", section: "kids" },
  { id: "fb-a-1", name: "Bags", section: "accessories" },
  { id: "fb-a-2", name: "Dupatta-Harinam Chadar", section: "accessories" },
  { id: "fb-a-3", name: "Patkas", section: "accessories" },
  { id: "fb-a-4", name: "Mala Jholis", section: "accessories" },
];

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 20c0.8-3.3 3.1-5 6.5-5s5.7 1.7 6.5 5" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8.5h14l-1 11H6l-1-11Z" />
      <path d="M9 9V6.5a3 3 0 0 1 6 0V9" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { cartCount } = useCart();
  const { customerUser, isCustomerLoggedIn } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef(null);

  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [isDropdownHovered, setIsDropdownHovered] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchNavbarCategories = async () => {
      try {
        const response = await api.get("/api/categories/");
        if (isMounted && Array.isArray(response.data) && response.data.length > 0) {
          setCategories(response.data);
        }
      } catch (err) {
        console.warn("Could not load categories for navbar:", err);
      }
    };
    fetchNavbarCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  const normalizeSection = (sec) => String(sec || "women").trim().toLowerCase();

  const womenCategories = categories.filter(
    (c) => normalizeSection(c.section) === "women"
  );
  const menCategories = categories.filter(
    (c) => normalizeSection(c.section) === "men"
  );
  const kidsCategories = categories.filter(
    (c) => normalizeSection(c.section) === "kids"
  );
  const accessoriesCategories = categories.filter(
    (c) => normalizeSection(c.section) === "accessories"
  );

  // Close mobile menu and search popover whenever route changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsDropdownHovered(false);
    setIsSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  // Lock body scroll when mobile menu is active
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/collections?search=${encodeURIComponent(trimmed)}`);
      setSearchQuery("");
      setIsSearchOpen(false);
      setIsMobileMenuOpen(false);
    } else {
      navigate("/collections");
      setIsSearchOpen(false);
    }
  };

  return (
    <div className="site-header">
      {/* Top Heritage Marquee Bar */}
      <div className="announcement-bar" role="region" aria-label="Store announcements">
        <div className="announcement-marquee-track">
          {[...ANNOUNCEMENTS, ...ANNOUNCEMENTS].map((msg, idx) => (
            <span className="announcement-marquee-item" key={idx}>
              <span>{msg}</span>
              <span className="announcement-sep" aria-hidden="true">
                ❖
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Centered Boutique Navbar */}
      <header className="navbar">
        <div className="navbar-top-row">
          {/* Left: Mobile Menu + Heritage Greeting on Desktop */}
          <div className="navbar-left-slot">
            <button
              type="button"
              className="nav-icon mobile-menu-toggle"
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              title="Menu"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>

            <span className="navbar-heritage-note" aria-hidden="true">
              <span className="heritage-devanagari">॥ श्री राधेश्याम ॥</span>
              <span className="heritage-dot">·</span>
              <span>EST. 2014</span>
            </span>
          </div>

          {/* Center: Signature Horizontal Brand Lockup */}
          <Link to="/" className="brand" onClick={() => setIsMobileMenuOpen(false)}>
            <span className="brand-desktop-view">
              <BrandLogo variant="horizontal" theme="light" />
            </span>
            <span className="brand-mobile-view">
              <BrandLogo variant="horizontal" theme="light" compact />
            </span>
          </Link>

          {/* Right: Search, Account & Bag */}
          <div className="navbar-actions">
            {isSearchOpen ? (
              <form className="navbar-search-form" onSubmit={handleSearchSubmit}>
                <input
                  ref={searchInputRef}
                  type="search"
                  className="navbar-search-input"
                  placeholder="Search Kurtas, Gopi Dress..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search clothing catalog"
                />
                <button
                  type="button"
                  className="nav-icon navbar-search-close"
                  aria-label="Close search"
                  onClick={() => setIsSearchOpen(false)}
                >
                  <CloseIcon />
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="nav-icon navbar-search-trigger"
                aria-label="Search catalog"
                title="Search catalog"
                onClick={() => setIsSearchOpen(true)}
              >
                <SearchIcon />
              </button>
            )}

            <button
              type="button"
              className={`nav-icon ${isCustomerLoggedIn ? "is-logged-in" : ""}`}
              aria-label="My Account"
              title={
                isCustomerLoggedIn
                  ? `Account: ${customerUser?.first_name || customerUser?.username || "Devotee"}`
                  : "Sign In / Account"
              }
              onClick={() => navigate(isCustomerLoggedIn ? "/account" : "/login")}
            >
              <ProfileIcon />
            </button>

            <button
              type="button"
              className="nav-icon cart-nav-icon"
              aria-label={`Shopping Cart, ${cartCount} items`}
              title="Cart"
              onClick={() => navigate("/cart")}
            >
              <BagIcon />
              <span className="nav-cart-count">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Desktop Centered Navigation Row */}
        <nav className="navbar-links" aria-label="Main navigation">
          <Link to="/">Home</Link>

          <div
            className="navbar-item-with-dropdown"
            onMouseEnter={() => setIsDropdownHovered(true)}
            onMouseLeave={() => setIsDropdownHovered(false)}
          >
            <Link
              to="/collections"
              className={`nav-collection-trigger ${
                isDropdownHovered ? "active" : ""
              }`}
            >
              Collections
              <span className="nav-dropdown-chevron" aria-hidden="true">
                ▾
              </span>
            </Link>

            <div
              className={`navbar-mega-dropdown ${
                isDropdownHovered ? "is-visible" : ""
              }`}
            >
              <div className="mega-dropdown-inner">
                <div className="mega-column">
                  <div className="mega-column-header">
                    <span className="mega-icon"><IconWomensAttire size={18} /></span>
                    <Link
                      to="/collections?section=women"
                      className="mega-title-link"
                      onClick={() => setIsDropdownHovered(false)}
                    >
                      Women&apos;s
                    </Link>
                  </div>
                  <ul className="mega-category-list">
                    {womenCategories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          to={`/collections?section=women&category=${encodeURIComponent(
                            cat.name
                          )}`}
                          onClick={() => setIsDropdownHovered(false)}
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                    <li className="mega-view-all">
                      <Link
                        to="/collections?section=women"
                        onClick={() => setIsDropdownHovered(false)}
                      >
                        All Women&apos;s Attire →
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="mega-column">
                  <div className="mega-column-header">
                    <span className="mega-icon"><IconMensAttire size={18} /></span>
                    <Link
                      to="/collections?section=men"
                      className="mega-title-link"
                      onClick={() => setIsDropdownHovered(false)}
                    >
                      Men&apos;s
                    </Link>
                  </div>
                  <ul className="mega-category-list">
                    {menCategories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          to={`/collections?section=men&category=${encodeURIComponent(
                            cat.name
                          )}`}
                          onClick={() => setIsDropdownHovered(false)}
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                    <li className="mega-view-all">
                      <Link
                        to="/collections?section=men"
                        onClick={() => setIsDropdownHovered(false)}
                      >
                        All Men&apos;s Attire →
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="mega-column">
                  <div className="mega-column-header">
                    <span className="mega-icon"><IconKidsAttire size={18} /></span>
                    <Link
                      to="/collections?section=kids"
                      className="mega-title-link"
                      onClick={() => setIsDropdownHovered(false)}
                    >
                      Kids&apos;
                    </Link>
                  </div>
                  <ul className="mega-category-list">
                    {kidsCategories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          to={`/collections?section=kids&category=${encodeURIComponent(
                            cat.name
                          )}`}
                          onClick={() => setIsDropdownHovered(false)}
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                    <li className="mega-view-all">
                      <Link
                        to="/collections?section=kids"
                        onClick={() => setIsDropdownHovered(false)}
                      >
                        All Kids&apos; Attire →
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="mega-column">
                  <div className="mega-column-header">
                    <span className="mega-icon"><IconAccessories size={18} /></span>
                    <Link
                      to="/collections?section=accessories"
                      className="mega-title-link"
                      onClick={() => setIsDropdownHovered(false)}
                    >
                      Accessories
                    </Link>
                  </div>
                  <ul className="mega-category-list">
                    {accessoriesCategories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          to={`/collections?section=accessories&category=${encodeURIComponent(
                            cat.name
                          )}`}
                          onClick={() => setIsDropdownHovered(false)}
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                    <li className="mega-view-all">
                      <Link
                        to="/collections?section=accessories"
                        onClick={() => setIsDropdownHovered(false)}
                      >
                        All Accessories →
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mega-dropdown-footer">
                <Link
                  to="/collections"
                  className="mega-all-collections-btn"
                  onClick={() => setIsDropdownHovered(false)}
                >
                  <IconLotus size={16} />
                  <span>View Complete Vrindavan Catalog (All Collections) →</span>
                </Link>
              </div>
            </div>
          </div>

          <Link to="/collections?section=women">Women</Link>
          <Link to="/collections?section=men">Men</Link>
          <Link to="/collections?section=kids">Kids</Link>
          <Link to="/collections?section=accessories">Accessories</Link>
          <Link to="/about">Visit Us</Link>
          <Link to="/help">Help</Link>
        </nav>
      </header>

      {/* Mobile Drawer Backdrop */}
      <div
        className={`mobile-drawer-backdrop ${isMobileMenuOpen ? "is-open" : ""}`}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* Mobile Slide-Out Drawer */}
      <nav
        className={`mobile-drawer ${isMobileMenuOpen ? "is-open" : ""}`}
        aria-label="Mobile Navigation"
      >
        <div className="mobile-drawer-header">
          <div className="mobile-drawer-brand">
            <BrandLogo variant="horizontal" theme="dark" compact />
          </div>

          <button
            type="button"
            className="mobile-drawer-close"
            aria-label="Close menu"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>

        <form className="mobile-drawer-search" onSubmit={handleSearchSubmit}>
          <input
            type="search"
            placeholder="Search Kurtas, Gopi Dress, Dhoti..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search store products"
          />
          <button type="submit" aria-label="Search">
            <SearchIcon />
          </button>
        </form>

        <div className="mobile-drawer-links">
          <Link to="/" onClick={() => setIsMobileMenuOpen(false)}>
            Home
          </Link>

          <div className="mobile-drawer-section">
            <Link
              to="/collections"
              className="mobile-drawer-main-link"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              Collections (All Pieces)
            </Link>
            <div className="mobile-drawer-sublinks">
              <Link
                to="/collections?section=women"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span>
                  <IconWomensAttire size={16} /> Women&apos;s Attire
                </span>
              </Link>
              <Link
                to="/collections?section=men"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span>
                  <IconMensAttire size={16} /> Men&apos;s Attire
                </span>
              </Link>
              <Link
                to="/collections?section=kids"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span>
                  <IconKidsAttire size={16} /> Kids&apos; Attire
                </span>
              </Link>
              <Link
                to="/collections?section=accessories"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span>
                  <IconAccessories size={16} /> Accessories
                </span>
              </Link>
            </div>
          </div>

          <Link to="/about" onClick={() => setIsMobileMenuOpen(false)}>
            Visit Us
          </Link>
          <Link to="/help" onClick={() => setIsMobileMenuOpen(false)}>
            Help & FAQ
          </Link>
        </div>

        <div className="mobile-drawer-account">
          <Link
            to={isCustomerLoggedIn ? "/account" : "/login"}
            className="mobile-account-link"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <ProfileIcon />
            <span>
              {isCustomerLoggedIn
                ? `Account (${customerUser?.first_name || customerUser?.username || "Devotee"})`
                : "Sign In / Register"}
            </span>
          </Link>

          <Link
            to="/cart"
            className="mobile-cart-link"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <BagIcon />
            <span>Shopping Cart ({cartCount})</span>
          </Link>
        </div>

        <div className="mobile-drawer-footer">
          <p className="mobile-drawer-tagline">
            DEVOTIONAL CLOTHING · INSPIRED BY VRINDAVAN
          </p>
          <span className="mobile-drawer-greeting">॥ श्री राधेश्याम ॥</span>
        </div>
      </nav>
    </div>
  );
}

export default Navbar;
