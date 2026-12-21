/* eslint-disable @next/next/no-img-element */

/**
 * NautIQ FirstMate (the AI assistant) icon: sailboat in a circle on navy.
 * Picks the smallest source image that stays sharp on high-density screens.
 */
export default function FirstMateIcon({ size = 28, className = "" }: { size?: number; className?: string }) {
  const src = size <= 32 ? "/images/firstmate-64.png" : size <= 64 ? "/images/firstmate-128.png" : "/images/firstmate-256.png";
  return (
    <img
      src={src}
      alt="NautIQ FirstMate"
      width={size}
      height={size}
      className={`rounded-full flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
