import { type NextRequest } from "next/server";
import { GIVEAWAY_REF_COOKIE, normalizeReferralCode } from "@/lib/giveaway/rules";
import { updateSession } from "@/lib/supabase/proxy";
import { isVercelPreviewHost } from "@/lib/seo/site";

function referralCodeFromRequest(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/referidos") return normalizeReferralCode(searchParams.get("ref"));
  const invited = pathname.match(/^\/r\/([^/]+)$/);
  if (!invited) return null;
  return normalizeReferralCode(decodeURIComponent(invited[1]));
}

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (isVercelPreviewHost(host)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  const code = referralCodeFromRequest(request);
  if (code) {
    response.cookies.set(GIVEAWAY_REF_COOKIE, code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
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
