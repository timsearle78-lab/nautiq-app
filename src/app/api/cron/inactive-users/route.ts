import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

const INACTIVE_DAYS = 14;

async function sendResend(payload: object) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

const EMAIL_FONT = `@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');`;
const EMAIL_BODY_FONT = `font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;`;

function inactiveEmail(userEmail: string, daysSince: number): string {
  const sentStr = new Date().toLocaleString("en-NZ", { timeZone: "Pacific/Auckland", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>We miss you on NautIQ</title>
  <style>${EMAIL_FONT}</style>
</head>
<body style="margin:0;padding:0;background:#EEF1F5;${EMAIL_BODY_FONT}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1F5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(11,41,66,0.10);">

        <!-- Header -->
        <tr>
          <td style="background:#0B2942;padding:24px 32px;text-align:center;">
            <img src="https://app.nautiq.cloud/images/logo-email-h.png" alt="NautIQ" style="height:56px;width:auto;display:block;margin:0 auto;" />
            <p style="color:#FFFFFF;font-size:16px;font-weight:700;margin:14px 0 4px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">NautIQ — We Miss You</p>
            <p style="color:rgba(159,186,206,0.75);font-size:12px;margin:0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">${sentStr}</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 16px;font-size:16px;color:#0F2335;font-weight:600;${EMAIL_BODY_FONT}">Hey there — we miss you on board! 👋</p>

            <p style="margin:0 0 16px;font-size:15px;color:#475569;line-height:1.6;${EMAIL_BODY_FONT}">
              It's been about <strong>${daysSince} days</strong> since we've seen any activity on your NautIQ account. We just wanted to check in and make sure everything is OK.
            </p>

            <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;${EMAIL_BODY_FONT}">
              Your free early-adopter subscription is active — but to keep it going, we do need to see you using the app. <strong>If we don't see any activity in the next few weeks, we may need to free up your subscription for another boatie on the waitlist.</strong>
            </p>

            <!-- CTA -->
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
              <tr>
                <td style="border-radius:12px;overflow:hidden;">
                  <a href="https://app.nautiq.cloud" style="display:inline-block;background:linear-gradient(135deg,#15A0D6,#0B7EB8);padding:13px 32px;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:12px;${EMAIL_BODY_FONT}box-shadow:0 4px 12px rgba(11,126,184,0.28);">
                    Open NautIQ →
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 12px;font-size:15px;color:#475569;line-height:1.6;${EMAIL_BODY_FONT}">
              We'd love to hear from you. Once you're back in the app you can share feedback in two quick ways:
            </p>
            <ul style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#475569;line-height:1.8;">
              <li><strong>Tell the assistant</strong> — just type or say what's on your mind on the Home screen.</li>
              <li><strong>Profile menu</strong> — tap your profile icon (top right) and choose <strong>Share feedback</strong> to rate us and leave a comment.</li>
            </ul>

            <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;${EMAIL_BODY_FONT}">
              Your feedback goes directly to the NautIQ team and genuinely shapes what we build next.
            </p>

            <p style="margin:0;font-size:15px;color:#475569;${EMAIL_BODY_FONT}">
              See you on the water,<br />
              <strong style="color:#0F2335;">The NautIQ Team</strong>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#F8FAFC;border-top:1px solid #EEF1F5;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#8593A0;line-height:1.5;${EMAIL_BODY_FONT}">
              You're receiving this because you signed up for early access to NautIQ.<br />
              NautIQ · <a href="https://app.nautiq.cloud" style="color:#8593A0;text-decoration:none;">app.nautiq.cloud</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function GET(req: Request) {
  // Secured with a shared secret set as CRON_SECRET env var
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - INACTIVE_DAYS);

  // Get all users with any audit activity in the last 14 days
  const { data: recentActivity } = await adminClient
    .from("audit_events")
    .select("user_id")
    .gte("created_at", cutoff.toISOString());

  const activeUserIds = new Set((recentActivity ?? []).map((r: { user_id: string }) => r.user_id));

  // Get all auth users
  const { data: { users: authUsers }, error: usersError } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
  if (usersError) {
    return NextResponse.json({ error: usersError.message }, { status: 500 });
  }

  // Filter to users who have not been active in 14 days
  // and whose account is at least 14 days old (give new users a grace period)
  const inactiveUsers = authUsers.filter((u) => {
    if (activeUserIds.has(u.id)) return false;
    const created = new Date(u.created_at);
    return created < cutoff;
  });

  if (inactiveUsers.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, message: "No inactive users found" });
  }

  // Filter out users who have unsubscribed from all emails
  const userIds = inactiveUsers.map((u) => u.id);
  const { data: unsubscribedRows } = await adminClient
    .from("user_settings")
    .select("user_id")
    .in("user_id", userIds)
    .eq("email_unsubscribed", true);
  const unsubscribedIds = new Set((unsubscribedRows ?? []).map((r: { user_id: string }) => r.user_id));
  const eligibleUsers = inactiveUsers.filter((u) => !unsubscribedIds.has(u.id));

  if (eligibleUsers.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, message: "No eligible users (all inactive users have unsubscribed)" });
  }

  // For each eligible user, calculate days since last audit event
  const { data: lastActivity } = await adminClient
    .from("audit_events")
    .select("user_id, created_at")
    .in("user_id", eligibleUsers.map((u) => u.id))
    .order("created_at", { ascending: false });

  const lastSeenMap = new Map<string, Date>();
  for (const row of lastActivity ?? []) {
    if (!lastSeenMap.has(row.user_id)) {
      lastSeenMap.set(row.user_id, new Date(row.created_at));
    }
  }

  let sent = 0;
  const results: { email: string; status: string }[] = [];

  for (const user of eligibleUsers) {
    const email = user.email;
    if (!email) continue;

    const lastSeen = lastSeenMap.get(user.id);
    const reference = lastSeen ?? new Date(user.created_at);
    const daysSince = Math.floor((Date.now() - reference.getTime()) / (1000 * 60 * 60 * 24));

    const ok = await sendResend({
      from: "NautIQ <noreply@nautiq.cloud>",
      to: email,
      bcc: ADMIN_EMAILS.length > 0 ? ADMIN_EMAILS : undefined,
      subject: "We miss you on NautIQ — quick check-in 👋",
      html: inactiveEmail(email, daysSince),
    });

    results.push({ email, status: ok ? "sent" : "failed" });
    if (ok) sent++;
  }

  return NextResponse.json({ ok: true, sent, total: inactiveUsers.length, results });
}
