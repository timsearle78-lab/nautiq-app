export default function NautiqSpinner({
  size = 48,
  overlay = false,
}: {
  size?: number;
  overlay?: boolean;
}) {
  const thickness = Math.max(3, Math.round(size * 0.07));
  const iconSize = Math.round(size * 0.68);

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
      {/* Logo icon — mix-blend-mode:multiply removes the white background */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          isolation: "isolate",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-icon-dark.png"
          alt=""
          style={{
            width: iconSize,
            height: iconSize,
            mixBlendMode: "multiply",
          }}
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
