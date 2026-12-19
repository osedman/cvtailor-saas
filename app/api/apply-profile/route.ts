/**
 * The Apply profile (PRD FR-C2, FR-F1–F4, FR-G1): the facts employers ask
 * for, exactly as the candidate typed them. One row per user.
 *
 * GET  the profile (empty defaults when there is none yet).
 * DELETE  the whole profile, at once (FR-F3).
 * PUT  any subset of its fields. Only the fields sent are changed; each fact
 *      is stamped with the date it was last typed. Nothing is inferred, and
 *      there is nowhere to store a diversity answer.
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { cleanProfile, type StoredProfile } from "@/lib/apply/pack"
import { badRequest, failed, readBody, signedIn, unauthorised } from "@/lib/apply/server"

export const maxDuration = 10

const COLUMNS =
  "phone, links, right_to_work, notice_period, salary, relocate, legal_name, address, education, languages, skills, sponsorship, over_18, previously_employed, heard_from, confirmed_at, updated_at"

const EMPTY = {
  phone: "", links: {}, right_to_work: {}, notice_period: "", salary: {}, relocate: "", legal_name: "", address: "",
  education: [], languages: [], skills: [], sponsorship: "", over_18: "", previously_employed: "", heard_from: "", confirmed_at: {}, updated_at: null,
}

async function GET_handler() {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const { data, error } = await s.supabase.from("apply_profiles").select(COLUMNS).eq("user_id", s.user.id).maybeSingle()
    if (error) throw error
    return NextResponse.json({ profile: data ?? EMPTY, exists: !!data })
  } catch (e) {
    return failed("load profile", e)
  }
}

async function PUT_handler(req: NextRequest) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const body = await readBody(req)
    const { data: previous, error: pErr } = await s.supabase.from("apply_profiles").select(COLUMNS).eq("user_id", s.user.id).maybeSingle()
    if (pErr) throw pErr
    const fields = cleanProfile(body, (previous ?? {}) as StoredProfile)
    if (Object.keys(fields).length === 0) return badRequest("Nothing to save.")
    const { data, error } = await s.supabase
      .from("apply_profiles")
      .upsert({ ...fields, user_id: s.user.id, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      .select(COLUMNS)
      .single()
    if (error) throw error
    return NextResponse.json({ profile: data, exists: true })
  } catch (e) {
    return failed("save profile", e)
  }
}

/** FR-F3: deleting is immediate. Packs keep the answers already drafted. */
async function DELETE_handler() {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const { error } = await s.supabase.from("apply_profiles").delete().eq("user_id", s.user.id)
    if (error) throw error
    return NextResponse.json({ profile: EMPTY, exists: false })
  } catch (e) {
    return failed("delete profile", e)
  }
}

export const GET = withTiming("/api/apply-profile", "GET", GET_handler)
export const DELETE = withTiming("/api/apply-profile", "DELETE", DELETE_handler)
export const PUT = withTiming("/api/apply-profile", "PUT", PUT_handler)
