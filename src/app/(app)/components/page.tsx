import { redirect } from "next/navigation";

/**
 * The component list now lives on Maintenance (tap TOTAL or another status tile).
 * Old links and bookmarks to /components land there with their filters kept.
 */
export default async function ComponentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["status", "system", "sort", "dir", "add"]) {
    const v = params[key];
    if (typeof v === "string") q.set(key, v);
  }
  // Without ?add, open the full list; with it, open Maintenance with the Add component pop-up.
  if (!q.has("status") && !q.has("add")) q.set("status", "all");
  redirect(`/maintenance?${q.toString()}`);
}
