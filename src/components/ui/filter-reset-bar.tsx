import Link from "next/link";
import { X } from "lucide-react";

/** "Showing 3 overdue · Show all" bar shown while a status tile filter is active. */
export default function FilterResetBar({ label, resetHref }: { label: string; resetHref: string }) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-[14px] pl-4 pr-1.5"
      style={{ background: "var(--color-navy-700)", minHeight: 52 }}
      role="status"
    >
      <span style={{ fontSize: 14, fontWeight: 700, color: "#FFFFFF" }}>{label}</span>
      <Link
        href={resetHref}
        scroll={false}
        className="tap-target gap-1.5 rounded-xl px-3"
        style={{ background: "var(--color-amber-400)", color: "var(--color-amber-ink)", fontSize: 14, fontWeight: 800 }}
      >
        <X size={16} />
        Show all
      </Link>
    </div>
  );
}
