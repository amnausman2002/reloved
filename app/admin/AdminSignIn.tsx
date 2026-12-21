"use client";

import { useEffect, useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase/client";
import PrimaryButton from "@/components/ui/PrimaryButton";
import Input from "@/components/ui/Input";
import { endAdminSession } from "./adminToken";

// Sign-in for the queue. Only two people ever see this screen.
//
// Firebase keeps the session in the browser, but a server component cannot
// read that, and the queue has to be server-rendered so sellers' phone numbers
// are never sent to a browser that should not have them. So after signing in
// we hand the ID token to /api/admin/session, which sets an httpOnly session
// cookie (adminAuth().createSessionCookie) for admins only, and reload.
//
// CHANGED 21 Dec: this used to write the raw ID token into a cookie from
// here, readable by any script on the page (security review, finding #6).

type Props = {
  /** Set when someone is signed in but cannot review listings, so she is told
   *  which account she is carrying rather than just being refused again. */
  wrongAccount?: string;
};

export default function AdminSignIn({ wrongAccount }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Drop the stale token straight away. Without this, signing in as an admin
  // from here would race the old cookie and she could bounce back to this
  // screen for no visible reason.
  useEffect(() => {
    if (wrongAccount) {
      void endAdminSession();
    }
  }, [wrongAccount]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
      const idToken = await credential.user.getIdToken();
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (response.status === 404) {
        setError(`${credential.user.email ?? "That account"} cannot review listings.`);
        setBusy(false);
        return;
      }
      if (!response.ok) throw new Error("session");
      window.location.reload();
    } catch {
      setError("That email and password did not match.");
      setBusy(false);
    }
  }

  return (
    <main className="admin-page">
      <div className="admin-signin">
        <h1 className="text-h1">Queue.</h1>
        <p className="sell-sub">
          {wrongAccount
            ? `${wrongAccount} cannot review listings. Sign in with your admin account.`
            : "Sign in to review listings."}
        </p>

        <form className="account-form" onSubmit={handleSubmit} noValidate>
          <Input
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={error ?? undefined}
          />
          <PrimaryButton type="submit" loading={busy} loadingLabel="Signing in...">
            Sign in
          </PrimaryButton>
        </form>
      </div>
    </main>
  );
}
