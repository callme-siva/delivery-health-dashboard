import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "delivery-health-dashboard",
    version: "0.1.0",
  });
}
