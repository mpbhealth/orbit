export type LessonMediaKind = "youtube" | "vimeo" | "file" | "embed";

export interface LessonMediaSource {
  kind: LessonMediaKind;
  src: string;
}

function youtubeId(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id || null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const fromQuery = url.searchParams.get("v");
    if (fromQuery) return fromQuery;
    const parts = url.pathname.split("/").filter(Boolean);
    const embedIndex = parts.indexOf("embed");
    if (embedIndex >= 0 && parts[embedIndex + 1]) return parts[embedIndex + 1];
    const shortsIndex = parts.indexOf("shorts");
    if (shortsIndex >= 0 && parts[shortsIndex + 1]) return parts[shortsIndex + 1];
  }
  return null;
}

function vimeoId(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "");
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;
  const id = url.pathname.split("/").filter(Boolean).pop();
  return id && /^\d+$/.test(id) ? id : null;
}

function isDirectFile(url: URL): boolean {
  const host = url.hostname.replace(/^www\./, "");
  if (/\.(mp4|webm|ogg|m4v)(\?|$)/i.test(url.pathname)) return true;
  if (/\.m3u8(\?|$)/i.test(url.pathname)) return true;
  return host.endsWith("blob.vercel-storage.com") || host.endsWith("vercel-storage.com");
}

const SAME_ORIGIN_VIDEO = /^\/media\/(?:[\w-]+\/)*[\w-]+\.(mp4|webm|ogg|m4v)$/i;

/**
 * Resolve an optional catalog `videoUrl` into a safe player source.
 * Accepts same-origin `/media/*.webm|mp4` files or http(s) URLs.
 */
export function resolveLessonMedia(videoUrl?: string | null): LessonMediaSource | null {
  const raw = videoUrl?.trim();
  if (!raw) return null;

  if (SAME_ORIGIN_VIDEO.test(raw)) {
    return { kind: "file", src: raw };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const yt = youtubeId(parsed);
  if (yt) {
    return {
      kind: "youtube",
      src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`,
    };
  }

  const vimeo = vimeoId(parsed);
  if (vimeo) {
    return { kind: "vimeo", src: `https://player.vimeo.com/video/${vimeo}` };
  }

  if (isDirectFile(parsed)) {
    return { kind: "file", src: raw };
  }

  return { kind: "embed", src: raw };
}

export const EXPLAIN_PAGE_EVENT = "orbit-explain-page";

export function requestExplainPage() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EXPLAIN_PAGE_EVENT));
}
