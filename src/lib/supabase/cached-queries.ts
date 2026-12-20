import { cache } from "react";
import { createClient } from "./server";

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
});

export const getUserBoats = cache(async () => {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return [];

  // One query: row level security already limits boats to the ones this user
  // owns or is a member of (boats_select_own + boats_select_members).
  const { data } = await supabase
    .from("boats")
    .select("id, name, user_id, image_url, type, created_at")
    .order("created_at", { ascending: true });

  // Keep owned boats first, then shared boats, as before.
  const boats = data ?? [];
  return [
    ...boats.filter((b) => b.user_id === user.id),
    ...boats.filter((b) => b.user_id !== user.id),
  ];
});

