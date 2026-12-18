/**
 * Apply Pack: "paste the form's questions" (PRD FR-G2).
 *
 * POST { text, cv? }
 *   One question per line. Drafted under the same rules as the rest of the
 *   pack and added to it; nothing already there is changed. The CV is the one
 *   the pack was tailored from unless one is sent.
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { checkRateLimit } from "@/lib/rate-limit"
import { buildAnswers, needsYou, type ApplyProfile } from "@/lib/apply/answers"
import { mergeAnswers, parsePastedQuestions } from "@/lib/apply/pack"
import { badRequest, failed, loadPack, notFound, readBody, signedIn, unauthorised } from "@/lib/apply/server"

export const maxDuration = 120

async function POST_handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const pack = await loadPack(s.supabase, s.user.id, (await params).id)
    if (!pack) return notFound()
    const body = await readBody(req)
    const text = typeof body.text === "string" ? body.text.slice(0, 12_000) : ""
    const added = parsePastedQuestions(text, pack.questions ?? [])
    if (added.length === 0) return badRequest("We couldn't find a new question there. Paste one question per line.")

    let cv = typeof body.cv === "string" ? body.cv.trim().slice(0, 30_000) : ""
    if (!cv && pack.tailor_history_id) {
      const { data } = await s.supabase.from("tailor_history").select("original_cv").eq("id", pack.tailor_history_id).eq("user_id", s.user.id).maybeSingle()
      cv = typeof data?.original_cv === "string" ? data.original_cv : ""
    }
    if (cv.length < 100) return badRequest("We need your CV to draft these. Build the pack first.")

    const limited = await checkRateLimit(s.user.id, "ai")
    if (limited) return limited

    const { data: profile, error: pErr } = await s.supabase.from("apply_profiles").select("*").eq("user_id", s.user.id).maybeSingle()
    if (pErr) throw pErr

    const drafted = await buildAnswers({ job: pack.job, questions: added, profile: (profile ?? {}) as ApplyProfile, cv, standard: false })
    const answers = mergeAnswers(pack.answers ?? [], drafted)
    const questions = [...(pack.questions ?? []), ...added.map((q) => ({ ...q, pasted: true }))]

    const { error } = await s.supabase.from("apply_packs").update({ answers, questions, updated_at: new Date().toISOString() }).eq("id", pack.id).eq("user_id", s.user.id)
    if (error) throw error
    return NextResponse.json({ answers, added: answers.length - (pack.answers ?? []).length, needsYou: needsYou(answers) })
  } catch (e) {
    return failed("add questions", e)
  }
}

export const POST = withTiming("/api/apply-pack/[id]/questions", "POST", POST_handler)
