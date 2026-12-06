import { NextResponse } from "next/server";
import { getPublicHealthStatus } from "@/lib/config";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(getPublicHealthStatus(), {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
