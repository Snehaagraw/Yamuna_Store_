/**
 * Yamuna Store Signature Brand Mark (Bansuri + Morpankh + Three Yamuna Waves)
 * Supports horizontal navbar/footer lockups and stacked crest lockups.
 */
export function BrandEmblem({ className = "", size = 54, theme = "light" }) {
  const strokeColor = theme === "dark" ? "#FAF5EB" : "#641420";
  const accentColor = theme === "dark" ? "#E7C888" : "#641420";
  const width = Math.round(size * 1.15);

  return (
    <svg
      viewBox="0 0 120 105"
      width={width}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Flowing Yamuna River Waves */}
      <path
        d="M18 82c12-6 23-11 35-6s20 10 34 6c7-2 13-5 19-7"
        stroke={strokeColor}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M28 90c11-5 20-8 31-4s18 9 30 5c6-2 11-4 16-6"
        stroke={strokeColor}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M40 97c9-4 16-6 25-2 8 3 15 6 24 3"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Hand-drawn Bansuri (Flute) tilted across */}
      <g transform="rotate(-28 52 58)">
        <rect
          x="10"
          y="53"
          width="74"
          height="6.5"
          rx="3"
          stroke={strokeColor}
          strokeWidth="2"
          fill={theme === "dark" ? "rgba(250, 245, 235, 0.08)" : "rgba(100, 20, 32, 0.04)"}
        />
        <ellipse cx="11.5" cy="56.25" rx="2.5" ry="3.2" stroke={strokeColor} strokeWidth="1.8" />
        {/* Decorative Flute Bands */}
        <line x1="17" y1="53" x2="17" y2="59.5" stroke={strokeColor} strokeWidth="1.4" />
        <line x1="20" y1="53" x2="20" y2="59.5" stroke={strokeColor} strokeWidth="1.4" />
        <line x1="72" y1="53" x2="72" y2="59.5" stroke={strokeColor} strokeWidth="1.4" />
        <line x1="75" y1="53" x2="75" y2="59.5" stroke={strokeColor} strokeWidth="1.4" />
        {/* Flute Finger Holes */}
        <circle cx="31" cy="56.25" r="1.5" fill={strokeColor} />
        <circle cx="38" cy="56.25" r="1.5" fill={strokeColor} />
        <circle cx="48" cy="56.25" r="1.5" fill={strokeColor} />
        <circle cx="55" cy="56.25" r="1.5" fill={strokeColor} />
        <circle cx="62" cy="56.25" r="1.5" fill={strokeColor} />
        {/* Ribbon / Knot near Feather */}
        <path
          d="M78 52c3-3 7-2 6 2-1 3-5 4-6 3"
          stroke={accentColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      {/* Morpankh (Peacock Feather) rising gracefully */}
      <g>
        {/* Central Quill */}
        <path
          d="M74 44C77 32 84 19 94 7"
          stroke={strokeColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Outer Feather Silhouette & Barbs Left */}
        <path
          d="M75 41c-9-4-15-9-16-16M77 36c-9-3-14-8-15-15M79 31c-8-3-12-8-12-14M82 26c-7-3-9-7-9-12M85 21c-5-3-7-7-5-12M89 15c-3-3-3-6 0-10"
          stroke={strokeColor}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* Feather Barbs Right */}
        <path
          d="M76 41c9-2 15-6 18-13M78 36c8-2 14-6 17-12M80 31c8-2 13-6 15-12M83 25c6-2 11-5 12-10M87 19c5-2 8-5 9-10"
          stroke={strokeColor}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* Outer Oval Halo */}
        <path
          d="M84 28c-5-5-4-15 4-20 4-2 8-2 9 2 2 6-3 15-9 18-2 1-3 1-4 0z"
          stroke={accentColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Inner Heart/Eye of Peacock Feather */}
        <path
          d="M86 23c-2-2.5-1.5-7 2.2-9 2-1 4.2-.8 4.6 1.2.6 3-1.8 7-4.8 8.2-1 .4-1.5.2-2-.4z"
          fill={accentColor}
        />
      </g>
    </svg>
  );
}

