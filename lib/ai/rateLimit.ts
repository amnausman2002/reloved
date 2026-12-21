// A spending brake for the Gemini routes, until milestone M6 (App Check and
// per-user limits in Firestore) replaces it.
//
// Two limits, both kept in this server's memory:
//   - per visitor: AI_CALLS_PER_WINDOW calls per AI_WINDOW_MS, by IP address
//   - per server:  AI_CALLS_PER_DAY in total, reset at midnight UTC
//
// Memory resets when App Hosting restarts or adds a server, so this is a
// brake, not a lock. apphosting.yaml caps the servers at 2, which is what
// makes the daily figure a real ceiling: at most twice this per day.
//
// Going over never shows as an error. Each route treats it exactly like the
// model being unavailable, so the seller's flow carries on without AI, as
// CLAUDE.md's AI rule requires.

/** A ten-item bulk batch is about 21 calls (1 grouping, then 2 per card). */
const AI_CALLS_PER_WINDOW = 60;
const AI_WINDOW_MS = 10 * 60 * 1000;
const AI_CALLS_PER_DAY = 1500;

/** Who is asking, as far as the server can tell.
 *
 *  Not x-forwarded-for's first entry, which is what this used to read: the
 *  visitor writes that entry herself, so changing it on every request walked
 *  straight past the per-visitor limit (security review, finding #4).
 *
 *  App Hosting sets x-fah-client-ip to the address its own front end saw. It
 *  is not in Google's public docs; Firebase support confirmed it to a third
 *  party (Arcjet), and x-forwarded-for behind App Hosting carries proxy
 *  addresses that change without notice. On a laptop there is no such header,
 *  so the old reading is kept as a fallback there only.
 *
 *  Still a brake, not a lock: someone who reaches the Cloud Run address
 *  directly, bypassing App Hosting's front end, could set this header too.
 *  Milestone M6 (sign-in and App Check on these routes) is the real fix. */
let warnedNoPlatformHeader = false;

export function visitorOf(request: Request): string {
  const platform = request.headers.get("x-fah-client-ip")?.trim();
  if (platform) return platform;
  // No platform header: a laptop, or App Hosting changed something. Fall back
  // to the old, spoofable reading rather than lumping every seller into one
  // bucket, and say so once in the log so we notice in production.
  if (process.env.NODE_ENV === "production" && !warnedNoPlatformHeader) {
    warnedNoPlatformHeader = true;
    console.warn("rateLimit: no x-fah-client-ip header, falling back to x-forwarded-for");
  }
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

type Limiter = (request: Request) => boolean;

/** A per-visitor window plus a per-server daily ceiling, both in memory. */
function makeLimiter(name: string, perWindow: number, windowMs: number, perDay: number): Limiter {
  const recentByVisitor = new Map<string, number[]>();
  let today = "";
  let callsToday = 0;

  return (request) => {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== today) {
      today = day;
      callsToday = 0;
    }
    if (callsToday >= perDay) {
      console.warn(`${name}.limit daily ceiling reached (${perDay})`);
      return false;
    }

    const visitor = visitorOf(request);
    const recent = (recentByVisitor.get(visitor) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= perWindow) {
      recentByVisitor.set(visitor, recent);
      console.warn(`${name}.limit visitor over ${perWindow} calls in ${Math.round(windowMs / 60000)} min`);
      return false;
    }

    recent.push(now);
    recentByVisitor.set(visitor, recent);
    callsToday += 1;

    // Keep the map from growing for ever on a long-lived server.
    if (recentByVisitor.size > 5000) {
      for (const [key, times] of recentByVisitor) {
        if (times.every((time) => now - time >= windowMs)) recentByVisitor.delete(key);
      }
    }
    return true;
  };
}

/** True when this request may call Gemini. Counts it if so. */
export const allowAiCall: Limiter = makeLimiter("ai", AI_CALLS_PER_WINDOW, AI_WINDOW_MS, AI_CALLS_PER_DAY);

/** The sign-up screen's "already have an account?" check. A person types a
 *  handful of emails at most; a script checking a list types thousands. */
export const allowEmailCheck: Limiter = makeLimiter("email_exists", 20, 10 * 60 * 1000, 3000);

export const LIMITED_MESSAGE = "Too many requests just now.";
