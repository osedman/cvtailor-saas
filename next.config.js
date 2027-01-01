// NOTE: this .js file shadows next.config.mjs (Next picks .js first), so it
// must carry the real config. Critically, turbopack.root pins the workspace to
// this project — without it Next roots at ~ (stray ~/package-lock.json) and
// Turbopack scans the entire home directory, making dev start take ~10 minutes.
/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: __dirname,
  },
  // Security sweep, 29 Dec 2026: the app sent no security headers at all.
  // Nothing in Tailr is meant to be shown inside another site's frame, so
  // framing is refused (clickjacking). The token doorways carry a secret in
  // the URL, so they send no referrer to anything they link to.
  async headers() {
    const base = [
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ]
    const noReferrer = [{ key: 'Referrer-Policy', value: 'no-referrer' }]
    return [
      { source: '/:path*', headers: base },
      ...['booking', 'consent', 'reference', 'portal', 'rights', 'arc'].map((door) => ({
        source: `/${door}/:path*`,
        headers: noReferrer,
      })),
    ]
  },
  async redirects() {
    return [
      // /walkthrough was deleted on 12 Aug 2026. Win-back emails already in
      // people's inboxes link to it, and those cannot be edited — without this
      // they would 404 forever. Send them to the home page instead.
      { source: '/walkthrough', destination: '/', permanent: true },
      // The client-brief flow was removed (22 Sep 2026). "New brief" emails
      // already delivered link to the inbox, so it redirects rather than 404s.
      // Not permanent: the business may want briefs back.
      // /agencies/briefs is a real page again (23 Sep 2026): the terms of a
      // search, agreed by both sides. Only the old HM form still redirects.
      { source: '/hiring/briefs/new', destination: '/hiring', permanent: false },
      // The hiring manager's five places became three (22 Sep 2026, Figma
      // frame 23). The cross-role phase lists are stages inside each role
      // now; old links land on the place that answers the same question.
      { source: '/hiring/shortlist', destination: '/hiring/roles', permanent: false },
      { source: '/hiring/decisions', destination: '/hiring/roles', permanent: false },
      { source: '/hiring/interviews', destination: '/hiring/diary', permanent: false },
    ]
  },
}

module.exports = nextConfig
