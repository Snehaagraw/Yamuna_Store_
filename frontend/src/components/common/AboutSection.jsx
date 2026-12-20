import { Link } from "react-router-dom";
import { BrandEmblem, DiamondDivider } from "./BrandLogo";

function AboutSection() {
  return (
    <section className="about-section">
      <div className="about-section-content">
        <div className="about-section-heading">
          <div className="about-crest-badge">
            <BrandEmblem size={44} theme="light" />
          </div>
          <p className="about-hindi-motto">॥ वृन्दावन से विश्व तक ॥</p>
          <h2>
            From <span>Vrindavan</span>
            <br />
            to the <em>world.</em>
          </h2>
          <DiamondDivider />
        </div>

        <div className="about-section-copy">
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
