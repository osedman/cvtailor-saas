/**
 * Apply Pack: start a pack, list recent packs (PRD FR-A1–A6).
 *
 * POST { url } | { text } | { url, text }
 *   Reads the job (public board APIs, published JobPosting data, or the
 *   page's own text where robots.txt allows; never a site whose terms forbid it), and opens a pack in `building`. The same
 *   link within 30 days reopens the pack it already made. A link that can't
 *   be read answers 422 with the reader's own message and `fallback: "paste"`,
 *   so the page can ask for the description instead; sending { url, text }
 *   then keeps the link for "Open application".
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { checkRateLimit } from "@/lib/rate-limit"
import { normalizeJobUrl } from "@/lib/job-url"
import { pastedJob, readJobLink, type ReadJob } from "@/lib/apply/job-reader"
import { MAX_JOB_TEXT, MIN_JOB_TEXT, PACK_WINDOW_DAYS } from "@/lib/apply/pack"
import { urlHash } from "@/lib/apply/url-hash"
import { PACK_COLUMNS, badRequest, failed, publicPack, readBody, signedIn, unauthorised, type PackRow } from "@/lib/apply/server"

export const maxDuration = 30

async function GET_handler() {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const { data, error } = await s.supabase
      .from("apply_packs")
      .select("id, job_url, job, status, created_at, applied_at, tailor_history_id")
      .eq("user_id", s.user.id)
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(20)
    if (error) throw error
    const packs = (data ?? []).map((p) => {
      const job = (p.job ?? {}) as Partial<ReadJob>
      return { id: p.id, status: p.status, created_at: p.created_at, applied_at: p.applied_at, job_url: p.job_url, title: job.title ?? "", company: job.company ?? "", location: job.location ?? "" }
    })
    return NextResponse.json({ packs })
  } catch (e) {
    return failed("list packs", e)
  }
}

async function POST_handler(req: NextRequest) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const body = await readBody(req)
    const rawUrl = typeof body.url === "string" ? body.url.trim() : ""
    const text = typeof body.text === "string" ? body.text.trim() : ""
    if (!rawUrl && !text) return badRequest("Paste a job link, or the job description.")
    if (text && text.length < MIN_JOB_TEXT) return badRequest("That's too short to be a job description. Paste the whole advert.")
    if (text.length > MAX_JOB_TEXT) return badRequest("That's too long. Paste just the job description (up to 20,000 characters).")

    const url = rawUrl ? normalizeJobUrl(rawUrl) : null
    if (rawUrl && !url && !text) {
      return NextResponse.json({ error: "That doesn't look like a link. Paste the job description instead.", reason: "invalid_url", fallback: "paste" }, { status: 422 })
    }
    const hash = url ? urlHash(url) : null

    // FR-A6: the same link within 30 days reopens its pack.
    if (hash) {
      const since = new Date(Date.now() - PACK_WINDOW_DAYS * 86_400_000).toISOString()
      const { data: existing, error } = await s.supabase
        .from("apply_packs")
        .select(PACK_COLUMNS)
        .eq("user_id", s.user.id)
        .eq("url_hash", hash)
        .in("status", ["building", "ready", "applied"])
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      if (existing) return NextResponse.json({ pack: publicPack(existing as PackRow), existing: true })
    }

    const limited = await checkRateLimit(s.user.id, "ai")
    if (limited) return limited

    let job: ReadJob
    if (text) {
      job = pastedJob(text)
    } else {
      const outcome = await readJobLink(rawUrl)
      if (!outcome.ok) {
        return NextResponse.json({ error: outcome.message, reason: outcome.reason, fallback: "paste" }, { status: 422 })
      }
      job = { ...outcome.job, description: outcome.job.description.slice(0, MAX_JOB_TEXT) }
    }

    const insert = (readSource: string) =>
      s.supabase
        .from("apply_packs")
        .insert({
          user_id: s.user.id,
          job_url: url ? url.toString().slice(0, 500) : null,
          url_hash: hash,
          read_source: readSource,
          job,
          questions: job.questions,
          status: "building",
        })
        .select(PACK_COLUMNS)
        .single()
    let { data: row, error } = await insert(job.source)
    // Until migration 20261222120000 has run, the column refuses "page_text"
    // (check violation 23514). The pack is still made; `job.source` keeps the truth.
    if (error?.code === "23514" && job.source === "page_text") ({ data: row, error } = await insert("jobposting"))
    if (error) throw error
    return NextResponse.json({ pack: publicPack(row as PackRow), existing: false })
  } catch (e) {
    return failed("start pack", e)
  }
}

export const GET = withTiming("/api/apply-pack", "GET", GET_handler)
export const POST = withTiming("/api/apply-pack", "POST", POST_handler)
