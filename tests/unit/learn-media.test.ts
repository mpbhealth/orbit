import { describe, expect, it } from "vitest";
import { resolveLessonMedia } from "@/lib/learn/media";

describe("resolveLessonMedia", () => {
  it("returns null for empty or non-http URLs", () => {
    expect(resolveLessonMedia(undefined)).toBeNull();
    expect(resolveLessonMedia("")).toBeNull();
    expect(resolveLessonMedia("javascript:alert(1)")).toBeNull();
    expect(resolveLessonMedia("not a url")).toBeNull();
  });

  it("maps YouTube watch and short links to nocookie embeds", () => {
    expect(resolveLessonMedia("https://www.youtube.com/watch?v=dQw4w9wgGcQ")).toEqual({
      kind: "youtube",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9wgGcQ",
    });
    expect(resolveLessonMedia("https://youtu.be/dQw4w9wgGcQ")).toEqual({
      kind: "youtube",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9wgGcQ",
    });
  });

  it("maps Vimeo and direct files", () => {
    expect(resolveLessonMedia("https://vimeo.com/123456789")).toEqual({
      kind: "vimeo",
      src: "https://player.vimeo.com/video/123456789",
    });
    expect(resolveLessonMedia("https://cdn.example.com/lesson.mp4")).toEqual({
      kind: "file",
      src: "https://cdn.example.com/lesson.mp4",
    });
    expect(
      resolveLessonMedia("https://abc.blob.vercel-storage.com/lessons/welcome")
    ).toEqual({
      kind: "file",
      src: "https://abc.blob.vercel-storage.com/lessons/welcome",
    });
  });

  it("treats other https URLs as embed players", () => {
    expect(resolveLessonMedia("https://player.mux.com/abc")).toEqual({
      kind: "embed",
      src: "https://player.mux.com/abc",
    });
  });
});
