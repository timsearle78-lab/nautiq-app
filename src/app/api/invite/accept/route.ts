import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { code } = await req.json();
  if (!code) return Response.json({ error: "code required" }, { status: 400 });

  // Invites are only readable by their boat's owner, so look the code up with
  // the service role. The exact code is the secret that grants access.
  const admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  if (typeof code !== "string") return Response.json({ error: "Invalid invite code" }, { status: 400 });
  const { data: invite, error } = await admin
    .from("boat_invites")
    .select("id, boat_id, used_at, expires_at, created_by")
    .eq("code", code)
    .maybeSingle();

  if (error || !invite) return Response.json({ error: "Invalid invite code" }, { status: 404 });
  if (invite.used_at) return Response.json({ error: "This invite has already been used" }, { status: 409 });
  if (new Date(invite.expires_at) < new Date()) return Response.json({ error: "This invite has expired" }, { status: 410 });

  // Don't let the boat owner join their own boat as a member
  const { data: boat } = await admin.from("boats").select("user_id").eq("id", invite.boat_id).single();
  if (boat?.user_id === user.id) return Response.json({ error: "You already own this boat" }, { status: 409 });

  // Check not already a member
  const { data: existing } = await supabase
    .from("boat_members")
    .select("id")
    .eq("boat_id", invite.boat_id)
    .eq("user_id", user.id)
    .single();

  if (!existing) {
    // Claim the invite first so one code can't be redeemed twice at once
    const { data: claimed } = await admin
      .from("boat_invites")
      .update({ used_at: new Date().toISOString(), used_by: user.id })
      .eq("id", invite.id)
      .is("used_at", null)
      .select("id");
    if (!claimed?.length) return Response.json({ error: "This invite has already been used" }, { status: 409 });

    // Service role bypasses RLS — the claimed invite above is the auth gate
    const { error: insertErr } = await admin.from("boat_members").insert({
      boat_id: invite.boat_id,
      user_id: user.id,
      invited_by: invite.created_by,
    });
    if (insertErr) return Response.json({ error: insertErr.message }, { status: 500 });
  }

  return Response.json({ success: true });
}
