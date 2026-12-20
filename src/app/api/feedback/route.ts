import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!rateLimit(`feedback:${ip}`, 5, 60 * 60 * 1000)) {
    return tooManyRequests();
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const score = Number(body.score);
  const comment = (body.comment ?? "").trim();

  if (!score || score < 1 || score > 10) {
    return NextResponse.json({ error: "score must be 1–10" }, { status: 400 });
  }

  if (ADMIN_EMAILS.length === 0) {
    return NextResponse.json({ error: "No ADMIN_EMAILS configured" }, { status: 500 });
  }

  const scoreEmoji = score >= 9 ? "🟢" : score >= 7 ? "🟡" : "🔴";
  const sentStr = new Date().toLocaleString("en-NZ", { timeZone: "Pacific/Auckland", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const bodyFont = `font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NautIQ Feedback</title>
  <style>@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');</style>
</head>
<body style="margin:0;padding:0;background:#EEF1F5;${bodyFont}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1F5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(11,41,66,0.10);">
        <tr>
          <td style="background:#0B2942;padding:24px 32px;text-align:center;">
            <img src="https://app.nautiq.cloud/images/logo-email-h.png" alt="NautIQ" style="height:56px;width:auto;display:block;margin:0 auto;" />
            <p style="color:#FFFFFF;font-size:16px;font-weight:700;margin:14px 0 4px;${bodyFont}">NautIQ — User Feedback</p>
            <p style="color:rgba(159,186,206,0.75);font-size:12px;margin:0;${bodyFont}">${sentStr} (NZT)</p>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px;">
            <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#8593A0;text-transform:uppercase;letter-spacing:0.05em;${bodyFont}">From</p>
            <p style="margin:0 0 20px;font-size:15px;color:#0F2335;font-weight:600;${bodyFont}">${user.email}</p>

            <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#8593A0;text-transform:uppercase;letter-spacing:0.05em;${bodyFont}">NPS Score</p>
            <p style="margin:0 0 20px;font-size:28px;font-weight:800;color:#0F2335;${bodyFont}">${scoreEmoji} ${score} / 10</p>

            ${comment ? `
            <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#8593A0;text-transform:uppercase;letter-spacing:0.05em;${bodyFont}">Comments</p>
            <p style="margin:0;font-size:15px;color:#475569;line-height:1.6;white-space:pre-wrap;${bodyFont}">${comment.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
            ` : `<p style="margin:0;font-size:14px;color:#8593A0;font-style:italic;${bodyFont}">No additional comments.</p>`}
          </td>
        </tr>
        <tr>
          <td style="background:#F8FAFC;border-top:1px solid #EEF1F5;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#8593A0;${bodyFont}">NautIQ · <a href="https://app.nautiq.cloud" style="color:#8593A0;text-decoration:none;">app.nautiq.cloud</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "NautIQ <noreply@nautiq.cloud>",
      to: ADMIN_EMAILS,
      subject: `NautIQ Feedback — ${score}/10 from ${user.email}`,
      html,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: err }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
