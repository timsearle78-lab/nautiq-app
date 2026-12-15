import NautiqSpinner from "@/components/ui/nautiq-spinner";

export default function Loading() {
  return (
    <div className="flex h-full min-h-[50dvh] items-center justify-center" style={{ background: "#F4F7FA" }}>
      <NautiqSpinner size={64} />
    </div>
  );
}
