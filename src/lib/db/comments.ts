import { createClient } from "@/lib/supabase/server";
import { mapProfilesById } from "@/lib/db/profile-map";
import type { CommentWithAuthor } from "@/types/app.types";

/**
 * Get all comments for an item with author info
 */
export async function getItemComments(itemId: string): Promise<CommentWithAuthor[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_comments")
    .select("*")
    .eq("item_id", itemId)
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  const authors = await mapProfilesById(
    supabase,
    data.map((comment) => comment.user_id)
  );

  return data.map((comment) => ({
    ...comment,
    author: (comment.user_id
      ? authors.get(comment.user_id)
      : undefined) as unknown as CommentWithAuthor["author"],
  }));
}

