import { NextResponse } from "next/server";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

const CORS_ORIGINS = ["https://nautiq.cloud", "https://www.nautiq.cloud"];

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowedOrigin = CORS_ORIGINS.includes(origin) ? origin : CORS_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers });
}

export async function POST(req: Request) {
  const hdrs = corsHeaders(req);

  // 5 signups per IP per hour
  if (!rateLimit(`waitlist:${getClientIp(req)}`, 5, 60 * 60 * 1000)) {
    return tooManyRequests(hdrs);
  }

  let email: string;
  try {
    const body = await req.json();
    email = (body.email ?? "").trim().toLowerCase();
  } catch {
    return json({ error: "Bad request" }, 400, hdrs);
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Invalid email" }, 422, hdrs);
  }

  if (ADMIN_EMAILS.length === 0 || !process.env.RESEND_API_KEY) {
    console.warn("[waitlist] ADMIN_EMAILS or RESEND_API_KEY not configured — skipping email");
    return json({ ok: true }, 200, hdrs);
  }

  const signedAt = new Date().toLocaleString("en-NZ", {
    timeZone: "Pacific/Auckland",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const adminHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Waitlist Signup</title>
  <style>@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');</style>
</head>
<body style="margin:0;padding:0;background:#EEF1F5;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1F5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(11,41,66,0.10);">
        <tr>
          <td style="background:#0B2942;padding:24px 32px;text-align:center;">
            <img src="https://app.nautiq.cloud/images/logo-email-h.png" alt="NautIQ" style="height:56px;width:auto;display:block;margin:0 auto;" />
            <p style="color:#FFFFFF;font-size:16px;font-weight:700;margin:14px 0 4px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">NautIQ — New Waitlist Signup</p>
            <p style="color:rgba(159,186,206,0.75);font-size:12px;margin:0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">${signedAt} (NZT)</p>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px;">
            <p style="margin:0 0 16px;font-size:15px;color:#475569;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">Someone just signed up for early access to NautIQ.</p>
            <table style="font-size:14px;border-collapse:collapse;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
              <tr><td style="color:#8593A0;padding:4px 16px 4px 0;">Email</td><td style="color:#0B2942;font-weight:600;">${email}</td></tr>
              <tr><td style="color:#8593A0;padding:4px 16px 4px 0;">Signed up</td><td style="color:#0B2942;">${signedAt} (NZT)</td></tr>
              <tr><td style="color:#8593A0;padding:4px 16px 4px 0;">Source</td><td style="color:#0B2942;">nautiq.cloud waitlist</td></tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background:#F8FAFC;border-top:1px solid #EEF1F5;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#8593A0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">NautIQ · <a href="https://app.nautiq.cloud" style="color:#8593A0;text-decoration:none;">app.nautiq.cloud</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const confirmationHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You're on the NautIQ waitlist</title>
  <style>@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');</style>
</head>
<body style="margin:0;padding:0;background:#EEF1F5;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1F5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(11,41,66,0.10);">
        <tr>
          <td style="background:#0B2942;padding:24px 32px;text-align:center;">
            <img src="https://app.nautiq.cloud/images/logo-email-h.png" alt="NautIQ" style="height:56px;width:auto;display:block;margin:0 auto;" />
            <p style="color:#FFFFFF;font-size:16px;font-weight:700;margin:14px 0 4px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">NautIQ — Waitlist Confirmed</p>
            <p style="color:rgba(159,186,206,0.75);font-size:12px;margin:0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">${signedAt} (NZT)</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#0B2942;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">You're on the list!</h1>
            <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
              Thanks for your interest in NautIQ. We'll be in touch as soon as early access opens — you'll be among the first to know.
            </p>
            <p style="margin:0;font-size:14px;color:#475569;line-height:1.6;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
              NautIQ is an AI-powered boat management app that helps you track maintenance, log trips, and manage your inventory — all in one place.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#F8FAFC;border-top:1px solid #EEF1F5;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#8593A0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
              NautIQ · <a href="https://nautiq.cloud" style="color:#8593A0;text-decoration:none;">nautiq.cloud</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const [adminRes, confirmRes] = await Promise.all([
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      body: JSON.stringify({
        from: "NautIQ <noreply@nautiq.cloud>",
        to: ADMIN_EMAILS,
        subject: `New waitlist signup: ${email}`,
        html: adminHtml,
      }),
    }),
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      body: JSON.stringify({
        from: "NautIQ <noreply@nautiq.cloud>",
        to: [email],
        subject: "You're on the NautIQ waitlist",
        html: confirmationHtml,
      }),
    }),
  ]);

  if (!adminRes.ok) {
    const err = await adminRes.text();
    console.error("[waitlist] Resend admin error:", adminRes.status, err);
    return json({ error: "Failed to send notification" }, 502, hdrs);
  }

  if (!confirmRes.ok) {
    // Log but don't fail — admin was notified, confirmation is best-effort
    const err = await confirmRes.text();
    console.error("[waitlist] Resend confirmation error:", confirmRes.status, err);
  }

  return json({ ok: true }, 200, hdrs);
}
