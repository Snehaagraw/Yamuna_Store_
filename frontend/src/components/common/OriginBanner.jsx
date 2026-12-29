import { Link } from "react-router-dom";
import { DiamondDivider, YamunaWaveDivider } from "./BrandLogo";

function OriginBanner() {
  return (
    <section
      className="origin-banner-section"
      aria-label="Origin Story - Sri Vrindavan Dham"
    >
      <div className="origin-banner-inner">
        <p className="origin-banner-eyebrow">
          <span aria-hidden="true">🦚</span>
          <span>ORIGIN · SRI VRINDAVAN DHAM</span>
        </p>

        <h2 className="origin-banner-title">
          Born along the sacred banks of <em>Yamuna</em>
        </h2>

        <DiamondDivider label="॥ राधे राधे ॥" />

        <p className="origin-banner-copy">
          Since 2014, our family atelier near Nidhivan Temple has crafted
          pure cottons, hand block prints, and consecrated seva attire woven
          with the devotion and living culture of Brij.
        </p>

        <Link to="/about" className="origin-banner-link">
          Read our story <span>→</span>
        </Link>
      </div>
      <YamunaWaveDivider seam flip color="rgba(201, 152, 70, 0.45)" />
    </section>
  );
}

export default OriginBanner;
