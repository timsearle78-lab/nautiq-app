"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NautiqLogo from "@/components/ui/nautiq-logo";

export default function LoginForm({ emailConfirmed = false }: { emailConfirmed?: boolean }) {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");

  // Clear the one-time confirmed cookie after it's been shown
  useEffect(() => {
    if (emailConfirmed) {
      fetch("/api/auth/clear-confirmed-cookie", { method: "POST" }).catch(() => {});
    }
  }, [emailConfirmed]);
  const [password, setPassword] = useState("");
  const [staySignedIn, setStaySignedIn] = useState(true);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      // Tell middleware whether to persist auth cookies across browser sessions
      await fetch("/api/auth/remember", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persist: staySignedIn }),
      });
      setStatus("Signed in successfully.");
      const next = searchParams.get("next");
      // Keep the #fragment: NautIQ-Race sends its race there (/trips/import-race#r=…).
      window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next + window.location.hash : "/chat";
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  }

  const isError = status && status !== "Signed in successfully.";

  const inputStyle = {
    borderRadius: 11,
    border: "1.5px solid #E0E6EC",
    background: "#FFFFFF",
    padding: "13px 15px",
    fontSize: 14.5,
    color: "var(--color-navy-700)",
    width: "100%",
    outline: "none",
  } as const;

  const focusHandlers = {
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
      e.target.style.borderColor = "var(--color-ocean-600)";
      e.target.style.boxShadow = "0 0 0 4px rgba(11,126,184,.14)";
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
      e.target.style.borderColor = "#E0E6EC";
      e.target.style.boxShadow = "none";
    },
  };

  return (
    <div
      className="min-h-screen flex flex-col md:items-center md:justify-center md:px-4 md:py-10"
      style={{ background: "#EEF1F5" }}
    >
      {/* Card: full-screen stack on mobile, rounded side-by-side on desktop */}
      <div className="w-full md:max-w-4xl flex flex-col md:grid md:grid-cols-2 md:rounded-3xl md:overflow-hidden md:shadow-2xl">

        {/* Navy branding panel */}
        <div
          className="flex flex-col gap-4 px-6 py-8 md:p-10 text-white md:justify-between"
          style={{
            background: "#0B2942",
          }}
        >
          <div>
            <NautiqLogo size={60} dark />
            <h1
              className="mt-5 leading-tight"
              style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", color: "#FFFFFF" }}
            >
              Predictive maintenance for real boat ownership.
            </h1>
            <p className="mt-3 leading-6" style={{ fontSize: 14, color: "rgba(159,186,206,0.85)" }}>
              Track trips, maintenance, inventory, and engine hours in one place.
              Stay ahead of service needs instead of reacting late.
            </p>
          </div>
          <div
            className="hidden md:block p-4"
            style={{
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,.1)",
              background: "rgba(255,255,255,.05)",
              color: "rgba(159,186,206,0.7)",
              fontSize: 13,
            }}
          >
            Keep your boat ready, your records clean, and your maintenance forecast visible.
          </div>
        </div>

        {/* White form panel */}
        <div className="flex-1 px-6 py-8 md:p-10" style={{ background: "#FFFFFF" }}>
          <div className="mx-auto max-w-sm">
            {emailConfirmed && (
              <div
                className="mb-5 px-4 py-3 flex items-start gap-3"
                style={{
                  borderRadius: 11,
                  border: "1px solid #B8E2C8",
                  background: "#E7F6EE",
                  color: "var(--color-status-healthy-fg)",
                  fontSize: 13,
                }}
              >
                <span style={{ fontSize: 16, lineHeight: 1.4 }}>✓</span>
                <div>
                  <p style={{ fontWeight: 600 }}>Email confirmed!</p>
                  <p style={{ marginTop: 2, opacity: 0.85 }}>Your account is ready. Sign in below to get started.</p>
                </div>
              </div>
            )}
            <h2 style={{ fontSize: 20, fontWeight: 600, color: "var(--color-navy-700)" }}>Sign in</h2>
            <p className="mt-2" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
              Access your boat and maintenance planner.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block"
                  style={{ fontSize: 13, fontWeight: 600, color: "var(--color-navy-700)" }}
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={inputStyle}
                  {...focusHandlers}
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    style={{ fontSize: 13, fontWeight: 600, color: "var(--color-navy-700)" }}
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    style={{ fontSize: 13, color: "var(--color-navy-mute)" }}
                    className="hover:text-ocean-600 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={inputStyle}
                  {...focusHandlers}
                  placeholder="Enter your password"
                  required
                />
              </div>

              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={staySignedIn}
                    onChange={(e) => setStaySignedIn(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 rounded-full bg-slate-200 peer-checked:bg-ocean-500 transition-colors" />
                  <div className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
                </div>
                <span style={{ fontSize: 13, color: "var(--color-navy-700)", fontWeight: 500 }}>Stay signed in on this device</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl btn-primary px-6 py-3.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>

              {status ? (
                <div
                  className="px-4 py-3"
                  style={{
                    borderRadius: 11,
                    border: `1px solid ${isError ? "#F3C4C4" : "#B8E2C8"}`,
                    background: isError ? "#FDEBEB" : "#E7F6EE",
                    color: isError ? "var(--color-status-critical-fg)" : "var(--color-status-healthy-fg)",
                    fontSize: 13,
                  }}
                >
                  {status}
                </div>
              ) : null}
            </form>

            <p className="mt-6" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
              New to NautIQ?{" "}
              <Link
                href="/signup"
                style={{ fontWeight: 600, color: "var(--color-ocean-600)" }}
                className="hover:underline"
              >
                Create an account
              </Link>
            </p>

            <p className="mt-4" style={{ fontSize: 12, color: "var(--color-navy-mute)" }}>
              By signing in you agree to our{" "}
              <Link href="/legal/terms" style={{ color: "var(--color-ocean-600)" }} className="hover:underline">Terms of Service</Link>
              {" "}and{" "}
              <Link href="/legal/privacy" style={{ color: "var(--color-ocean-600)" }} className="hover:underline">Privacy Policy</Link>.
            </p>
          </div>
        </div>
      </div>

      {process.env.NEXT_PUBLIC_BUILD_TIME && (
        <p className="mt-4 text-xs hidden md:block" style={{ color: "var(--color-navy-mute)" }}>
          v{new Date(process.env.NEXT_PUBLIC_BUILD_TIME).toLocaleString(undefined, {
            year: "numeric", month: "short", day: "numeric",
            hour: "2-digit", minute: "2-digit",
          })}
        </p>
      )}
    </div>
  );
}
