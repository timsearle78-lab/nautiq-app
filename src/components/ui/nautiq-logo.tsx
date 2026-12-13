interface NautiqLogoProps {
  size?: number;
  /** dark = on a navy/dark surface */
  dark?: boolean;
  /** variant: "horizontal" (icon + text to right) or "square" (icon + text below) */
  variant?: "horizontal" | "square";
  className?: string;
}

export default function NautiqLogo({
  size = 20,
  dark = false,
  variant = "horizontal",
  className = "",
}: NautiqLogoProps) {
  const src =
    variant === "square"
      ? dark
        ? "/images/logo-dark-sq.jpg"
        : "/images/logo-light-sq.jpg"
      : dark
      ? "/images/logo-dark-h.jpg"
      : "/images/logo-light-h.jpg";

  // Horizontal images are ~2.5:1 aspect ratio; square images are ~1:1
  const height = variant === "square" ? size * 3 : size * 2.4;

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
