import { NextResponse } from "next/server";
import { buildHealthPayload } from "@studio/core";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(buildHealthPayload(process.env));
}
