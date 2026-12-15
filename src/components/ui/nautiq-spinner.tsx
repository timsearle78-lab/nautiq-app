export default function NautiqSpinner({
  size = 72,
  overlay = false,
}: {
  size?: number;
  overlay?: boolean;
}) {
  const thickness = Math.max(4, Math.round(size * 0.07));

  const spinner = (
    <div style={{ position: "relative", width: size, height: size }}>
      {/* Faint amber track */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `${thickness}px solid rgba(251,191,36,0.2)`,
        }}
      />
      {/* Amber spinning arc */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `${thickness}px solid transparent`,
          borderTopColor: "#FBBF24",
          borderRightColor: "#FBBF24",
          animationName: "spin",
          animationDuration: "0.85s",
          animationTimingFunction: "linear",
          animationIterationCount: "infinite",
        }}
      />
      {/* App icon — clipped to circle, matches splash screen */}
      <div
        style={{
          position: "absolute",
          inset: thickness + 2,
          borderRadius: "50%",
          overflow: "hidden",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-512.png"
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    </div>
  );

  if (!overlay) return spinner;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {spinner}
    </div>
  );
}
