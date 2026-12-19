/**
 * Server-only (node crypto): kept out of lib/apply/pack.ts so the pack's
 * screens can import that module in the browser.
 */
import { createHash } from "crypto"

const TRACKING = /^(utm_.*|gh_src|src|source|ref|referrer|lever-source.*|lever-origin|trk|trackingid|fbclid|gclid)$/i

/**
 * One hash per job link, whatever tracking a site added to it. The query
 * string is kept (some boards name the job there) with tracking removed and
 * the rest sorted.
 */
export function urlHash(url: URL): string {
  const host = url.hostname.toLowerCase().replace(/^www\./, "")
  const path = url.pathname.replace(/\/+$/, "") || "/"
  const query = [...url.searchParams.entries()]
    .filter(([k]) => !TRACKING.test(k))
    .sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)))
    .map(([k, v]) => `${k}=${v}`)
    .join("&")
  return createHash("sha256").update(`${host}${path}${query ? `?${query}` : ""}`).digest("hex")
}
