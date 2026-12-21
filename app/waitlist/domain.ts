// The public domain. It was the waitlist's alone until 21 Dec; now the whole
// app is served on it and the waitlist is at /waitlist (see proxy.ts).

export const WAITLIST_DOMAIN = "www.shop-reloved.com";

/** Both spellings people type. The bare one is sent on to www. */
const WAITLIST_HOSTS = new Set([WAITLIST_DOMAIN, "shop-reloved.com"]);

export function isWaitlistHost(hostname: string): boolean {
  return WAITLIST_HOSTS.has(hostname.toLowerCase());
}
