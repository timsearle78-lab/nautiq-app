import NautiqSpinner from "@/components/ui/nautiq-spinner";

export default function Loading() {
  return (
    <div className="flex items-center justify-center h-full min-h-[300px]">
      <NautiqSpinner size={96} />
    </div>
  );
}
