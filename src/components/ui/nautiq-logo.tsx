interface NautiqLogoProps {
  size?: number;
  /** dark = on a navy/dark surface */
  dark?: boolean;
  /**
   * variant:
   *  "horizontal" – icon + "NautIQ Maintenance" text to the right (default)
   *  "square"     – icon + text stacked below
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
  let src: string;
  let height: number;

  if (variant === "icon") {
    src = dark ? "/images/logo-icon-dark.png" : "/images/logo-icon.png";
    height = size;
  } else if (variant === "square") {
    src = dark ? "/images/logo-dark-sq.png" : "/images/logo-light-sq.png";
    height = size * 3;
  } else {
    // horizontal
    src = dark ? "/images/logo-dark-h.png" : "/images/logo-light-h.png";
    height = size * 2.4;
  }

  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={src}
        alt="NautIQ Maintenance"
        style={{ height, width: "auto", display: "block" }}
      />
    </span>
  );
}
