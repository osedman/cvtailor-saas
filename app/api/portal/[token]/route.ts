/**
 * The client portal — the only anonymous surface in the agency product.
 *
 * The raw token in the URL is never stored: it is hashed and matched against
 * submission_recipients.token_hash, so a leaked database cannot mint working
 * links, and each named recipient is individually revocable. The response is
 * the submission snapshot AS DISCLOSED — built field by field from the
 * switches the recruiter froze into it (lib/agency/snapshot-disclosure.ts).
 * Until 29 Sep 2026 this returned the raw snapshot, so a name-withheld
 * candidate's name, and scores, evidence, notes and logistics the recruiter
 * had switched off, all reached the browser. No internal state (recruiter
 * notes beyond the narrative they chose to send, rejected candidates,
 * overrides, audit) is reachable from here.
 *
 * POST records a client action (interview / approve / decline / question).
 * Actions are signals to the recruiter and never change shortlist state —
 * a decline flags for attention; it cannot remove or hide a candidate.
 */

import { createHash } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { agencyAdmin, writeAudit } from "@/lib/agency/db"
import { disclosePortalSnapshot } from "@/lib/agency/snapshot-disclosure"
import { withTiming } from "@/lib/server-timing"

export const maxDuration = 15

const MAX_ACTIONS_PER_RECIPIENT = 50

async function resolveRecipient(token: string) {
  if (!token || token.length < 16 || token.length > 64) return null
  const admin = agencyAdmin()
  const hash = createHash("sha256").update(token).digest("hex")
  const { data } = await admin
    .from("submission_recipients")
    .select("id, agency_id, submission_id, contact_id, expires_at, revoked_at, first_opened_at")
    .eq("token_hash", hash)
    .maybeSingle()
  if (!data) return null
  if (data.revoked_at) return null
  if (new Date(data.expires_at).getTime() < Date.now()) return null
  return { admin, recipient: data }
}

async function GET_handler(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const resolved = await resolveRecipient(token)
    if (!resolved) {
      return NextResponse.json({ error: "This link is no longer valid" }, { status: 404 })
    }
    const { admin, recipient } = resolved

    const [{ data: submission }, { data: agency }, { data: contact }] = await Promise.all([
      admin
        .from("submissions")
        .select("snapshot, generated_at, role_id")
        .eq("id", recipient.submission_id)
        .single(),
      admin.from("agencies").select("name").eq("id", recipient.agency_id).single(),
      admin.from("client_contacts").select("full_name, company").eq("id", recipient.contact_id).single(),
    ])

    const now = new Date().toISOString()
    await admin
      .from("submission_recipients")
      .update({
        last_opened_at: now,
        ...(recipient.first_opened_at ? {} : { first_opened_at: now }),
      })
      .eq("id", recipient.id)

    return NextResponse.json({
      snapshot: disclosePortalSnapshot(submission?.snapshot),
      generated_at: submission?.generated_at,
      agency: agency?.name ?? "",
      viewer: { name: contact?.full_name ?? "", company: contact?.company ?? "" },
    })
  } catch (error) {
    // Unauthenticated doorway: never the database's words (Postgres quotes row
    // values, and these rows hold names and addresses), and name/code only in
    // the log.
    console.error("[portal] failed", {
      name: error instanceof Error ? error.name : typeof error,
      code: (error as { code?: string })?.code,
    })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}

async function POST_handler(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const resolved = await resolveRecipient(token)
    if (!resolved) {
      return NextResponse.json({ error: "This link is no longer valid" }, { status: 404 })
    }
    const { admin, recipient } = resolved

    const body = await req.json()
    const action = body?.action
    if (!["interview", "approve", "decline", "question"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }
    const candidateRef = typeof body?.candidate_ref === "string" ? body.candidate_ref.slice(0, 20) : ""
    if (!candidateRef) {
      return NextResponse.json({ error: "candidate_ref required" }, { status: 400 })
    }
    const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : ""

    const { count } = await admin
      .from("client_actions")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", recipient.id)
    if ((count ?? 0) >= MAX_ACTIONS_PER_RECIPIENT) {
      return NextResponse.json({ error: "Action limit reached for this link" }, { status: 429 })
    }

    // Resolve the live candidate row when it still exists; the denormalised
    // ref keeps the record meaningful after purge.
    const { data: submission } = await admin
      .from("submissions")
      .select("role_id, snapshot")
      .eq("id", recipient.submission_id)
      .single()

    // Only someone this client was actually sent. The ref used to be taken
    // as given, and the wave release invites from these rows — so a portal
    // link could request an interview for a candidate who was never on its
    // shortlist (security sweep, 29 Dec 2026).
    const sent = disclosePortalSnapshot(submission?.snapshot)?.shortlisted ?? []
    if (!sent.some((e) => e.ref === candidateRef)) {
      return NextResponse.json({ error: "That candidate is not on this shortlist" }, { status: 400 })
    }

    const { data: candidate } = submission
      ? await admin
          .from("candidates")
          .select("id")
          .eq("agency_id", recipient.agency_id)
          .eq("role_id", submission.role_id)
          .eq("ref", candidateRef)
          .maybeSingle()
      : { data: null }

    const { error } = await admin.from("client_actions").insert({
      agency_id: recipient.agency_id,
      recipient_id: recipient.id,
      candidate_id: candidate?.id ?? null,
      candidate_ref: candidateRef,
      action,
      message,
    })
    if (error) throw error

    await writeAudit(admin, {
      agencyId: recipient.agency_id,
      roleId: submission?.role_id ?? null,
      candidateId: candidate?.id ?? null,
      entityType: "submission",
      entityRef: candidateRef,
      action: `client_${action}`,
      toValue: message ? { message } : undefined,
    })

    return NextResponse.json({ recorded: true }, { status: 201 })
  } catch (error) {
    // Unauthenticated doorway: never the database's words (Postgres quotes row
    // values, and these rows hold names and addresses), and name/code only in
    // the log.
    console.error("[portal] failed", {
      name: error instanceof Error ? error.name : typeof error,
      code: (error as { code?: string })?.code,
    })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const GET = withTiming("/api/portal/[token]", "GET", GET_handler)
export const POST = withTiming("/api/portal/[token]", "POST", POST_handler)
