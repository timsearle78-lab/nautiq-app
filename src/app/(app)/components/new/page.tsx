import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Old full-page form. Adding a component is now a pop-up on the Maintenance page. */
export default async function NewComponentPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; system?: string }>;
}) {
  const { name, system } = await searchParams;
  const q = new URLSearchParams({ add: name ?? "" });
  if (system) q.set("system", system);
  redirect(`/maintenance?${q.toString()}`);
}
