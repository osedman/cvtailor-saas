/**
 * One Apply Pack.
 *
 * GET    the pack, with its tailored CV when there is one.
 * PATCH  one of:
 *   { tailorHistoryId }        the tailor finished: link it, mark the pack
 *                              ready and add its tracker card (status "saved").
 *   { answer: { id, text } }   the candidate edited an answer. Marked edited;
 *                              for a fact, `saveToProfile` names the profile
 *                              field the page may offer to save it to.
 *   { failed: true }           the build could not finish.
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { editAnswer, trackerCard } from "@/lib/apply/pack"
import { PACK_COLUMNS, badRequest, failed, isUuid, loadPack, notFound, publicPack, readBody, signedIn, unauthorised, type PackRow } from "@/lib/apply/server"

export const maxDuration = 15

type Ctx = { params: Promise<{ id: string }> }

async function GET_handler(_req: NextRequest, { params }: Ctx) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const pack = await loadPack(s.supabase, s.user.id, (await params).id)
    if (!pack) return notFound()
    let tailor: unknown = null
    if (pack.tailor_history_id) {
      const { data } = await s.supabase
        .from("tailor_history")
        .select("id, job_title, company_name, match_score, result")
        .eq("id", pack.tailor_history_id)
        .eq("user_id", s.user.id)
        .maybeSingle()
      tailor = data ?? null
    }
    return NextResponse.json({ pack: publicPack(pack), tailor })
  } catch (e) {
    return failed("load pack", e)
  }
}

async function PATCH_handler(req: NextRequest, { params }: Ctx) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const pack = await loadPack(s.supabase, s.user.id, (await params).id)
    if (!pack) return notFound()
    const body = await readBody(req)
    const now = new Date().toISOString()

    if (body.answer && typeof body.answer === "object") {
      const a = body.answer as { id?: unknown; text?: unknown }
      if (typeof a.id !== "string" || typeof a.text !== "string") return badRequest("Send the answer's id and its text.")
      const edit = editAnswer(pack.answers ?? [], a.id, a.text)
      if (!edit.ok) {
        if (edit.reason === "not_found") return NextResponse.json({ error: "We couldn't find that answer." }, { status: 404 })
        if (edit.reason === "too_long") return badRequest("That answer is too long to save.")
        return badRequest("Tailr never stores answers to equal-opportunity questions. Answer this one on the form.")
      }
      const { error } = await s.supabase.from("apply_packs").update({ answers: edit.answers, updated_at: now }).eq("id", pack.id).eq("user_id", s.user.id)
      if (error) throw error
      const saveToProfile = edit.answer.kind === "fact" && edit.answer.key && edit.answer.answer ? edit.answer.key : null
      return NextResponse.json({ answer: edit.answer, saveToProfile })
    }

    if (body.failed === true) {
      if (pack.status !== "building") return NextResponse.json({ pack: publicPack(pack) })
      const { data, error } = await s.supabase
        .from("apply_packs").update({ status: "failed", error: "build_failed", updated_at: now })
        .eq("id", pack.id).eq("user_id", s.user.id).select(PACK_COLUMNS).single()
      if (error) throw error
      return NextResponse.json({ pack: publicPack(data as PackRow) })
    }

    if (body.tailorHistoryId !== undefined) {
      if (!isUuid(body.tailorHistoryId)) return badRequest("That tailored CV isn't one of yours.")
      // Read as the user: someone else's run is not found.
      const { data: history, error: hErr } = await s.supabase
        .from("tailor_history")
        .select("id, job_title, company_name, match_score, result")
        .eq("id", body.tailorHistoryId)
        .eq("user_id", s.user.id)
        .maybeSingle()
      if (hErr) throw hErr
      if (!history) return badRequest("That tailored CV isn't one of yours.")

      // The reader may not know the title or company of a pasted advert; the
      // tailor does. Fill only what is empty.
      const job = { ...pack.job }
      if (!job.title && history.job_title) job.title = history.job_title
      if (!job.company && history.company_name) job.company = history.company_name

      let trackerId = pack.tracker_id
      if (trackerId) {
        const { data: card } = await s.supabase.from("job_tracker").select("id").eq("id", trackerId).eq("user_id", s.user.id).maybeSingle()
        if (!card) trackerId = null
      }
      if (!trackerId) {
        const { data: last } = await s.supabase
          .from("job_tracker").select("position").eq("user_id", s.user.id).eq("status", "saved")
          .order("position", { ascending: false }).limit(1).maybeSingle()
        const position = typeof last?.position === "number" ? last.position + 1 : 0
        const { data: card, error: cErr } = await s.supabase
          .from("job_tracker")
          .insert({ ...trackerCard({ id: pack.id, job_url: pack.job_url, job }, history, position), user_id: s.user.id })
          .select("id")
          .single()
        if (cErr) throw cErr
        trackerId = card.id
      }

      const status = pack.status === "applied" ? "applied" : "ready"
      const { data, error } = await s.supabase
        .from("apply_packs")
        .update({ tailor_history_id: history.id, tracker_id: trackerId, job, status, error: null, updated_at: now })
        .eq("id", pack.id).eq("user_id", s.user.id).select(PACK_COLUMNS).single()
      if (error) throw error
      return NextResponse.json({ pack: publicPack(data as PackRow), tailor: history })
    }

    return badRequest("Nothing to update.")
  } catch (e) {
    return failed("update pack", e)
  }
}

export const GET = withTiming("/api/apply-pack/[id]", "GET", GET_handler)
export const PATCH = withTiming("/api/apply-pack/[id]", "PATCH", PATCH_handler)
