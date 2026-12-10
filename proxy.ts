import { type NextRequest, NextResponse } from "next/server";
import { boardWebUrl } from "@/lib/installer";

export default function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return;
  const webUrl = boardWebUrl();
  if (!webUrl) return new NextResponse("The team board URL is not configured.", { status: 503 });

  const { pathname, search } = request.nextUrl;
  const viewer = new URL(webUrl);
  if (pathname === "/board" || pathname.startsWith("/board/")) viewer.search = search;
  return NextResponse.redirect(viewer);
}

export const config = { matcher: ["/", "/board/:path*", "/setup/:path*", "/signin/:path*"] };
