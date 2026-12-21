import "./App.css";
import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";

import Navbar from "./components/navbar/Navbar";
import HeroSection from "./components/common/HeroSection";
import OriginBanner from "./components/common/OriginBanner";
import TrustRibbon from "./components/common/TrustRibbon";
import CollectionsSection from "./components/common/CollectionsSection";
import NewArrivalsSection from "./components/product/NewArrivalsSection";
import FeaturedProducts from "./components/product/FeaturedProducts";
import ReviewsSection from "./components/common/ReviewsSection";
import AboutSection from "./components/common/AboutSection";
import Footer from "./components/footer/Footer";
import { BrandLogo } from "./components/common/BrandLogo";
import FloatingWhatsApp from "./components/common/FloatingWhatsApp";

// Code-split pages for faster initial mobile loading and smaller bundle size
const Collections = lazy(() => import("./pages/Collections/Collections"));
const About = lazy(() => import("./pages/About/About"));
const Help = lazy(() => import("./pages/Help/Help"));
const CustomerAuth = lazy(() => import("./pages/CustomerAuth/CustomerAuth"));
const CustomerAccount = lazy(() => import("./pages/CustomerAccount/CustomerAccount"));
const Checkout = lazy(() => import("./pages/Checkout/Checkout"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess/OrderSuccess"));
const AdminLogin = lazy(() => import("./pages/Admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));
const ProductDetails = lazy(() => import("./pages/ProductDetails/ProductDetails"));
const Cart = lazy(() => import("./pages/Cart/Cart"));
const LegalPolicies = lazy(() => import("./pages/Legal/LegalPolicies"));
const Connect = lazy(() => import("./pages/Connect/Connect"));

function PageLoader() {
  return (
    <div
      style={{
        minHeight: "65dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.1rem",
        background: "var(--cream, #faf5eb)",
        color: "var(--maroon)",
      }}
    >
      <BrandLogo variant="stacked" theme="light" showStoreWord={false} />
      <div
        style={{
          width: "28px",
          height: "28px",
          border: "2.5px solid rgba(94, 19, 34, 0.16)",
          borderTopColor: "var(--gold, #c99846)",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

import CartProvider from "./context/CartContext";
import { AuthProvider } from "./context/AuthContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import CurrencyFloatingWidget from "./components/common/CurrencyFloatingWidget";

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);

    const baseUrl = "https://yamunastore.com";
    const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    let canonicalHref = `${baseUrl}${normalizedPath}`;

    if (normalizedPath === "/collections" && search) {
      const incoming = new URLSearchParams(search);
      const cleanParams = new URLSearchParams();
      const sec = incoming.get("section");
      const cat = incoming.get("category");
      if (sec) cleanParams.set("section", sec);
      if (cat) cleanParams.set("category", cat);
      const qs = cleanParams.toString();
      if (qs) canonicalHref = `${baseUrl}/collections?${qs}`;
    }

    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.setAttribute("rel", "canonical");
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute("href", canonicalHref);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute("content", canonicalHref);

    const isPrivateRoute = /^\/(admin|checkout|cart|login|account|order-success)(\/|$)/.test(
      normalizedPath
    );
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", isPrivateRoute ? "noindex, nofollow" : "index, follow");

    // Track SPA virtual pageviews in Google Analytics 4 (GA4)
    if (typeof window.gtag === "function") {
      window.gtag("event", "page_view", {
        page_location: window.location.href,
        page_path: pathname + (search || ""),
        page_title: document.title,
      });
    }

    if (window.dataLayer) {
      window.dataLayer.push({
        event: "page_view",
        page_location: window.location.href,
        page_path: pathname + (search || ""),
        page_title: document.title,
      });
    }
  }, [pathname, search]);

  return null;
}

function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <HeroSection />
        <OriginBanner />
        <CollectionsSection />
        <NewArrivalsSection />
        <FeaturedProducts />
        <AboutSection />
        <TrustRibbon />
        <ReviewsSection />
      </main>
      <Footer />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <CartProvider>
          <CurrencyProvider>
            <CurrencyFloatingWidget />
            <FloatingWhatsApp />
            <div className="app">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/collections" element={<Collections />} />
                  <Route path="/collection" element={<Navigate to="/collections" replace />} />
                  <Route path="/products" element={<Navigate to="/collections" replace />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/help" element={<Help />} />
                  <Route path="/login" element={<CustomerAuth />} />
                  <Route path="/account" element={<CustomerAccount />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/order-success/:orderNumber" element={<OrderSuccess />} />
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="/admin/login" element={<AdminLogin />} />
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />
                  <Route path="/product/:id" element={<ProductDetails />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/policies" element={<LegalPolicies />} />
                  <Route path="/refund-policy" element={<LegalPolicies initialTab="refund" />} />
                  <Route path="/shipping-policy" element={<LegalPolicies initialTab="shipping" />} />
                  <Route path="/terms-and-conditions" element={<LegalPolicies initialTab="terms" />} />
                  <Route path="/terms" element={<Navigate to="/terms-and-conditions" replace />} />
                  <Route path="/privacy-policy" element={<LegalPolicies initialTab="privacy" />} />
                  <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
                  <Route path="/contact-us" element={<Navigate to="/about" replace />} />
                  <Route path="/connect" element={<Connect />} />
                  <Route path="/links" element={<Navigate to="/connect" replace />} />
                  <Route path="/card" element={<Navigate to="/connect" replace />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </div>
          </CurrencyProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;