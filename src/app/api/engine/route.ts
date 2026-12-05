import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { engineStatus } from "@/lib/image/birefnet";

/** Background-removal engine state (model download progress, loading, ready). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json(engineStatus());
}
