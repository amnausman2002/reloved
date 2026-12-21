import { NextResponse, type NextRequest } from "next/server";
import { WAITLIST_DOMAIN, isWaitlistHost } from "@/app/waitlist/domain";

// Runs before every page request.
//
// CHANGED 21 Dec: shop-reloved.com is the app now. From 29 Oct to 21 Dec this
// file made that domain show the waitlist and nothing else, and sent every
// other path back to it. Now the whole app is served there, and the waitlist
// is an ordinary page at /waitlist, so links already shared to it keep working.
//
// All that is left is one address per page, which search engines and link
// previews want:
//
//   shop-reloved.com/...       redirects to www.shop-reloved.com/..., query kept
//   www.shop-reloved.com/...   the app, untouched
//   any other host             the app, untouched (App Hosting's own address)
//
// API routes, Next's own files and anything with a file extension are left out
// by the matcher.

export function proxy(request: NextRequest) {
  // Behind App Hosting the public domain arrives as x-forwarded-host.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .split(":")[0]
    .trim()
    .toLowerCase();

  if (isWaitlistHost(host) && host !== WAITLIST_DOMAIN) {
    const { pathname, search } = request.nextUrl;
    // Built from the public domain, not request.url, which behind App Hosting
    // can carry the server's internal address.
    return NextResponse.redirect(new URL(`${pathname}${search}`, `https://${WAITLIST_DOMAIN}`), 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|.*\\.[A-Za-z0-9]+$).*)"],
};
