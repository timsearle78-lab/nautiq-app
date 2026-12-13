import Link from "next/link";
import NautiqLogo from "@/components/ui/nautiq-logo";

export default function SubscribeSuccessPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: "#EEF1F5" }}>
      <div className="w-full max-w-sm text-center space-y-5">
        {/* Logo */}
        <div className="flex justify-center">
          <NautiqLogo size={22} variant="square" />
        </div>

        <div className="space-y-2">
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "#0B2942", letterSpacing: "-0.02em" }}>
            You&apos;re all set!
          </h1>
          <p style={{ fontSize: 14, color: "#64748B", lineHeight: 1.6 }}>
            Welcome aboard. Your NautIQ subscription is now active — start logging trips and tracking your boat.
          </p>
        </div>

        <Link
          href="/"
          className="inline-block w-full rounded-xl btn-primary px-4 py-3 text-sm font-semibold text-white text-center"
        >
          Go to my boat
        </Link>
      </div>
    </main>
  );
}
