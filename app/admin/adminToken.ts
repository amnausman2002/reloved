"use client";

import { firebaseAuth } from "@/lib/firebase/client";

/** A fresh ID token for the signed-in admin, to send in an admin route's body.
 *
 *  This used to be read out of a cookie the sign-in screen wrote, which meant
 *  any script on the page could read it too. The session cookie that gates
 *  the page is httpOnly now, so the queue asks Firebase for a token each time
 *  instead. The SDK refreshes it as needed. */
export async function adminIdToken(): Promise<string | null> {
  try {
    const auth = firebaseAuth();
    await auth.authStateReady();
    return (await auth.currentUser?.getIdToken()) ?? null;
  } catch {
    return null;
  }
}

/** Drops the queue's session cookie. Never throws. */
export async function endAdminSession(): Promise<void> {
  try {
    await fetch("/api/admin/session", { method: "DELETE" });
  } catch {
    // Nothing to do: it expires on its own.
  }
}
