import { NextResponse } from "next/server";
import { recordLinkClick } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const targetUrl = await recordLinkClick(code);

  if (!targetUrl) {
    return NextResponse.json(
      { error: "Tracked link not found or expired" },
      { status: 404 }
    );
  }

  // Safely ensure valid http/https redirect target
  let destination = targetUrl;
  if (!/^https?:\/\//i.test(destination)) {
    destination = `https://${destination}`;
  }

  return NextResponse.redirect(destination, { status: 302 });
}
