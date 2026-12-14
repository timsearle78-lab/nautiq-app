import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !ADMIN_EMAILS.includes(user.email ?? "")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ADMIN_EMAILS.length === 0) {
    return NextResponse.json({ error: "No ADMIN_EMAILS configured" }, { status: 500 });
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "NautIQ <noreply@nautiq.cloud>",
      to: ADMIN_EMAILS,
      subject: "[TEST] We miss you on NautIQ — quick check-in 👋",
      html: inactiveEmail(ADMIN_EMAILS[0], 17),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: err }, { status: 500 });
  }

  return NextResponse.json({ ok: true, sentTo: ADMIN_EMAILS });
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
