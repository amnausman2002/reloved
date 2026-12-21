/** @type {import('next').NextConfig} */
const nextConfig = {
  // Testing on a real phone means opening the dev server over the local
  // network, e.g. http://192.168.1.64:3000. Next's dev server rejects requests
  // whose Host is not localhost unless the origin is listed here, so add your
  // laptop's LAN address. Development only: this has no effect on a build.
  // The tunnel hostnames are here so a quick tunnel works without editing this
  // file every time, since the subdomain changes on each run.
  //
  // WARNING: a tunnel makes this dev server public, which includes
  // /api/ai/prefill and /api/ai/photo-quality. Those have no sign-in check and
  // no spending cap yet (see the AI routes section of CLAUDE.md), so anyone who
  // finds the URL can spend our Gemini quota. Prefer the LAN address, and stop
  // the tunnel as soon as you are done testing.
  allowedDevOrigins: [
    "192.168.1.64",
    "*.local",
    "*.trycloudflare.com",
    "*.ngrok-free.app",
    "*.ngrok.io",
  ],

  // Listing photos live in Cloud Storage, and getDownloadURL hands back a
  // firebasestorage.googleapis.com link. next/image refuses to optimise a
  // remote image whose host is not listed here, so without this every real
  // listing photo is a broken image. Local files under /public are unaffected,
  // which is why the sample listings never needed it.
  //
  // The path is narrowed to this project's bucket, so this cannot be used to
  // proxy images out of anyone else's.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: "/v0/b/reloved-pk.firebasestorage.app/**",
      },
    ],
  },

  // Security headers on every response (security review, finding #7).
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

// The content policy is REPORT-ONLY for now: the browser logs what it would
// have blocked in the console and blocks nothing. A wrong guess in an
// enforced policy breaks sign-in, photo upload or the videos in production,
// so watch the console on every screen first, then rename the header to
// "Content-Security-Policy" to enforce it.
//   - Firebase Auth talks to identitytoolkit / securetoken, Firestore and
//     Storage to their googleapis hosts; *.googleapis.com covers all of them.
//   - Photos in the sell flow are blob: URLs; HEIC conversion uses a worker.
//   - 'unsafe-inline' for scripts and styles because Next injects inline
//     bootstrapping scripts and React sets inline styles. Tightening that
//     needs nonces, which turns off static rendering.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://firebasestorage.googleapis.com",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self' https://*.googleapis.com https://www.google-analytics.com https://*.google-analytics.com",
  "worker-src 'self' blob:",
  "frame-src 'self' https://*.firebaseapp.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS = [
  // Nobody may put Reloved in a frame: stops clickjacking the admin buttons.
  { key: "X-Frame-Options", value: "DENY" },
  // The browser trusts our Content-Type and never guesses one from the bytes.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // HTTPS only, for two years, once a browser has seen us once.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Other sites see our domain in Referer, never a listing's full path.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera opens through the file picker, which needs none of these.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy-Report-Only", value: CONTENT_SECURITY_POLICY },
];

export default nextConfig;
