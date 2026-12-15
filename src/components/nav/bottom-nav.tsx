"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Wrench, Navigation, Package } from "lucide-react";
import ProfileSheet from "./profile-sheet";
import { useOnlineStatus } from "@/hooks/use-online-status";
import NautiqSpinner from "@/components/ui/nautiq-spinner";

interface Tab {
  href: string;
  label: string;
  icon: React.ReactNode;
  activeIcon?: React.ReactNode;
}


interface BottomNavProps {
  userEmail: string;
  userInitials: string;
  isAdmin?: boolean;
  boats?: { id: string; name: string }[];
  selectedBoatId?: string;
}

export default function BottomNav({ userEmail, userInitials, isAdmin, boats = [], selectedBoatId = "" }: BottomNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isOnline = useOnlineStatus();
  const [profileOpen, setProfileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  // Eagerly prefetch all nav routes so taps feel instant
  useEffect(() => {
    router.prefetch("/chat");
    router.prefetch("/trips");
    router.prefetch("/maintenance");
    router.prefetch("/inventory");
  }, [router]);

  // Clear pending state once pathname catches up
  useEffect(() => {
    if (pendingHref && pathname === pendingHref) setPendingHref(null);
  }, [pathname, pendingHref]);

  const tabs = [
    {
      href: "/chat",
      label: "HOME",
      renderIcon: (active: boolean) => <Home size={22} strokeWidth={active ? 2.5 : 1.75} color={active ? "var(--color-amber-400)" : "var(--color-navy-mute)"} />,
    },
    {
      href: "/trips",
      label: "TRIPS",
      renderIcon: (active: boolean) => <Navigation size={22} strokeWidth={active ? 2.5 : 1.75} color={active ? "var(--color-amber-400)" : "var(--color-navy-mute)"} />,
    },
    {
      href: "/maintenance",
      label: "MAINTAIN",
      renderIcon: (active: boolean) => <Wrench size={22} strokeWidth={active ? 2.5 : 1.75} color={active ? "var(--color-amber-400)" : "var(--color-navy-mute)"} />,
    },
    {
      href: "/inventory",
      label: "INVENTORY",
      renderIcon: (active: boolean) => <Package size={22} strokeWidth={active ? 2.5 : 1.75} color={active ? "var(--color-amber-400)" : "var(--color-navy-mute)"} />,
    },
  ];

  return (
    <>
      {pendingHref && <NautiqSpinner overlay />}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 max-w-[1040px] mx-auto pb-[env(safe-area-inset-bottom)]"
        style={{ background: "var(--color-navy-700)", borderTop: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="flex mx-auto w-full max-w-[1040px]" style={{ height: 60 }}>
          {tabs.map(({ href, label, renderIcon }) => {
            const active = pendingHref
              ? pendingHref === href
              : pathname === href || (href !== "/chat" && pathname.startsWith(href));
            const isHome = href === "/chat";
            const sharedContent = (
              <>
                {renderIcon(active)}
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    color: active ? "var(--color-amber-400)" : "var(--color-navy-mute)",
                    lineHeight: 1,
                  }}
                >
                  {label}
                </span>
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full"
                    style={{ width: 28, height: 2.5, background: "var(--color-amber-400)" }}
                  />
                )}
              </>
            );
            if (isHome) {
              return (
                <button
                  key={href}
                  disabled={!isOnline && pathname === "/chat"}
                  onClick={() => {
                    if (pathname === "/chat") {
                      window.dispatchEvent(new CustomEvent("nautiq:reset-chat"));
                    } else {
                      setPendingHref("/chat");
                      router.push("/chat");
                    }
                  }}
                  className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-opacity active:opacity-70 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  {sharedContent}
                </button>
              );
            }
            if (!isOnline) {
              return (
                <div
                  key={href}
                  className="relative flex flex-1 flex-col items-center justify-center gap-1 opacity-30 cursor-not-allowed select-none"
                >
                  {sharedContent}
                </div>
              );
            }
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                onClick={() => setPendingHref(href)}
                className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-opacity active:opacity-70"
              >
                {sharedContent}
              </Link>
            );
          })}
          {/* Profile avatar tab */}
          <button
            onClick={() => isOnline && setProfileOpen(true)}
            className={`flex flex-1 flex-col items-center justify-center gap-1 transition-opacity ${isOnline ? "active:opacity-70" : "opacity-30 cursor-not-allowed"}`}
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold leading-none"
              style={{ background: "var(--color-amber-400)", color: "var(--color-amber-ink)" }}
            >
              {userInitials}
            </div>
          </button>
        </div>
      </nav>
      {profileOpen && (
        <ProfileSheet
          email={userEmail}
          initials={userInitials}
          isAdmin={isAdmin}
          boats={boats}
          selectedBoatId={selectedBoatId}
          onClose={() => setProfileOpen(false)}
          onNavigate={(href) => { setPendingHref(href); router.push(href); }}
        />
      )}
    </>
  );
}
