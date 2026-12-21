import { Link } from "react-router-dom";
import { BrandEmblem, DiamondDivider } from "./BrandLogo";
import palaceArchArt from "../../assets/images/vrindavanPalaceArch.webp";

function AboutSection() {
  return (
    <section className="about-section">
      <div className="about-section-content">
        <div className="about-art-frame">
          <div className="about-art-inner">
            <img
              src={palaceArchArt}
              alt="Hand-painted Yamuna river and peacock Vrindavan temple arch"
              loading="lazy"
            />
          </div>
          <span className="about-art-caption">
            ॥ श्री वृन्दावन धाम · यमुना तीरे ॥
          </span>
        </div>

        <div className="about-section-copy">
          <div className="about-crest-badge">
            <BrandEmblem size={42} theme="light" />
          </div>
          <p className="about-hindi-motto">॥ वृन्दावन से विश्व तक ॥</p>
          <h2 className="about-section-title">
            From <span>Vrindavan</span> to the <em>world.</em>
          </h2>
          <DiamondDivider />
          <p className="about-section-description">
            Yamuna Store brings together traditional clothing inspired by the
            heritage of Vrindavan. From breathable cottons to elegant silks and
            natural jute, our collection offers a variety of colors and styles,
            thoughtfully crafted for everyday seva and special occasions, and
            shared with devotees around the world.
          </p>

          <Link to="/about" className="about-section-link">
            DISCOVER OUR STORY
            <span>→</span>
          </Link>

          <p className="about-section-detail">
            SINCE 2014&nbsp; · &nbsp;NIDHIVAN PLAZA, VRINDAVAN
          </p>
        </div>
      </div>
    </section>
  );
}

export default AboutSection;
