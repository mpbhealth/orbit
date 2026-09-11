import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "ARYX Orbit — project management for operators";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const candidates = [
    join(process.cwd(), "public/brand/aryx-mark.png"),
    join(process.cwd(), "orbit/public/brand/aryx-mark.png"),
  ];
  let buf: Buffer | undefined;
  for (const path of candidates) {
    try {
      buf = await readFile(path);
      break;
    } catch {
      /* try next */
    }
  }
  if (!buf) throw new Error("Missing public/brand/aryx-mark.png");
  const mark = `data:image/png;base64,${buf.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0B0B0D",
          padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <img
            src={mark}
            width={96}
            height={96}
            style={{ borderRadius: 18, border: "1px solid rgba(255,255,255,0.12)" }}
          />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 42, fontWeight: 700, color: "#F5F5F5", letterSpacing: 8 }}>
              ARYX
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 20,
                fontWeight: 600,
                color: "rgba(255,255,255,0.55)",
                letterSpacing: 6,
                textTransform: "uppercase",
              }}
            >
              Orbit
            </div>
          </div>
        </div>
        <div
          style={{
            fontSize: 58,
            fontWeight: 800,
            letterSpacing: -1.5,
            color: "#F5F5F5",
            lineHeight: 1.1,
          }}
        >
          Project management for operators.
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 22,
            color: "#A1A1AA",
            borderTop: "1px solid rgba(255,255,255,0.10)",
            paddingTop: 26,
          }}
        >
          orbit.aryx.pro
        </div>
      </div>
    ),
    { ...size },
  );
}
