"use client";

import { useEffect, useState, useCallback } from "react";
import { useSupabaseClient } from "@/providers/supabase-provider";
import type { CommentWithAuthor, RealtimeEvent } from "@/types/app.types";
import type { ItemComment } from "@/types/database.types";

/**
 * Hook to subscribe to realtime updates for item comments
 */
export function useRealtimeComments(
  itemId: string,
  initialComments: CommentWithAuthor[]
) {
  const supabase = useSupabaseClient();
  const [comments, setComments] = useState<CommentWithAuthor[]>(initialComments);

  // Update comments when initialComments changes
  useEffect(() => {
    setComments(initialComments);
  }, [initialComments]);

  // Handle comment changes
  const handleCommentChange = useCallback(
    async (
      eventType: RealtimeEvent,
      newRecord: ItemComment | null,
      oldRecord: ItemComment | null
    ) => {
      switch (eventType) {
        case "INSERT":
          if (newRecord && newRecord.item_id === itemId) {
            // Fetch the author info
            const { data: author } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", newRecord.user_id)
              .single();

            setComments((prev) => [
              ...prev,
              {
                ...newRecord,
                author: author || {
                  id: newRecord.user_id,
                  full_name: "Unknown",
                  avatar_url: null,
                  is_super_admin: false,
                  created_at: new Date().toISOString(),
                },
              },
            ]);
          }
          break;

        case "UPDATE":
          if (newRecord) {
            setComments((prev) =>
              prev.map((comment) =>
                comment.id === newRecord.id
                  ? { ...comment, ...newRecord }
                  : comment
              )
            );
          }
          break;

        case "DELETE":
          if (oldRecord) {
            setComments((prev) =>
              prev.filter((comment) => comment.id !== oldRecord.id)
            );
          }
          break;
      }
    },
    [itemId, supabase]
  );

  useEffect(() => {
    const channel = supabase
      .channel(`item_comments:${itemId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "item_comments",
          filter: `item_id=eq.${itemId}`,
        },
        (payload) => {
          handleCommentChange(
            payload.eventType as RealtimeEvent,
            payload.new as ItemComment | null,
            payload.old as ItemComment | null
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [itemId, supabase, handleCommentChange]);

  return comments;
}

