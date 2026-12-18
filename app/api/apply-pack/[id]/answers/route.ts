/**
 * Apply Pack: draft the answers (PRD FR-C1–C5).
 *
 * POST { cv }
 *   Facts from the Apply profile, free text drafted from the CV with cited
 *   lines, equal-opportunity questions left to the candidate. Runs alongside
 *   the tailor. Answers the candidate already edited are kept.
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { checkRateLimit } from "@/lib/rate-limit"
import { buildAnswers, needsYou, type ApplyProfile } from "@/lib/apply/answers"
import { badRequest, failed, loadPack, notFound, readBody, signedIn, unauthorised } from "@/lib/apply/server"

export const maxDuration = 120

const CV_MAX = 30_000

async function POST_handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const pack = await loadPack(s.supabase, s.user.id, (await params).id)
    if (!pack) return notFound()
    const body = await readBody(req)
    const cv = typeof body.cv === "string" ? body.cv.trim() : ""
    if (cv.length < 100) return badRequest("We need your CV to draft the answers.")
    if (cv.length > CV_MAX) return badRequest("That CV is too long (30,000 characters at most).")

    const limited = await checkRateLimit(s.user.id, "ai")
    if (limited) return limited

    const { data: profile, error: pErr } = await s.supabase.from("apply_profiles").select("*").eq("user_id", s.user.id).maybeSingle()
    if (pErr) throw pErr

    const built = await buildAnswers({ job: pack.job, questions: pack.questions ?? [], profile: (profile ?? {}) as ApplyProfile, cv })

    // A rebuild must not throw away the candidate's own edits.
    const edited = new Map((pack.answers ?? []).filter((a) => a.edited).map((a) => [a.question, a]))
    const answers = built.map((a) => {
      const mine = edited.get(a.question)
      return mine && mine.kind === a.kind ? { ...mine, id: a.id } : a
    })

    const { error } = await s.supabase.from("apply_packs").update({ answers, updated_at: new Date().toISOString() }).eq("id", pack.id).eq("user_id", s.user.id)
    if (error) throw error
    return NextResponse.json({ answers, needsYou: needsYou(answers) })
  } catch (e) {
    return failed("draft answers", e)
  }
}

export const POST = withTiming("/api/apply-pack/[id]/answers", "POST", POST_handler)
