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

export default function NautiqLogo({
  size = 20,
  dark = false,
  variant = "horizontal",
  className = "",
}: NautiqLogoProps) {
  const iconSrc = dark ? "/images/logo-icon-dark.png" : "/images/logo-icon.png";
  const nautColor = dark ? "#FFFFFF" : "#0B1A2B";
  const iqColor = "#FFC730";
  const fontSize = Math.round(size * 1.1);

  if (variant === "icon") {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img src={iconSrc} alt="NautIQ" style={{ height: size, width: size, display: "block" }} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img src={iconSrc} alt="" aria-hidden="true" style={{ height: size, width: size, display: "block", flexShrink: 0 }} />
      <span
        style={{
          fontSize,
          fontWeight: 700,
          letterSpacing: "-0.02em",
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
