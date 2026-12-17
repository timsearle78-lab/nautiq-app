"use client";

import React, { useActionState, useRef, startTransition } from "react";
import { updateNotificationPreferences, triggerNotificationsNow } from "@/app/(app)/settings/actions";
import { useAutoSave } from "@/hooks/use-auto-save";
import AutoSaveStatus from "@/components/ui/auto-save-status";
import { Send } from "lucide-react";

type Prefs = {
  email: string;
  health_summary: "none" | "daily" | "weekly" | "daily_always" | "weekly_always";
  health_summary_day: number;
  overdue_alerts: boolean;
  email_unsubscribed: boolean;
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const inputCls = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";

export function NotificationPreferencesForm({ prefs, userEmail }: { prefs: Prefs | null; userEmail: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const autoSave = useAutoSave(formRef, updateNotificationPreferences);
  const [checkState, checkAction, checkPending] = useActionState(triggerNotificationsNow, {});

  const defaults: Prefs = prefs ?? {
    email: userEmail,
    health_summary: "none",
    health_summary_day: 1,
    overdue_alerts: false,
    email_unsubscribed: false,
  };

  const [healthSummary, setHealthSummary] = React.useState(defaults.health_summary);

  return (
    <div className="space-y-5">
      <form ref={formRef} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Notification email</label>
          <input
            name="email"
            type="email"
            required
            defaultValue={defaults.email}
            className={inputCls}
            placeholder="you@example.com"
          />
          <p className="mt-1 text-xs text-slate-400">Defaults to your account email. Change this to send notifications to a different address.</p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Boat health summary</label>
          <select name="health_summary" value={healthSummary} onChange={e => setHealthSummary(e.target.value as Prefs["health_summary"])} className="select-field">
            <option value="none">Off — no health summary emails</option>
            <option value="daily">Daily — when issues exist</option>
            <option value="daily_always">Daily — always, even when all OK</option>
            <option value="weekly">Weekly — when issues exist</option>
            <option value="weekly_always">Weekly — always, even when all OK</option>
          </select>
          <p className="mt-1 text-xs text-slate-400">Choose whether to receive a summary only when there are issues, or on a fixed schedule regardless.</p>
        </div>

        {(healthSummary === "weekly" || healthSummary === "weekly_always") && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Weekly summary day</label>
            <select name="health_summary_day" defaultValue={String(defaults.health_summary_day)} className="select-field">
              {DAYS.map((d, i) => (
                <option key={i} value={String(i)}>{d}</option>
              ))}
            </select>
          </div>
        )}

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="overdue_alerts"
            defaultChecked={defaults.overdue_alerts}
            className="mt-0.5 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500"
          />
          <div>
            <span className="text-sm font-medium text-slate-700">Overdue maintenance alerts</span>
            <p className="text-xs text-slate-400 mt-0.5">Get an email when a component becomes overdue. Each component is alerted at most once every 7 days.</p>
          </div>
        </label>

        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="email_unsubscribed"
              defaultChecked={defaults.email_unsubscribed}
              className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
            />
            <div>
              <span className="text-sm font-medium text-red-700">Unsubscribe from all emails</span>
              <p className="text-xs text-red-500 mt-0.5">Stop all NautIQ emails including health summaries, overdue alerts, and re-engagement messages. You will still receive essential account emails (password reset, etc.).</p>
            </div>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const ok = await autoSave.flush();
              if (!ok) formRef.current?.reportValidity();
            }}
            disabled={autoSave.status === "saving"}
            className="flex min-h-11 items-center gap-1.5 rounded-xl btn-primary px-6 text-sm font-semibold text-white transition disabled:opacity-60"
          >
            Done
          </button>
          <AutoSaveStatus status={autoSave.status} error={autoSave.error} onRetry={autoSave.retry} />
          {autoSave.status === "idle" && <span className="text-xs text-slate-400">Changes save automatically</span>}
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={async () => {
            // Save any pending changes first so the test uses them
            const ok = await autoSave.flush();
            if (!ok) { formRef.current?.reportValidity(); return; }
            startTransition(() => checkAction());
          }}
          disabled={checkPending}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <Send size={14} />
          {checkPending ? "Sending…" : "Send test email"}
        </button>
        {checkState.error && (
          <span className="text-sm text-red-600">{checkState.error}</span>
        )}
        {checkState.success && (
          <span className="text-sm text-green-600">{checkState.success}</span>
        )}
      </div>
    </div>
  );
}
