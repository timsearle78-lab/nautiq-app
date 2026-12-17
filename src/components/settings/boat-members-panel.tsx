"use client";

import { useState } from "react";
import SwipeRow from "@/components/ui/swipe-row";
import { DeleteRowButton } from "@/components/ui/row-actions";

type Member = { id: string; user_id: string; email: string; joined_at: string; role?: "owner" | "co-owner" };

interface Props {
  boatId: string;
  boatName: string;
  isOwner: boolean;
}

export function BoatMembersPanel({ boatId, boatName, isOwner }: Props) {
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteExpiry, setInviteExpiry] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);

  async function loadMembers() {
    setLoading(true);
    const res = await fetch(`/api/boats/${boatId}/members`);
    if (res.ok) setMembers(await res.json());
    setLoading(false);
  }

  function toggle() {
    if (!open) loadMembers();
    setOpen((v) => !v);
  }

  async function generateInvite() {
    setGenerating(true);
    const res = await fetch(`/api/boats/${boatId}/invite`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setInviteCode(data.code);
      setInviteExpiry(data.expires_at);
    }
    setGenerating(false);
  }

  async function removeMember(memberId: string) {
    setMemberError(null);
    const res = await fetch(`/api/boats/${boatId}/members?memberId=${memberId}`, { method: "DELETE" });
    if (!res.ok) {
      setMemberError("Failed to remove member. Please try again.");
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
  }

  async function revokeInvite() {
    setMemberError(null);
    const res = await fetch(`/api/boats/${boatId}/invite`, { method: "DELETE" });
    if (!res.ok) {
      setMemberError("Failed to revoke invite. Please try again.");
      return;
    }
    setInviteCode(null);
    setInviteExpiry(null);
  }

  function copyLink() {
    if (!inviteCode) return;
    const url = `${window.location.origin}/invite/${inviteCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const inviteUrl = inviteCode ? `${typeof window !== "undefined" ? window.location.origin : ""}/invite/${inviteCode}` : null;
  const expiryLabel = inviteExpiry ? new Date(inviteExpiry).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null;

  return (
    <div className="border-t border-slate-100 pt-4">
      <button
        onClick={toggle}
        className="flex items-center justify-between w-full text-left"
      >
        <div>
          <p className="text-sm font-semibold text-slate-700">Co-owners</p>
          <p className="text-xs text-slate-400 mt-0.5">Share access to this boat with others</p>
        </div>
        <svg
          className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {memberError && (
            <p className="text-xs text-red-500">{memberError}</p>
          )}
          {/* Member list */}
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : members.length === 0 ? (
            <p className="text-xs text-slate-400">No co-owners yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {members.map((m) => (
                <li key={m.id}>
                <SwipeRow canEdit={false} canDelete={isOwner && m.role !== "owner"} className="rounded-xl">
                <div className="flex items-center justify-between gap-2 py-1 pl-3 pr-1 rounded-xl bg-slate-50 border border-slate-100" style={{ minHeight: 52 }}>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-slate-700">{m.email}</p>
                      {m.role === "owner" && (
                        <span className="text-[10px] font-semibold text-ocean-600 bg-ocean-50 border border-ocean-100 rounded-full px-1.5 py-0.5 leading-none">Owner</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {m.role === "owner" ? `Since ${new Date(m.joined_at).toLocaleDateString()}` : `Joined ${new Date(m.joined_at).toLocaleDateString()}`}
                    </p>
                  </div>
                  {isOwner && m.role !== "owner" && (
                    <DeleteRowButton
                      label={`Remove ${m.email}`}
                      confirmText="Remove?"
                      onConfirm={() => removeMember(m.id)}
                    />
                  )}
                </div>
                </SwipeRow>
                </li>
              ))}
            </ul>
          )}

          {/* Invite link section */}
          {isOwner && (
            <div className="rounded-xl bg-ocean-50 border border-ocean-100 p-3 space-y-2">
              {inviteCode ? (
                <>
                  <p className="text-xs font-semibold text-ocean-900">Invite link</p>
                  <p className="text-xs text-ocean-600 break-all font-mono">{inviteUrl}</p>
                  <p className="text-xs text-ocean-400">Expires {expiryLabel}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={copyLink}
                      className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-ocean-600 text-white hover:bg-ocean-700"
                    >
                      {copied ? "Copied!" : "Copy link"}
                    </button>
                    <button
                      onClick={revokeInvite}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50"
                    >
                      Revoke
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-ocean-700">Generate a link to share with a co-owner. It expires after 7 days and can only be used once.</p>
                  <button
                    onClick={generateInvite}
                    disabled={generating}
                    className="w-full py-1.5 rounded-lg text-xs font-semibold bg-ocean-600 text-white hover:bg-ocean-700 disabled:opacity-50"
                  >
                    {generating ? "Generating…" : `Generate invite link for ${boatName}`}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
