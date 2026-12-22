import { ImageResponse } from "next/og";

export const alt = "Delivery Health: flow and DORA metrics with coaching questions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#0B0F14",
          color: "#E6EDF3",
        }}
      >
        <div style={{ fontSize: 28, color: "#38BDF8", letterSpacing: 2 }}>DELIVERY HEALTH</div>
        <div style={{ fontSize: 68, fontWeight: 700, marginTop: 24, lineHeight: 1.1 }}>What changed, why it may have changed, and what to ask the team.</div>
        <div style={{ fontSize: 28, color: "#8B98A5", marginTop: 32 }}>Flow and DORA metrics in your browser. No backend, no key needed.</div>
      </div>
    ),
    size,
  );
}
