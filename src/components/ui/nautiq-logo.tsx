interface NautiqLogoProps {
  size?: number;
  /** kept for API compat — logo always renders on navy bg regardless */
  dark?: boolean;
  /**
   * variant:
   *  "horizontal" – full logo with text (default)
   *  "square"     – same as horizontal (kept for compatibility)
   *  "icon"       – mark only, no text
   */
  variant?: "horizontal" | "square" | "icon";
  className?: string;
}

const NAVY = "#0B1A2B";

export default function NautiqLogo({
  size = 20,
  variant = "horizontal",
  className = "",
}: NautiqLogoProps) {
  if (variant === "icon") {
    // Mark only — always on navy circle
    const pad = Math.round(size * 0.15);
    return (
      <span
        className={`inline-flex items-center justify-center ${className}`}
        style={{
          background: NAVY,
          borderRadius: "50%",
          padding: pad,
          width: size + pad * 2,
          height: size + pad * 2,
          flexShrink: 0,
        }}
      >
        <img
          src="/images/logo-mark.png"
          alt="NautIQ"
          style={{ height: size, width: size, display: "block" }}
        />
      </span>
    );
  }

  // Horizontal / square — full logo image, always on navy background
  // logo-h.png is ~800x450 (16:9 ish), so height drives width
  const logoHeight = Math.round(size * 1.4);
  const pad = Math.round(size * 0.3);
  return (
    <span
      className={`inline-flex items-center justify-center ${className}`}
      style={{
        background: NAVY,
        borderRadius: Math.round(size * 0.25),
        paddingInline: pad,
        paddingBlock: Math.round(pad * 0.6),
        flexShrink: 0,
      }}
    >
      <img
        src="/images/logo-h.png"
        alt="NautIQ"
        style={{ height: logoHeight, width: "auto", display: "block" }}
      />
    </span>
  );
}
