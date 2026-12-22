interface NautiqLogoProps {
  size?: number;
  dark?: boolean;
  /**
   * variant:
   *  "horizontal" – full logo with text (default)
   *  "square"     – same as horizontal (kept for compatibility)
   *  "icon"       – mark only, no text
   */
  variant?: "horizontal" | "square" | "icon";
  /** Use the version without the navy padding, so `size` is the visible height */
  tight?: boolean;
  className?: string;
}

export default function NautiqLogo({
  size = 20,
  variant = "horizontal",
  tight = false,
  className = "",
}: NautiqLogoProps) {
  if (variant === "icon") {
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        <img
          src="/images/logo-mark-ui.png"
          alt="NautIQ"
          style={{ height: size, width: size, display: "block" }}
        />
      </span>
    );
  }

  if (tight) {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img
          // Sharp at the sizes used (header 40px, sidebar 44px): each screen
          // density gets a file made for it, so the browser never shrinks a big one.
          src="/images/logo-h-tight-44.png"
          srcSet="/images/logo-h-tight-44.png 1x, /images/logo-h-tight-88.png 2x, /images/logo-h-tight-132.png 3x"
          alt="NautIQ"
          style={{ height: size, width: "auto", display: "block" }}
        />
      </span>
    );
  }

  // Horizontal / square — logo-h.png aspect is ~800:450 ≈ 16:9
  const logoHeight = Math.round(size * 1.4);
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src="/images/logo-h-sm.png"
        alt="NautIQ"
        style={{ height: logoHeight, width: "auto", display: "block" }}
      />
    </span>
  );
}
