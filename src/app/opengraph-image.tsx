import { ImageResponse } from "next/og";

export const alt = "Phish Checker: paste a suspicious email and find out if it's a scam";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SHIELD =
  "M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z";

/** Social preview card shown when the link is shared (LinkedIn, X, Slack, WhatsApp…). */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#0e2f3b",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 16, background: "#ef6a4a" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#0e2f3b" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d={SHIELD} />
              </svg>
            </div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>Phish Checker</div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#b9d3d8" }}>phishchecker.org</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 96, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05 }}>
            Is this email a
            <span style={{ display: "flex", marginLeft: 26, padding: "0 18px 6px", borderRadius: 14, background: "#f7d75e", color: "#13212a" }}>scam?</span>
          </div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 36, color: "#b9d3d8", lineHeight: 1.35, maxWidth: 940 }}>
            Paste it in and get a clear answer in seconds, with every warning sign explained in plain English.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Free, no sign-up", "Emails never stored", "Safe link previews"].map((t) => (
            <div
              key={t}
              style={{ display: "flex", padding: "10px 20px", borderRadius: 999, background: "rgba(255,255,255,0.08)", border: "2px solid rgba(255,255,255,0.18)", fontSize: 24, color: "#ffffff" }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
