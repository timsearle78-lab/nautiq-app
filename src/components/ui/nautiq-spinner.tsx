import NautiqLogo from "@/components/ui/nautiq-logo";

export default function NautiqSpinner({
  size = 48,
  overlay = false,
}: {
  size?: number;
  overlay?: boolean;
}) {
  const spinner = (
    <div className="flex flex-col items-center justify-center gap-3">
      <div
        className="rounded-full flex items-center justify-center animate-spin"
        style={{
          width: size,
          height: size,
          background: "#0B2942",
          animationDuration: "1s",
        }}
      >
        <NautiqLogo size={Math.round(size * 0.75)} variant="icon" dark />
      </div>
    </div>
  );

  if (!overlay) return spinner;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm">
      {spinner}
    </div>
  );
}
