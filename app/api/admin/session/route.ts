import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { ADMIN_SESSION_COOKIE, adminAuth, isAdmin, userFromIdToken } from "@/lib/firebase/admin";

// POST   /api/admin/session   swaps a fresh ID token for an admin session cookie
// DELETE /api/admin/session   signs the queue out
//
// The admin page is server-rendered, so the server has to know who is asking
// without a request body. It used to read the raw ID token from a cookie the
// page's own JavaScript wrote, which any script on the page could also read
// (security review, finding #6). Now the cookie is set here, httpOnly, so no
// script can read it, and it holds a Firebase session cookie, which can be
// revoked, rather than the ID token itself.
//
// Only admins get one. Anyone else gets the same 404 the other admin routes
// give, so this does not advertise who is an admin.

const SESSION_MS = 8 * 60 * 60 * 1000; // a working day
const bodySchema = z.object({ idToken: z.string().min(1) });

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let parsed;
  try {
    parsed = bodySchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const user = await userFromIdToken(parsed.data.idToken);
  if (!user || !(await isAdmin(user.uid))) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  try {
    const session = await adminAuth().createSessionCookie(parsed.data.idToken, { expiresIn: SESSION_MS });
    (await cookies()).set({
      name: ADMIN_SESSION_COOKIE,
      value: session,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_MS / 1000,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    // createSessionCookie refuses a token whose sign-in is more than five
    // minutes old. She just signed in on the form, so this should not happen.
    console.error("admin session: could not create session cookie", error);
    return NextResponse.json({ ok: false }, { status: 401 });
  }
}

export async function DELETE() {
  (await cookies()).delete(ADMIN_SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
