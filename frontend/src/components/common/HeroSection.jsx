import { Link } from "react-router-dom";
import mainImage from "../../assets/images/mainHero.webp";
import secondaryImage from "../../assets/images/secondHero.webp";
import { YamunaWaveDivider } from "./BrandLogo";

function HeroSection() {
  return (
    <section
      className="hero-section"
      aria-label="Yamuna Store - Traditional Clothing from Vrindavan"
    >
      <div className="hero-mandala-glow" aria-hidden="true" />

      <div className="hero-content">
        <p className="hero-eyebrow">
          <span className="hero-eyebrow-hi">॥ श्री वृन्दावन धाम ॥</span>
          <span className="hero-eyebrow-sep" aria-hidden="true">❖</span>
          <span>SINCE 2014</span>
        </p>

        <h1>
          Sacred Clothing
          <br />
          <span>&amp; Ethnic Wear.</span>
          <br />
          Rooted in
          <br />
          <em>Vrindavan.</em>
        </h1>

        <p className="hero-description">
          Handcrafted Gopi Dresses, Pure Silk &amp; Cotton Sarees, Linen-Cotton
          Kurtas, and Traditional Dhotis — natural fabrics woven with devotion
          for daily seva, temple darshan, and celebrations.
        </p>

        <div className="hero-actions">
          <Link to="/collections" className="hero-button hero-button-primary">
            Explore Collections <span>→</span>
          </Link>

          <Link to="/about" className="hero-button hero-button-secondary">
            Visit Nidhivan Atelier
          </Link>
        </div>

        <div className="hero-heritage-chips" aria-label="Store highlights">
          <span>Pure Natural Fabrics</span>
          <span aria-hidden="true">·</span>
          <span>Hand Block Prints</span>
          <span aria-hidden="true">·</span>
          <span>Pan-India &amp; Global Delivery</span>
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-image-main">
          <img
            src={mainImage}
            alt="Yamuna Store handcrafted devotional clothing"
            fetchPriority="high"
            decoding="async"
            width="540"
            height="680"
          />
        </div>

        <div className="hero-image-secondary">
          <img
            src={secondaryImage}
            alt="Yamuna Store sacred Vrindavan collection"
            fetchPriority="high"
            decoding="async"
            width="340"
            height="440"
          />
        </div>

        <div className="radhe-badge">
          <div className="radhe-badge-inner">
            <span className="badge-devanagari">॥ राधे ॥</span>
            <span className="badge-made">Radhe</span>
            <span className="badge-slowly">Radhe</span>
          </div>
        </div>
      </div>

      <div className="hero-bottom-wave">
        <YamunaWaveDivider color="rgba(201, 152, 70, 0.45)" />
      </div>
    </section>
  );
}

export default HeroSection;
