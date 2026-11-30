import React, { useState, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import Navbar from "../../components/navbar/Navbar";
import Footer from "../../components/footer/Footer";
import "./LegalPolicies.css";

const POLICIES = [
  {
    id: "refund",
    slug: "refund-policy",
    label: "Refund & Cancellation",
    icon: "🔄",
    title: "Return, Refund & Cancellation Policy",
    subtitle: "Transparent, fair, and devotee-friendly guidelines for returns and refunds.",
  },
  {
    id: "shipping",
    slug: "shipping-policy",
    label: "Shipping & Delivery",
    icon: "📦",
    title: "Shipping & Delivery Policy",
    subtitle: "Reliable Pan-India delivery via India Post & global dispatch via DHL Express.",
  },
  {
    id: "terms",
    slug: "terms-and-conditions",
    label: "Terms & Conditions",
    icon: "📜",
    title: "Terms and Conditions",
    subtitle: "Standard terms of service governing orders and use of Yamuna Store.",
  },
  {
    id: "privacy",
    slug: "privacy-policy",
    label: "Privacy Policy",
    icon: "🔒",
    title: "Privacy & Data Protection Policy",
    subtitle: "How we protect your personal information, addresses, and payment security.",
  },
  {
    id: "contact",
    slug: "contact-us",
    label: "Contact & Grievances",
    icon: "📍",
    title: "Contact Us & Grievance Redressal",
    subtitle: "Direct reach to our Vrindavan Dham atelier sevaks and support team.",
  },
];

export default function LegalPolicies({ initialTab }) {
  const location = useLocation();

  // Determine active tab based on prop, path or query
  const getTabFromPath = () => {
    if (initialTab) return initialTab;
    const path = location.pathname.toLowerCase();
    if (path.includes("refund")) return "refund";
    if (path.includes("shipping")) return "shipping";
    if (path.includes("terms")) return "terms";
    if (path.includes("privacy")) return "privacy";
    if (path.includes("contact")) return "contact";
    return "refund"; // default
  };

  const [activeTab, setActiveTab] = useState(getTabFromPath());

  useEffect(() => {
    setActiveTab(getTabFromPath());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname, initialTab]);

  return (
    <div className="legal-page">
      <Navbar />

      <main className="legal-main">
        {/* Header */}
        <section className="legal-hero">
          <div className="legal-hero-inner">
            <span className="legal-eyebrow">
              ॥ श्री राधेश्याम ॥ · STORE POLICIES & CUSTOMER ASSURANCE
            </span>
            <h1>Customer Protection & Legal Policies</h1>
            <p>
              Clear, transparent policies for our worldwide devotional community.
              Compliant with Indian E-Commerce Rules and Razorpay merchant standards.
            </p>
          </div>
        </section>

        {/* Tab Navigation */}
        <div className="legal-tabs-wrapper">
          <div className="legal-tabs-bar" role="tablist">
            {POLICIES.map((policy) => (
              <button
                key={policy.id}
                type="button"
                role="tab"
                aria-selected={activeTab === policy.id}
                className={`legal-tab-btn ${activeTab === policy.id ? "active" : ""}`}
                onClick={() => setActiveTab(policy.id)}
              >
                <span className="tab-icon">{policy.icon}</span>
                <span className="tab-label">{policy.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Policy Content Body */}
        <section className="legal-body-container">
          {/* 1. REFUND & CANCELLATION */}
          {activeTab === "refund" && (
            <article className="policy-card">
              <div className="policy-card-header">
                <span className="policy-badge">Direct Owner Consultation Policy</span>
                <h2>Return, Refund & Exchange Policy</h2>
                <p className="policy-card-sub">
                  Devotional clothing and temple attire handcrafted with sacred seva in Sri Vrindavan Dham.
                </p>
              </div>

              <div className="policy-section highlight-box">
                <h3>1. Strict Policy: No Returns via Mail / Parcel</h3>
                <p>
                  Because all our garments (Gopi dresses, dhotis, kurtas, and sacred accessories) are sanctified devotional pieces handcrafted and packed with reverence in Sri Vrindavan Dham, <strong>we do NOT accept returns sent via mail, parcel, or postal courier services</strong>.
                </p>
                <p>
                  Any unsolicited parcel dispatched back to our physical store without prior direct owner authorization will not be received or acknowledged.
                </p>
              </div>

              <div className="policy-section">
                <h3>2. Refund & Exchange Condition: Direct Conversation with Owner</h3>
                <p>
                  Any refund or size exchange is <strong>strictly and exclusively applicable only after having a direct personal conversation with the owner of Yamuna Store</strong>, whose verified contact numbers are openly provided on this website:
                </p>
                <div className="contact-details-grid" style={{ marginTop: "1rem", marginBottom: "1rem" }}>
                  <div className="contact-info-card" style={{ padding: "1rem" }}>
                    <span className="contact-info-icon">📞</span>
                    <h4>Haridas Agrawal (Owner / Proprietor)</h4>
                    <p>
                      Direct Call & WhatsApp:{" "}
                      <a href="tel:+916397972342" style={{ fontWeight: 700, color: "var(--maroon)" }}>
                        +91 6397972342
                      </a>
                    </p>
                  </div>
                  <div className="contact-info-card" style={{ padding: "1rem" }}>
                    <span className="contact-info-icon">📱</span>
                    <h4>Vaibhav Agrawal (Store Sevak)</h4>
                    <p>
                      Direct Call & WhatsApp:{" "}
                      <a href="tel:+918533804168" style={{ fontWeight: 700, color: "var(--maroon)" }}>
                        +91 8533804168
                      </a>
                    </p>
                  </div>
                </div>
                <p>
                  We are available on Call and WhatsApp <strong>7 days a week (9:00 AM – 10:00 PM IST)</strong>. Please speak directly with us so we can understand your concern and guide you on the appropriate solution.
                </p>
              </div>

              <div className="policy-section">
                <h3>3. Damaged or Incorrect Parcels</h3>
                <p>
                  If an item arrives damaged in transit or an incorrect design was dispatched, please notify the owner directly on WhatsApp (<strong>+91 6397972342</strong> / <strong>+91 8533804168</strong>) within <strong>48 hours of parcel delivery</strong> along with clear photos or an unboxing video.
                </p>
                <p>
                  After personal review by the owner, we will arrange a direct replacement or an authorized 100% refund as agreed.
                </p>
              </div>

              <div className="policy-section">
                <h3>4. Refund Processing (When Authorized by Owner)</h3>
                <p>
                  In cases where a refund is mutually agreed upon and approved directly by the owner:
                </p>
                <ul>
                  <li>
                    <strong>Mode of Refund:</strong> The refund will be initiated back to the <strong>original source of payment</strong> (Razorpay UPI / Net Banking / Debit or Credit Card, or originating bank account for wire transfers).
                  </li>
                  <li>
                    <strong>Credit Timeline:</strong> Once processed by our team, refunds credit to your account within <strong>5 to 7 business days</strong> depending on your bank's settlement cycle.
                  </li>
                  <li>
                    You will receive transaction confirmation via WhatsApp / SMS / Email.
                  </li>
                </ul>
              </div>

              <div className="policy-section">
                <h3>5. Order Cancellation</h3>
                <p>
                  You may cancel your order at any time <strong>prior to carrier dispatch</strong> by calling or messaging the owner directly. A 100% full refund will be processed immediately. Once a parcel is handed over to India Post, Shree Maruti Courier, or DHL Express, it cannot be intercepted in transit.
                </p>
              </div>
            </article>
          )}

          {/* 2. SHIPPING & DELIVERY */}
          {activeTab === "shipping" && (
            <article className="policy-card">
              <div className="policy-card-header">
                <span className="policy-badge">Carrier Partners: India Post, Shree Maruti Courier & DHL</span>
                <h2>Shipping & Delivery Policy</h2>
                <p className="policy-card-sub">
                  Every order is packed with reverence in Sri Vrindavan Dham and dispatched with secure tracking.
                </p>
              </div>

              <div className="policy-section">
                <h3>1. Order Processing Time</h3>
                <p>
                  All in-stock orders are carefully checked, packed, and handed over to our logistics partners within <strong>24 to 48 business hours</strong> from our Vrindavan store (Monday through Sunday).
                </p>
              </div>

              <div className="policy-section">
                <h3>2. Domestic Shipping (Pan-India)</h3>
                <div className="shipping-grid">
                  <div className="shipping-col">
                    <h4>Carrier</h4>
                    <p><strong>India Post (Speed Post)</strong>, <strong>Shree Maruti Courier</strong> & Express Courier Partners</p>
                  </div>

                  <div className="shipping-col">
                    <h4>Delhi NCR & UP</h4>
                    <p><strong>2 – 3 Business Days</strong></p>
                  </div>
                  <div className="shipping-col">
                    <h4>Rest of India</h4>
                    <p><strong>4 – 6 Business Days</strong></p>
                  </div>
                </div>
                <p>
                  Shipping charges are calculated fairly at checkout based on cumulative parcel weight slabs according to postal carrier tariffs.
                </p>
              </div>

              <div className="policy-section">
                <h3>3. International Shipping (Worldwide Express)</h3>
                <div className="shipping-grid">
                  <div className="shipping-col">
                    <h4>Carrier</h4>
                    <p><strong>DHL Express Priority</strong> & International EMS</p>
                  </div>
                  <div className="shipping-col">
                    <h4>Global Coverage</h4>
                    <p>50+ Countries (USA, UK, Canada, Australia, Europe, etc.)</p>
                  </div>
                  <div className="shipping-col">
                    <h4>Estimated Transit</h4>
                    <p><strong>6 – 10 Business Days</strong></p>
                  </div>
                </div>
                <p>
                  All international parcels carry full air-waybill documentation, customs declarations, and step-by-step global tracking.
                </p>
              </div>

              <div className="policy-section">
                <h3>4. Parcel Tracking</h3>
                <p>
                  Immediately upon carrier handover, you will receive a parcel tracking number and live tracking link via SMS, WhatsApp, and email so you can monitor your sacred package at every checkpoint.
                </p>
              </div>
            </article>
          )}

          {/* 3. TERMS & CONDITIONS */}
          {activeTab === "terms" && (
            <article className="policy-card">
              <div className="policy-card-header">
                <span className="policy-badge">Effective Date: October 2026</span>
                <h2>Terms and Conditions</h2>
                <p className="policy-card-sub">
                  Please review the terms and conditions that govern your access to and purchases from Yamuna Store.
                </p>
              </div>

              <div className="policy-section">
                <h3>1. About Yamuna Store</h3>
                <p>
                  Yamuna Store is a registered proprietary business founded in 2014, operating its physical atelier inside Nidhivan Plaza, Near Nidhivan Temple, Sri Vrindavan Dham, Mathura — 281121, Uttar Pradesh, India.
                </p>
              </div>

              <div className="policy-section">
                <h3>2. Product Authenticity & Handloom Variations</h3>
                <p>
                  All devotional garments, Gopi dresses, dhotis, and kurtis are crafted using traditional Indian textile methods. Because many prints feature genuine hand-block printing and handloom weaving, subtle variations in color, motif alignment, or weave texture are natural hallmarks of authentic artisan craft, not manufacturing defects.
                </p>
              </div>

              <div className="policy-section">
                <h3>3. Pricing & Currency Conversion</h3>
                <p>
                  All retail prices on the website are denominated in Indian Rupees (INR) and include all applicable taxes. Currency conversions displayed via our currency widget (USD, EUR, GBP, AUD, CAD) are real-time indicative approximations to assist international devotees; final domestic checkout settlements are processed in INR through Razorpay.
                </p>
              </div>

              <div className="policy-section">
                <h3>4. Payment Terms</h3>
                <p>
                  Domestic payments are processed securely through Razorpay using UPI, debit/credit cards, and net banking. For international wire transfers, orders are confirmed upon credit verification in our designated commercial bank account.
                </p>
              </div>

              <div className="policy-section">
                <h3>5. Intellectual Property</h3>
                <p>
                  All imagery, logos, brand names, product photography, and written text on this website are the intellectual property of Yamuna Store Vrindavan. Unauthorized reproduction or commercial use without prior written consent is strictly prohibited.
                </p>
              </div>

              <div className="policy-section">
                <h3>6. Governing Law & Jurisdiction</h3>
                <p>
                  These Terms of Service and any transactional disputes arising out of the purchase of products shall be governed by the laws of India and subject to the exclusive jurisdiction of the competent courts in <strong>Mathura, Uttar Pradesh, India</strong>.
                </p>
              </div>
            </article>
          )}

          {/* 4. PRIVACY POLICY */}
          {activeTab === "privacy" && (
            <article className="policy-card">
              <div className="policy-card-header">
                <span className="policy-badge">Privacy Commitment</span>
                <h2>Privacy & Data Protection Policy</h2>
                <p className="policy-card-sub">
                  Yamuna Store respects your privacy and is dedicated to safeguarding your personal information.
                </p>
              </div>

              <div className="policy-section">
                <h3>1. Information We Collect</h3>
                <p>
                  To fulfill your devotional orders and provide personalized support, we collect:
                </p>
                <ul>
                  <li><strong>Contact Details:</strong> Full name, email address, contact phone number, and country dial code.</li>
                  <li><strong>Delivery Information:</strong> Complete street address, city, state, postal code, and country for parcel dispatch.</li>
                  <li><strong>Order History:</strong> Record of items purchased, dates, and order numbers to manage exchanges and customer support.</li>
                </ul>
              </div>

              <div className="policy-section highlight-box">
                <h3>2. Payment Security & Financial Data</h3>
                <p>
                  <strong>We do NOT store or have access to your credit/debit card numbers, CVVs, net banking credentials, or UPI PINs.</strong>
                </p>
                <p>
                  All electronic transactions are processed through <strong>Razorpay</strong>, an RBI-authorized, PCI-DSS Level 1 compliant payment gateway using end-to-end 256-bit SSL encryption.
                </p>
              </div>

              <div className="policy-section">
                <h3>3. How We Use Your Information</h3>
                <p>
                  Your information is strictly used to:
                </p>
                <ul>
                  <li>Process, assemble, and dispatch your order from Vrindavan Dham.</li>
                  <li>Share consignment addresses with India Post or DHL Express for doorstep delivery.</li>
                  <li>Send SMS, WhatsApp, or email notifications with your tracking details.</li>
                  <li>Respond to your sizing, custom tailoring, or wholesale inquiries.</li>
                </ul>
              </div>

              <div className="policy-section">
                <h3>4. Zero Third-Party Selling</h3>
                <p>
                  We treat our customers as an extended spiritual family. We will never sell, trade, or rent your personal data to third-party telemarketers or advertising networks.
                </p>
              </div>

              <div className="policy-section">
                <h3>5. Customer Rights & Profile Updates</h3>
                <p>
                  You can review, edit, or delete your saved address details at any time by logging into your account under <Link to="/account">My Account</Link>. To request complete account erasure, simply contact our grievance desk.
                </p>
              </div>
            </article>
          )}

          {/* 5. CONTACT & GRIEVANCES */}
          {activeTab === "contact" && (
            <article className="policy-card">
              <div className="policy-card-header">
                <span className="policy-badge">Direct Sevak Support</span>
                <h2>Contact Us & Grievance Redressal</h2>
                <p className="policy-card-sub">
                  We are physically present in Sri Vrindavan Dham 365 days a year to assist you.
                </p>
              </div>

              <div className="contact-details-grid">
                <div className="contact-info-card">
                  <span className="contact-info-icon">📍</span>
                  <h4>Physical Store Address</h4>
                  <p>
                    <strong>Yamuna Store</strong><br />
                    Inside Nidhivan Plaza, Near Nidhivan Temple<br />
                    Sri Vrindavan Dham — 281121<br />
                    Mathura, Uttar Pradesh, India
                  </p>
                  <Link to="/about#store-map-section" className="policy-link-btn">
                    View Google Map & Directions →
                  </Link>
                </div>

                <div className="contact-info-card">
                  <span className="contact-info-icon">📞</span>
                  <h4>Direct Sevak Phone & WhatsApp</h4>
                  <p>
                    <strong>Haridas Agrawal:</strong>{" "}
                    <a href="tel:+916397972342">+91 6397972342</a>
                  </p>
                  <p>
                    <strong>Vaibhav Agrawal:</strong>{" "}
                    <a href="tel:+918533804168">+91 8533804168</a>
                  </p>
                  <p>
                    <strong>Email:</strong>{" "}
                    <a href="mailto:agrawaljii31415@gmail.com">agrawaljii31415@gmail.com</a>
                  </p>
                  <small>Hours: Mon – Sun: 9:00 AM – 10:00 PM IST</small>
                </div>

                <div className="contact-info-card full-width">
                  <span className="contact-info-icon">🛡️</span>
                  <h4>Grievance Officer (Consumer Protection)</h4>
                  <p>
                    In accordance with the Information Technology Act, 2000 and the Consumer Protection (E-Commerce) Rules, 2020:
                  </p>
                  <p>
                    <strong>Grievance Officer:</strong> Haridas Agrawal<br />
                    <strong>Designation:</strong> Proprietor, Yamuna Store<br />
                    <strong>Address:</strong> Inside Nidhivan Plaza, Vrindavan, Mathura, UP 281121<br />
                    <strong>Email:</strong> agrawaljii31415@gmail.com | <strong>Mobile:</strong> +91 6397972342
                  </p>
                  <small>Grievances are acknowledged within 48 hours and resolved within 30 days.</small>
                </div>
              </div>
            </article>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
