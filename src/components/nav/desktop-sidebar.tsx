"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Navigation, Wrench, Package, DollarSign, Activity, HelpCircle, Zap, ChevronDown, Pencil } from "lucide-react";
import NautiqLogo from "@/components/ui/nautiq-logo";
import ProfileSheet from "./profile-sheet";
import { selectBoat } from "@/app/(app)/actions";
import { useOnlineStatus } from "@/hooks/use-online-status";

interface DesktopSidebarProps {
  userEmail: string;
  userInitials: string;
  isAdmin?: boolean;
  boats: { id: string; name: string; image_url?: string | null }[];
  selectedBoatId: string;
  /** Boats this user owns, so the pencil only shows where they can edit the boat. */
  editableBoatIds?: string[];
}

const MAIN = [
  { href: "/chat", label: "Home", Icon: Home },
  { href: "/trips", label: "Trips", Icon: Navigation },
  { href: "/maintenance", label: "Maintain", Icon: Wrench },
  { href: "/inventory", label: "Inventory", Icon: Package },
];
const MORE = [
  { href: "/costs", label: "Costs", Icon: DollarSign },
  { href: "/health", label: "Health", Icon: Activity },
  { href: "/help", label: "Help", Icon: HelpCircle },
];

/**
 * Navy side navigation shown only on wide screens (lg, 1024px and up).
 * Phones keep the header + bottom tab bar; this component is hidden there.
 */
export default function DesktopSidebar({ userEmail, userInitials, isAdmin, boats, selectedBoatId, editableBoatIds = [] }: DesktopSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isOnline = useOnlineStatus();
  const [profileOpen, setProfileOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const activeBoat = boats.find((b) => b.id === selectedBoatId) ?? boats[0];

  // Clear the switching state once the new boat's page has loaded.
  const [lastBoatId, setLastBoatId] = useState(selectedBoatId);
  if (lastBoatId !== selectedBoatId) {
    setLastBoatId(selectedBoatId);
    setSwitching(false);
  }

  function isActive(href: string) {
    return pathname === href || (href !== "/chat" && pathname.startsWith(href + "/")) || (href === "/chat" && pathname === "/");
  }

  function renderItem({ href, label, Icon }: { href: string; label: string; Icon: typeof Home }) {
    const active = isActive(href);
    const cls =
      "sidebar-link flex items-center gap-3 rounded-xl px-3 font-bold transition-colors" +
      (active ? " is-active" : "") +
      (!isOnline && href !== "/chat" ? " pointer-events-none opacity-40" : "");
    if (href === "/chat" && pathname === "/chat") {
      return (
        <button key={href} type="button" className={cls + " w-full text-left"} onClick={() => window.dispatchEvent(new CustomEvent("nautiq:reset-chat"))}>
          <Icon size={20} strokeWidth={active ? 2.5 : 2} />
          {label}
        </button>
      );
    }
    return (
      <Link key={href} href={href} prefetch className={cls} aria-current={active ? "page" : undefined}>
        <Icon size={20} strokeWidth={active ? 2.5 : 2} />
        {label}
      </Link>
    );
  }

  return (
    <>
      <aside
        className="hidden lg:flex flex-col shrink-0 h-full overflow-y-auto"
        style={{ width: 232, background: "var(--color-navy-700)", borderRight: "1px solid rgba(255,255,255,0.08)", padding: "18px 14px" }}
        aria-label="Main navigation"
      >
        <Link href="/chat" className="mb-5 ml-1.5 block" aria-label="NautIQ home">
          <NautiqLogo size={44} tight />
        </Link>

        {/* Boat picker */}
        {activeBoat && (
          <div className="mb-5 flex items-center gap-1">
          <form ref={formRef} action={selectBoat} className="relative flex-1 min-w-0">
            <input type="hidden" name="return_to" value={pathname} />
            <label className="sr-only" htmlFor="sidebar-boat">Boat</label>
            {/* Boat avatar: the boat photo, or its first letter when there is no photo */}
            <span
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center overflow-hidden rounded-full"
              style={{ background: "var(--color-navy-600, #0D4A73)", border: "1.5px solid rgba(255,199,48,0.6)" }}
              aria-hidden="true"
            >
              {activeBoat.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeBoat.image_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm font-extrabold" style={{ color: "var(--color-amber-400)" }}>
                  {activeBoat.name.trim().charAt(0).toUpperCase()}
                </span>
              )}
            </span>
            <select
              id="sidebar-boat"
              name="boat_id"
              value={activeBoat.id}
              disabled={boats.length < 2 || switching}
              onChange={() => { setSwitching(true); formRef.current?.requestSubmit(); }}
              className={`sidebar-boat w-full appearance-none truncate rounded-xl pl-12 ${boats.length > 1 ? "pr-8" : "pr-3"} font-bold text-white outline-none disabled:cursor-default`}
              style={{ height: 48, background: "var(--color-navy-800, #08304D)", border: "1px solid var(--color-navy-600, #0D4A73)", fontSize: 14 }}
            >
              {boats.map((b) => <option key={b.id} value={b.id} style={{ color: "#0B2942" }}>{b.name}</option>)}
            </select>
            {boats.length > 1 && (
              <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--color-navy-mute)" }} />
            )}
          </form>
          {editableBoatIds.includes(activeBoat.id) && (
            <Link
              href={`/settings?edit=${activeBoat.id}`}
              className="sidebar-link flex h-12 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ color: "rgba(255,255,255,0.7)" }}
              aria-label={`Edit ${activeBoat.name}`}
              title="Edit boat"
            >
              <Pencil size={16} />
            </Link>
          )}
          </div>
        )}

        <nav className="flex flex-col gap-1">
          {MAIN.map(renderItem)}
          <div className="my-3 mx-1 h-px" style={{ background: "rgba(255,255,255,0.08)" }} />
          {MORE.map(renderItem)}
        </nav>

        <button
          type="button"
          disabled={!isOnline}
          onClick={() => window.dispatchEvent(new CustomEvent("nautiq:open-chat-actions"))}
          className="mt-5 flex items-center justify-center gap-2 rounded-xl font-extrabold transition disabled:opacity-40"
          style={{ height: 44, background: "var(--color-amber-400)", color: "var(--color-amber-ink)", fontSize: 14 }}
        >
          <Zap size={16} />
          Quick actions
        </button>
        <p className="mt-2 text-center text-[11px] font-semibold" style={{ color: "var(--color-navy-mute)" }}>
          Keys: <kbd className="font-bold text-white">T</kbd> trip · <kbd className="font-bold text-white">M</kbd> maintenance · <kbd className="font-bold text-white">/</kbd> ask
        </p>

        <button
          type="button"
          onClick={() => isOnline && setProfileOpen(true)}
          className="sidebar-link mt-auto flex items-center gap-2.5 rounded-xl px-1.5 py-2 text-left"
          aria-label="Profile and settings"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold"
            style={{ background: "var(--color-amber-400)", color: "var(--color-amber-ink)" }}
          >
            {userInitials}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-white">{userEmail}</span>
            <span className="block text-xs" style={{ color: "var(--color-navy-mute)" }}>Profile · Settings</span>
          </span>
        </button>
      </aside>
      {profileOpen && (
        <ProfileSheet
          email={userEmail}
          initials={userInitials}
          isAdmin={isAdmin}
          boats={boats}
          selectedBoatId={selectedBoatId}
          onClose={() => setProfileOpen(false)}
          onNavigate={(href) => router.push(href)}
        />
      )}
    </>
  );
}
