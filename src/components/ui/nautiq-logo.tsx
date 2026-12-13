interface NautiqLogoProps {
  size?: number;
  /** dark = on a navy/dark surface: use the dark-background logo */
  dark?: boolean;
  className?: string;
}

export default function NautiqLogo({ size = 20, dark = false, className = "" }: NautiqLogoProps) {
  const height = size * 2.4; // logo images are roughly square icon, scale accordingly
  const src = dark ? "/images/logo-dark.jpg" : "/images/logo-light.jpg";

  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={src}
        alt="NautIQ"
        style={{ height, width: "auto", display: "block" }}
      />
    </span>
  );
}
