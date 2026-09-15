"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Hash,
  Lock,
  LayoutGrid,
  Plus,
  Send,
  Smile,
  Paperclip,
  MoreHorizontal,
  Search,
  Settings,
  Users,
  AtSign,
  MessageSquare,
  ChevronDown,
  Pin,
  Reply,
  Check,
  CheckCheck,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/lib/hooks/use-toast";
import { sendMessage } from "@/lib/actions/messages";
import { mapProfilesById } from "@/lib/db/profile-map";
import { ingestFile } from "@/lib/files/ingest";
import { RichEditor, RichHtml, type ComposerFile } from "@/components/composer/rich-editor";
import { format, isToday, isYesterday, formatDistanceToNow } from "date-fns";

interface Channel {
  id: string;
  name: string;
  description: string | null;
  type: "public" | "private" | "board" | "item" | "dm";
  board_id: string | null;
  is_archived: boolean;
  created_at: string;
  channel_memberships: {
    user_id: string;
    role: string;
    last_read_at: string;
  }[];
}

interface Member {
  user_id: string;
  role: string;
  profile: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface OnlineUser {
  user_id: string;
  status: string;
}

interface Message {
  id: string;
  channel_id: string;
  author_id: string;
  body: string;
  body_html?: string | null;
  attachments: any;
  parent_message_id: string | null;
  is_edited: boolean;
  is_pinned: boolean;
  reactions: any;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  metadata?: any;
  author?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface MessagesContentProps {
  workspaceId: string;
  userId: string;
  initialData: {
    channels: Channel[];
    members: Member[];
    onlineUsers: OnlineUser[];
  };
  initialChannelId?: string;
}

export function MessagesContent({
  workspaceId,
  userId,
  initialData,
  initialChannelId,
}: MessagesContentProps) {
  const router = useRouter();
  const supabase = useSupabaseClient();
  const { toast } = useToast();

  const [channels, setChannels] = useState(initialData.channels);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(
    initialChannelId
      ? initialData.channels.find((c) => c.id === initialChannelId) || null
      : initialData.channels[0] || null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [newMessageHtml, setNewMessageHtml] = useState("");
  const [composerFiles, setComposerFiles] = useState<ComposerFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [onlineUsers] = useState(new Set(initialData.onlineUsers.map((u) => u.user_id)));

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load messages when channel changes
  useEffect(() => {
    if (!selectedChannel) return;

    const loadMessages = async () => {
      setIsLoading(true);
      const { data } = await supabase
        .from("channel_messages")
        .select("*")
        .eq("channel_id", selectedChannel.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(100);

      if (data) {
        const authors = await mapProfilesById(
          supabase,
          data.map((msg) => msg.author_id)
        );
        const transformed = data.map((msg) => ({
          ...msg,
          author: msg.author_id ? authors.get(msg.author_id) : undefined,
        }));
        setMessages(transformed);
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
      setIsLoading(false);
    };

    loadMessages();

    // Subscribe to new messages
    const channel = supabase
      .channel(`messages:${selectedChannel.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "channel_messages",
          filter: `channel_id=eq.${selectedChannel.id}`,
        },
        async (payload) => {
          // Fetch author details
          const { data: author } = await supabase
            .from("profiles")
            .select("id, full_name, avatar_url")
            .eq("id", payload.new.author_id)
            .single();

          setMessages((prev) => [...prev, { ...payload.new as Message, author: author || undefined }]);
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 100);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedChannel, supabase]);

  // Send message
  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChannel) return;

    const messageBody = newMessage.trim();
    const html = newMessageHtml;
    const pendingFiles = composerFiles;
    setNewMessage("");
    setNewMessageHtml("");
    setComposerFiles([]);

    const result = await sendMessage(selectedChannel.id, messageBody, undefined, {
      bodyHtml: html,
    });

    if (!result.success) {
      toast({
        title: "Error",
        description: result.error || "Failed to send message",
        variant: "destructive",
      });
      setNewMessage(messageBody);
      setNewMessageHtml(html);
      setComposerFiles(pendingFiles);
      return;
    }

    if (result.data) {
      for (const file of pendingFiles) {
        const upload = new FormData();
        upload.set("workspaceId", workspaceId);
        upload.set("ownerType", "channel_message");
        upload.set("ownerId", result.data.id);
        upload.set("file", file.file);
        await ingestFile(upload);
      }
    }
  };

  const getChannelIcon = (channel: Channel) => {
    switch (channel.type) {
      case "private":
        return <Lock className="w-4 h-4" />;
      case "board":
        return <LayoutGrid className="w-4 h-4" />;
      default:
        return <Hash className="w-4 h-4" />;
    }
  };

  const formatMessageTime = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isToday(date)) {
      return format(date, "h:mm a");
    }
    if (isYesterday(date)) {
      return "Yesterday " + format(date, "h:mm a");
    }
    return format(date, "MMM d, h:mm a");
  };

  const getMemberName = (memberId: string) => {
    const member = initialData.members.find((m) => m.user_id === memberId);
    return member?.profile?.full_name || "Unknown User";
  };

  const getMemberAvatar = (memberId: string) => {
    const member = initialData.members.find((m) => m.user_id === memberId);
    return member?.profile?.avatar_url || undefined;
  };

  return (
    <div className="flex h-full w-full">
      {/* Channels Sidebar */}
      <div className="w-64 border-r bg-card/50 flex flex-col">
        {/* Header */}
        <div className="h-14 flex items-center justify-between px-4 border-b">
          <h2 className="font-semibold">Messages</h2>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {/* Channel List */}
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-4">
            {/* Public Channels */}
            <div>
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <ChevronDown className="w-3 h-3" />
                Channels
              </div>
              <div className="space-y-0.5">
                {channels
                  .filter((c) => c.type === "public" || c.type === "private")
                  .map((channel) => (
                    <button
                      key={channel.id}
                      onClick={() => setSelectedChannel(channel)}
                      className={cn(
                        "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-foreground",
                        "hover:bg-accent hover:text-accent-foreground transition-colors",
                        selectedChannel?.id === channel.id && "bg-primary/12 font-medium"
                      )}
                    >
                      {getChannelIcon(channel)}
                      <span className="truncate">{channel.name}</span>
                    </button>
                  ))}
              </div>
            </div>

            {/* Board Channels */}
            {channels.filter((c) => c.type === "board").length > 0 && (
              <div>
                <div className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <ChevronDown className="w-3 h-3" />
                  Board Discussions
                </div>
                <div className="space-y-0.5">
                  {channels
                    .filter((c) => c.type === "board")
                    .map((channel) => (
                      <button
                        key={channel.id}
                        onClick={() => setSelectedChannel(channel)}
                        className={cn(
                        "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-foreground",
                        "hover:bg-accent hover:text-accent-foreground transition-colors",
                        selectedChannel?.id === channel.id && "bg-primary/12 font-medium"
                        )}
                      >
                        <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                        <span className="truncate">{channel.name}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Online Members */}
            <div>
              <div className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <ChevronDown className="w-3 h-3" />
                Team ({onlineUsers.size} online)
              </div>
              <div className="space-y-0.5">
                {initialData.members.slice(0, 10).map((member) => (
                  <button
                    key={member.user_id}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                  >
                    <div className="relative">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={member.profile?.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">
                          {member.profile?.full_name?.[0] || "?"}
                        </AvatarFallback>
                      </Avatar>
                      {onlineUsers.has(member.user_id) && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-card" />
                      )}
                    </div>
                    <span className="truncate">
                      {member.profile?.full_name || "Unknown"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Messages Area */}
      <div className="flex-1 flex flex-col">
        {selectedChannel ? (
          <>
            {/* Channel Header */}
            <div className="h-14 flex items-center justify-between px-4 border-b bg-card/30">
              <div className="flex items-center gap-2">
                {getChannelIcon(selectedChannel)}
                <span className="font-semibold">{selectedChannel.name}</span>
                {selectedChannel.description && (
                  <span className="text-sm text-muted-foreground">
                    — {selectedChannel.description}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Search className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Users className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <Settings className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4 max-w-3xl mx-auto">
                {messages.map((message, index) => {
                  const showAvatar =
                    index === 0 ||
                    messages[index - 1].author_id !== message.author_id ||
                    new Date(message.created_at).getTime() -
                      new Date(messages[index - 1].created_at).getTime() >
                      5 * 60 * 1000;

                  return (
                    <div
                      key={message.id}
                      className={cn(
                        "group flex gap-3",
                        !showAvatar && "ml-12"
                      )}
                    >
                      {showAvatar && (
                        <Avatar className="h-9 w-9 flex-shrink-0">
                          <AvatarImage src={message.author?.avatar_url || undefined} />
                          <AvatarFallback>
                            {message.author?.full_name?.[0] || "?"}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div className="flex-1 min-w-0">
                        {showAvatar && (
                          <div className="flex items-baseline gap-2 mb-0.5">
                            <span className="font-semibold text-sm">
                              {message.author?.full_name || "Unknown"}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatMessageTime(message.created_at)}
                            </span>
                          </div>
                        )}
                        <RichHtml html={message.body_html} fallback={message.body} />
                      </div>
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-start gap-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          <Smile className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          <Reply className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Message Input */}
            <div className="p-4 border-t bg-card/30">
              <div className="max-w-3xl mx-auto">
                <div className="flex items-end gap-2">
                  <RichEditor
                    className="flex-1"
                    placeholder={`Message #${selectedChannel.name}`}
                    onChange={(html, text) => {
                      setNewMessageHtml(html);
                      setNewMessage(text);
                    }}
                    onSubmit={() => void handleSendMessage()}
                    files={composerFiles}
                    onFilesChange={setComposerFiles}
                    minHeightClass="min-h-[64px]"
                  />
                  <Button
                    size="icon"
                    className="h-10 w-10"
                    onClick={() => void handleSendMessage()}
                    disabled={!newMessage.trim()}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">No channel selected</p>
              <p className="text-sm">Choose a channel to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

