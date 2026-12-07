import { NextResponse } from "next/server";
import { disabledEscrow } from "@/lib/stakes";

export const dynamic = "force-dynamic";

const body = {
  enabled: disabledEscrow.enabled,
  error: "Real-money stakes are disabled. Duels are free to enter; prizes are points. See docs/legal-checklist.md.",
};

export async function GET() {
  return NextResponse.json(body, { status: 501 });
}
export async function POST() {
  return NextResponse.json(body, { status: 501 });
}
