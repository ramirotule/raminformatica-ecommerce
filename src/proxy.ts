import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { isVercelPreviewHost } from "@/lib/seo/site";

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (isVercelPreviewHost(host)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