export function BrandLogo({
  variant = "horizontal",
  theme = "light",
  compact = false,
  showStoreWord = true,
  className = "",
}) {
  const isStacked = variant === "stacked";
  const textColor = theme === "dark" ? "#FAF5EB" : "#5E1322";
  const subColor = theme === "dark" ? "#E7C888" : "#9D7128";
  const emblemSize = isStacked ? 66 : compact ? 38 : 50;

  return (
    <span
      className={`ys-brand-lockup ys-brand-${variant} ys-brand-${theme} ${
        compact ? "is-compact" : ""
      } ${className}`}
      style={{
        display: "inline-flex",
        flexDirection: isStacked ? "column" : "row",
        alignItems: "center",
        gap: isStacked ? "6px" : compact ? "8px" : "11px",
        textAlign: isStacked ? "center" : "left",
      }}
    >
      <BrandEmblem size={emblemSize} theme={theme} />
      <span
        className="ys-brand-words"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: isStacked ? "center" : "flex-start",
          gap: compact ? "1px" : "3px",
        }}
      >
        <strong
          style={{
            fontFamily: "var(--font-display, 'Playfair Display', Georgia, serif)",
            fontSize: isStacked
              ? "clamp(1.65rem, 2.4vw, 2.1rem)"
              : compact
              ? "1.18rem"
              : "clamp(1.38rem, 1.8vw, 1.68rem)",
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: "-0.01em",
            color: textColor,
            whiteSpace: "nowrap",
          }}
        >
          {showStoreWord ? "Yamuna Store" : "Yamuna"}
        </strong>
        <small
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: isStacked ? "0.68rem" : compact ? "0.52rem" : "0.62rem",
            fontWeight: 700,
            letterSpacing: compact ? "0.18em" : "0.24em",
            textTransform: "uppercase",
            color: subColor,
            whiteSpace: "nowrap",
          }}
        >
          ROOTED IN VRINDAVAN
        </small>
      </span>
    </span>
  );
}

export function YamunaWaveDivider({
  flip = false,
  seam = false,
  color = "rgba(201, 152, 70, 0.42)",
}) {
  return (
    <div
      className={`yamuna-wave-divider${seam ? " is-seam" : ""}`}
      aria-hidden="true"
      style={{
        width: "100%",
        overflow: "hidden",
        lineHeight: 0,
        transform: flip ? "rotate(180deg)" : undefined,
      }}
    >
      <svg
        viewBox="0 0 1440 36"
        preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height: "22px" }}
      >
        <path
          d="M0 18 Q 180 2 360 18 T 720 18 T 1080 18 T 1440 18"
          fill="none"
          stroke={color}
          strokeWidth="1.4"
        />
        <path
          d="M0 24 Q 180 8 360 24 T 720 24 T 1080 24 T 1440 24"
          fill="none"
          stroke={color}
          strokeWidth="0.9"
          opacity="0.6"
        />
      </svg>
    </div>
  );
}

export function DiamondDivider({ label = "", dark = false }) {
  const lineColor = dark ? "rgba(231, 200, 136, 0.45)" : "rgba(201, 152, 70, 0.55)";
  const iconColor = dark ? "#E7C888" : "#9D7128";
  return (
    <div
      className="ys-diamond-divider"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        margin: "14px auto",
      }}
    >
      <span style={{ width: "42px", height: "1px", background: lineColor }} />
      <span
        style={{
          color: iconColor,
          fontSize: label ? "0.78rem" : "0.72rem",
          letterSpacing: "0.14em",
          fontFamily: label ? "var(--font-devanagari)" : "inherit",
        }}
      >
        {label || "❖"}
      </span>
      <span style={{ width: "42px", height: "1px", background: lineColor }} />
    </div>
  );
}
