/**
 * Fetch a URL someone typed, refusing anything that is not the public
 * internet (30 Sep 2026 access audit).
 *
 * The recruiter's "parse the JD from a link" checked the hostname STRING, so
 * a name that resolves to 169.254.169.254 or 10.x passed, and the response
 * text was saved where the recruiter could read it. Redirects were followed
 * first and checked after. Here every hop is resolved and checked BEFORE it
 * is requested, and redirects are followed by hand.
 *
 * Known limit: a name can resolve differently between our lookup and the
 * connect (DNS rebinding). Closing that needs a custom agent; this closes
 * the plain cases, which are the ones that get used.
 */
import { lookup } from "node:dns/promises"
import { isIP } from "node:net"

export class BlockedUrlError extends Error {}

const MAX_REDIRECTS = 3

function isPrivateV4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number)
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

/**
 * An IPv6 literal as its eight 16-bit groups, or null when it is not one.
 * Written out by hand because the check below has to look INSIDE the address:
 * the URL parser rewrites `[::ffff:127.0.0.1]` as `[::ffff:7f00:1]`, and a
 * pattern that only recognised the dotted spelling let loopback and the
 * metadata address straight through (security sweep, 29 Dec 2026).
 */
function v6Groups(raw: string): number[] | null {
  let ip = raw.toLowerCase().split("%")[0]
  if (isIP(ip) !== 6) return null
  const dotted = ip.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (dotted) {
    const [, head, a, b, c, d] = dotted
    ip = `${head}${((+a << 8) | +b).toString(16)}:${((+c << 8) | +d).toString(16)}`
  }
  const [left, right] = ip.split("::") as [string, string | undefined]
  const l = left ? left.split(":") : []
  const r = right ? right.split(":") : []
  const groups =
    right === undefined
      ? l
      : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r]
  if (groups.length !== 8) return null
  const out = groups.map((g) => parseInt(g, 16))
  return out.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffff) ? null : out
}

const v4From = (hi: number, lo: number) => `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`

/** True for loopback, private, link-local, CGNAT, multicast and reserved addresses. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return isPrivateV4(ip)
  const g = v6Groups(ip)
  // Anything we cannot read is refused, never waved through.
  if (!g) return true

  const zeroTo = (n: number) => g.slice(0, n).every((x) => x === 0)
  // ::, ::1 and the rest of the IPv4-compatible block (::a.b.c.d).
  if (zeroTo(6)) return true
  // IPv4-mapped (::ffff:a.b.c.d) — judged as the IPv4 address it carries.
  if (zeroTo(5) && g[5] === 0xffff) return isPrivateV4(v4From(g[6], g[7]))
  // NAT64 (64:ff9b::/96 and the local-use 64:ff9b:1::/48).
  if (g[0] === 0x64 && g[1] === 0xff9b) {
    if (g[2] === 1) return true
    if (g.slice(2, 6).every((x) => x === 0)) return isPrivateV4(v4From(g[6], g[7]))
  }
  // 6to4 (2002:AABB:CCDD::/48) carries an IPv4 address in the next 32 bits.
  if (g[0] === 0x2002) return isPrivateV4(v4From(g[1], g[2]))
  // Teredo and documentation ranges: never a real public web server.
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8)) return true
  return (
    (g[0] & 0xfe00) === 0xfc00 || // unique local fc00::/7
    (g[0] & 0xffc0) === 0xfe80 || // link-local fe80::/10
    (g[0] & 0xffc0) === 0xfec0 || // site-local fec0::/10 (deprecated)
    (g[0] & 0xff00) === 0xff00    // multicast ff00::/8
  )
}

/**
 * The body as text, stopped at `maxBytes`. `res.text()` reads the whole
 * response into memory first, so a link to a multi-gigabyte file could take
 * the function down before any `.slice()` ran.
 */
export async function readTextCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return ""
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let out = ""
  let seen = 0
  try {
    while (seen < maxBytes) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = value.subarray(0, Math.max(0, maxBytes - seen))
      seen += chunk.byteLength
      out += decoder.decode(chunk, { stream: true })
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return out + decoder.decode()
}

async function assertPublic(u: URL): Promise<void> {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new BlockedUrlError("Only http and https links can be fetched")
  if (u.username || u.password) throw new BlockedUrlError("That address cannot be fetched")
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new BlockedUrlError("That address cannot be fetched")
  }
  let addresses: string[]
  if (isIP(host)) {
    addresses = [host]
  } else {
    try {
      addresses = (await lookup(host, { all: true, verbatim: true })).map((a) => a.address)
    } catch {
      throw new BlockedUrlError("That address could not be found")
    }
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new BlockedUrlError("That address cannot be fetched")
  }
}

/** fetch() for a user-supplied URL: public addresses only, redirects checked hop by hop. */
export async function fetchPublicUrl(raw: string | URL, init: Omit<RequestInit, "redirect"> = {}): Promise<Response> {
  let url = new URL(raw)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url)
    const res = await fetch(url, { ...init, redirect: "manual" })
    const location = res.headers.get("location")
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url)
      continue
    }
    return res
  }
  throw new BlockedUrlError("That link redirects too many times")
}
