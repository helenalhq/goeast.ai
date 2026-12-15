import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", height: "100%", background: "#073c38", color: "#fff9e8", padding: "84px", fontFamily: "sans-serif" }}>
      <div style={{ color: "#f5ce8c", fontSize: 33, letterSpacing: 6 }}>GOEAST · CHINA TRAVEL</div>
      <div style={{ fontSize: 87, fontWeight: 700, marginTop: 32 }}>Plan your China trip.</div>
      <div style={{ fontSize: 39, marginTop: 28 }}>Airport arrivals  ·  Hotels  ·  Itinerary review</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
