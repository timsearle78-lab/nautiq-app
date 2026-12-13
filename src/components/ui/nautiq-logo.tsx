interface NautiqLogoProps {
  size?: number;
  /** dark = on a navy/dark surface → white "Naut" text */
  dark?: boolean;
  /**
   * variant:
   *  "horizontal" – icon + "NautIQ" text to the right (default)
   *  "square"     – same as horizontal (kept for compatibility)
   *  "icon"       – compass icon only, no text
   */
  variant?: "horizontal" | "square" | "icon";
  className?: string;
}

const FONT = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

export default function NautiqLogo({
  size = 20,
  dark = false,
  variant = "horizontal",
  className = "",
}: NautiqLogoProps) {
  // logo-icon.png is a light-coloured compass — good on dark surfaces
  // on light surfaces we invert it to navy via CSS filter
  const iconFilter = dark ? "none" : "invert(1) sepia(1) saturate(2) hue-rotate(185deg) brightness(0.25)";
  const nautColor = dark ? "#FFFFFF" : "#0B1A2B";
  const iqColor = "#FFC730";
  const fontSize = Math.round(size * 1.15);

  if (variant === "icon") {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img
          src="/images/logo-icon.png"
          alt="NautIQ"
          style={{ height: size, width: size, display: "block", filter: iconFilter }}
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${className}`} style={{ gap: Math.round(size * 0.35) }}>
      <img
        src="/images/logo-icon.png"
        alt=""
        aria-hidden="true"
        style={{ height: size, width: size, display: "block", flexShrink: 0, filter: iconFilter }}
      />
      <span
        style={{
          fontFamily: FONT,
          fontSize,
          fontWeight: 800,
          letterSpacing: "-0.03em",
          lineHeight: 1,
          display: "flex",
          alignItems: "baseline",
        }}
      >
        <span style={{ color: nautColor }}>Naut</span>
        <span style={{ color: iqColor }}>IQ</span>
      </span>
    </span>
  );
}
