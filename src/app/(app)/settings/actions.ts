"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionState = { error?: string; success?: string; savedAt?: number };

export async function updateBoat(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const boatId = formData.get("boat_id") as string;
  const name = (formData.get("name") as string)?.trim();
  const type = (formData.get("type") as string) || null;
  const propulsion = (formData.get("propulsion") as string) || null;
  const hull_design = (formData.get("hull_design") as string) || null;
  const hull_material = (formData.get("hull_material") as string) || null;
  const length_m = formData.get("length_m") ? parseFloat(formData.get("length_m") as string) : null;
  const beam_m = formData.get("beam_m") ? parseFloat(formData.get("beam_m") as string) : null;
  const draft_m = formData.get("draft_m") ? parseFloat(formData.get("draft_m") as string) : null;
  const description = (formData.get("description") as string)?.trim() || null;
  const fuel_consumption_lph = formData.get("fuel_consumption_lph") ? parseFloat(formData.get("fuel_consumption_lph") as string) : null;
  const fuel_tank_litres = formData.get("fuel_tank_litres") ? parseFloat(formData.get("fuel_tank_litres") as string) : null;
  const engine_hours_initial = formData.get("engine_hours_initial") ? parseFloat(formData.get("engine_hours_initial") as string) : null;

  if (!name) return { error: "Boat name is required" };

  const { error } = await supabase
    .from("boats")
    .update({ name, type, propulsion, hull_design, hull_material, length_m, beam_m, draft_m, description, fuel_consumption_lph, fuel_tank_litres, engine_hours_initial })
    .eq("id", boatId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: "Saved" };
}

export async function addBoat(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const name = (formData.get("name") as string)?.trim();
  const type = (formData.get("type") as string) || null;

  if (!name) return { error: "Boat name is required" };

  const { data, error } = await supabase
    .from("boats")
    .insert({ user_id: user.id, name, type })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await supabase.rpc("seed_boat_templates", { p_boat_id: data.id });

  revalidatePath("/settings");
  return { success: `${name} added` };
}

export async function addSystem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const boatId = formData.get("boat_id") as string;
  const name = (formData.get("name") as string)?.trim();

  if (!name) return { error: "System name is required" };

  const { error } = await supabase
    .from("systems")
    .insert({ boat_id: boatId, name, user_id: user.id });

  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: "System added" };
}

export async function deleteSystem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const systemId = formData.get("system_id") as string;

  const { error } = await supabase
    .from("systems")
    .delete()
    .eq("id", systemId);

  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: "Deleted" };
}

export async function updateNotificationPreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  // Notifications always go to the sign-in address, so nobody can point them at someone else's inbox
  const email = user.email;
  if (!email) return { error: "Your account has no email address" };

  const health_summary = (formData.get("health_summary") as string) || "none";
  const health_summary_day = parseInt(formData.get("health_summary_day") as string ?? "1", 10);
  const overdue_alerts = formData.get("overdue_alerts") === "on";
  const email_unsubscribed = formData.get("email_unsubscribed") === "on";

  // Check previous value so we can detect a change and notify admins
  const { data: prev } = await supabase
    .from("user_settings")
    .select("email_unsubscribed")
    .eq("user_id", user.id)
    .single();

  const { error } = await supabase
    .from("user_settings")
    .upsert(
      { user_id: user.id, email, health_summary, health_summary_day, overdue_alerts, email_unsubscribed },
      { onConflict: "user_id" }
    );

  if (error) return { error: error.message };

  revalidatePath("/settings");

  // Notify admins if unsubscribe state changed
  const prevUnsubscribed = prev?.email_unsubscribed ?? false;
  if (email_unsubscribed !== prevUnsubscribed) {
    const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
    if (adminEmails.length > 0 && process.env.RESEND_API_KEY) {
      const action = email_unsubscribed ? "opted out of all emails" : "re-subscribed to emails";
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
        body: JSON.stringify({
          from: "NautIQ <noreply@nautiq.cloud>",
          to: adminEmails,
          subject: `[Unsubscribe] ${user.email} has ${action}`,
          text: `User ${user.email} (${user.id}) has ${action} via Settings > Notifications.`,
        }),
      });
    }
  }

  return { success: "Notification preferences saved", savedAt: Date.now() };
}

export async function updateWhatsNewPreference(hide: boolean): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("user_settings")
    .upsert(
      { user_id: user.id, email: user.email ?? "", hide_whats_new: hide },
      { onConflict: "user_id" }
    );

  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { success: "Saved" };
}

export async function updateComingUpPreference(hide: boolean): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("user_settings")
    .upsert(
      { user_id: user.id, email: user.email ?? "", hide_coming_up: hide },
      { onConflict: "user_id" }
    );

  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/chat");
  return { success: "Saved" };
}

export async function updateGreetingPreference(hide: boolean): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("user_settings")
    .upsert(
      { user_id: user.id, email: user.email ?? "", hide_greeting: hide },
      { onConflict: "user_id" }
    );

  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { success: "Saved" };
}

export async function triggerNotificationsNow(_prev: ActionState): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return { error: "Server configuration missing" };

  const res = await fetch(`${supabaseUrl}/functions/v1/send-notifications`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ target_user_id: user.id, force: true }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    return { error: `Test email failed: ${text}` };
  }

  return { success: "Test email sent — check your inbox (or spam folder)" };
}

export async function deleteBoat(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const boatId = formData.get("boat_id") as string;
  const confirmedName = (formData.get("confirmed_name") as string)?.trim();
  const actualName = (formData.get("boat_name") as string)?.trim();

  if (!confirmedName || confirmedName !== actualName) {
    return { error: "Boat name does not match. Please type the exact boat name to confirm." };
  }

  // Verify ownership before deleting
  const { data: boat } = await supabase
    .from("boats")
    .select("id")
    .eq("id", boatId)
    .eq("user_id", user.id)
    .single();

  if (!boat) return { error: "Boat not found or you do not have permission to delete it." };

  // Use a SECURITY DEFINER RPC to delete the boat and all related data,
  // bypassing per-table RLS restrictions.
  const { error } = await supabase.rpc("delete_boat_cascade", {
    p_boat_id: boatId,
    p_user_id: user.id,
  });
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: `${actualName} deleted` };
}
