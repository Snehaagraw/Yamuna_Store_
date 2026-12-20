import { useLocation } from "react-router-dom";

const WHATSAPP_URL =
  "https://wa.me/918533804168?text=Radhe%20Radhe!%20I%20would%20like%20assistance%20from%20Yamuna%20Store%20Vrindavan.";

function FloatingWhatsApp() {
  const { pathname } = useLocation();

  const shouldHide = /^\/(admin|checkout|cart|login|account|order-success)(\/|$)/.test(
    pathname
  );

  if (shouldHide) return null;

  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp with Yamuna Store Vrindavan"
      title="Chat on WhatsApp (+91 8533804168)"
      className="ys-floating-whatsapp"
      style={{
        position: "fixed",
        right: "20px",
        bottom: "20px",
        zIndex: 900,
        width: "48px",
        height: "48px",
        borderRadius: "50%",
        background: "#128C7E",
        color: "#ffffff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 8px 24px rgba(18, 140, 126, 0.34), 0 0 0 2px rgba(250, 245, 235, 0.9)",
        transition: "transform 0.22s ease, box-shadow 0.22s ease",
      }}
    >
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.7-4.2A8.5 8.5 0 1 1 20.5 11.5Z" />
        <path d="M8.8 8.5c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.6.7c.7 1.2 1.7 2.2 2.9 2.9l.7-.6c.2-.2.4-.2.6-.1l1.7.7c.3.1.4.3.4.5v.5c0 .3 0 .5-.4.7-.4.2-1.1.3-1.7.1-1.1-.3-2.5-1.1-3.8-2.4-1.3-1.3-2.1-2.7-2.4-3.8-.2-.6-.1-1.3.3-1.7Z" />
      </svg>
    </a>
  );
}

export default FloatingWhatsApp;
