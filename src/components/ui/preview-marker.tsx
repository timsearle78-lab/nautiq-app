/**
 * Shown only on Vercel preview deployments (preview.nautiq.cloud), never in
 * production: an amber frame round the whole screen and a PREVIEW tab at the
 * top, so it's obvious you're not in the live app. Taps pass straight through.
 */
export const IS_PREVIEW =
  process.env.VERCEL_ENV === "preview" || process.env.SHOW_PREVIEW_MARKER === "1";

export default function PreviewMarker() {
  if (!IS_PREVIEW) return null;
  return (
    <div aria-hidden="true" className="preview-marker">
      <span>PREVIEW · not the live app</span>
    </div>
  );
}
