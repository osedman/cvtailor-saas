/**
 * The candidate's side of an interview booking.
 *
 * The candidate picks the time (11 Sep 2026) — booking takes the slot off the client's
 * diary, and offering the candidate a menu would hold three of the client's
 * windows hostage while somebody thinks about it. What the candidate gets is
 * the right to confirm it, decline it, and put it in their calendar.
 *
 * One token, one round, no account: a candidate should not have to make a
 * login to answer a question about their own week. The token is stored as a
 * SHA-256 hash beside consent's, so a leaked backup is not a set of live links
 * into people's interviews.
 *
 * DECLINING IS NOT WITHDRAWING. It cancels this meeting and gives the slot
 * back to the client's board — the mirror of the promise the recruiter screen
 * already makes — and it says nothing about the role. `candidate_response` is
 * kept separate from `status` precisely so the trail can tell "they said no to
 * Thursday" from "we called it off", and no query may read a decline as
 * leaving the process.
 */

import { createHash, randomBytes } from "crypto"
import { sendEmail } from "@/lib/email"
import { agencyNoticeFrom } from "@/lib/email-senders"
import { getAppOrigin } from "@/lib/site-url"
import { buildIcs } from "@/lib/ics"
import { agencyAdmin, writeAudit, type AgencyClient } from "./db"
import { contactsTiedToRole, slotIsForRole } from "./role-contacts"
import { getInterviewSettings } from "./interview-settings"
import { notify } from "./notify"

export type BookingState = "invited" | "confirmed" | "declined" | "cancelled" | "unknown"

/**
 * Why a candidate was shown no times.
 *
 * `unbookable` folds "too soon" and "too short" together deliberately: both
 * mean the window exists but cannot be taken online, both are the desk's
 * settings rather than anything the candidate did, and splitting them would
 * describe the client's diary more precisely than a candidate needs.
 */
export type NoWindowsReason = "none_offered" | "all_taken" | "unbookable"

export interface BookingView {
  state: BookingState
  /** Named deliberately: you cannot ask somebody to give up a morning without
   * telling them who they are meeting. The data-protection notice withholds
   * the client company; this does not, and that is a considered exception. */
  company: string
  agencyName: string
  roundNumber: number
  scheduledAt: string | null
  durationMinutes: number
  /** Present only once confirmed. A live meeting URL sitting in an
   * unconfirmed inbox is a call somebody can walk into unannounced. */
  meetingUrl: string | null
  /**
   * How and where (frame 37, 2 Oct 2026). The booking page used to say
   * "Video call" whatever the client chose. For an in-person interview the
   * ADDRESS is shown before confirming — so the journey can be judged — and
   * the floor or room and the arrival instructions only once confirmed
   * (Ose, 2 Oct), the same rule as the joining link.
   */
  venue: { kind: "video" | "phone" | "in_person"; address: string; room: string; arrival: string }
  /**
   * SELF-BOOKING (11 Sep 2026, Ose: "candidates self-book, the recruiter
   * just has visibility"). A round invited with no slot yet is an invitation
   * to CHOOSE — these are the windows still open on the role, in ISO, for
   * the doorway to render in the candidate's own timezone. Empty once a
   * time is held, because there is then nothing to choose.
   */
  openWindows: Array<{ slotId: string; start: string; end: string }>
  /**
   * WHY there are no windows, when there are none.
   *
   * The doorway had exactly one empty-state sentence — "Every time has been
   * taken" — but listOpenWindows excludes a window for three different
   * reasons, and only one of them is "taken". On 15 Sep 2026 every remaining
   * window on staging was merely inside the minimum-notice cutoff, so three
   * candidates holding a live invitation were told a thing that was not
   * true. An absence must not be explained by guessing at its cause.
   *
   * `null` whenever windows were not asked for, or some were found.
   */
  noWindowsBecause: NoWindowsReason | null
  /** True when this candidate still has to pick a time. */
  needsChoice: boolean
  /** Whether they may move a time they already hold, and the reason if not. */
  reschedule: { allowed: boolean; because: string }
}

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex")
}

/** Mint a booking link for a round. Returns the raw token exactly once. */
export async function mintBookingToken(admin: AgencyClient, roundId: string): Promise<string> {
  const raw = randomBytes(24).toString("base64url")
  const { error } = await admin
    .from("interview_rounds")
    .update({ booking_token_hash: hashToken(raw) })
    .eq("id", roundId)
  if (error) throw error
  return raw
}

export function bookingUrl(rawToken: string): string {
  // The candidate's own doorway, on the consumer origin like /consent and
  // /rights — somebody answering a question about their week should not land
  // on a domain branded for the agency asking it.
  return `${getAppOrigin()}/booking/${rawToken}`
}

async function loadByToken(admin: AgencyClient, rawToken: string) {
  const { data } = await admin
    .from("interview_rounds")
    .select(
      "id, agency_id, role_id, candidate_id, contact_id, round_number, slot_id, scheduled_at, duration_minutes, meeting_url, status, candidate_response, rescheduled_count"
    )
    .eq("booking_token_hash", hashToken(rawToken))
    .maybeSingle()
  return data
}

/** What the doorway renders. Reveals nothing a candidate is not entitled to. */
export async function peekBooking(rawToken: string): Promise<BookingView> {
  const admin = agencyAdmin()
  const round = await loadByToken(admin, rawToken)
  if (!round) {
      return {
      state: "unknown", company: "", agencyName: "", roundNumber: 0,
      scheduledAt: null, durationMinutes: 0, meetingUrl: null,
      venue: { kind: "video", address: "", room: "", arrival: "" },
      openWindows: [], noWindowsBecause: null, needsChoice: false,
      reschedule: { allowed: false, because: "" },
    }
  }

  const [{ data: agency }, { data: contact }, { settings: rules }] = await Promise.all([
    admin.from("agencies").select("name, notice_from_name").eq("id", round.agency_id as string).maybeSingle(),
    admin.from("client_contacts").select("company").eq("id", round.contact_id as string).maybeSingle(),
    getInterviewSettings(round.agency_id as string, round.role_id as string),
  ])

  const confirmed = round.candidate_response === "confirmed"
  const state: BookingState =
    round.status === "cancelled"
      ? round.candidate_response === "declined" ? "declined" : "cancelled"
      : confirmed
        ? "confirmed"
        : "invited"

  // Nothing to choose once a time is held, declined or cancelled — unless
  // they are allowed to move it, in which case the alternatives are exactly
  // the same list.
  const reschedule = await mayReschedule(admin, round, new Date())
  const needsChoice = state === "invited" && !round.slot_id
  const showWindows = needsChoice || (state === "confirmed" && reschedule.allowed)
  const open = showWindows
    ? await listOpenWindows(admin, round.agency_id as string, round.role_id as string)
    : { windows: [], reason: null as NoWindowsReason | null }
  const openWindows = open.windows

  return {
    state,
    company: (contact?.company as string) ?? "",
    agencyName: (agency?.notice_from_name as string) || (agency?.name as string) || "your recruiter",
    roundNumber: (round.round_number as number) ?? 1,
    scheduledAt: (round.scheduled_at as string) ?? null,
    durationMinutes: (round.duration_minutes as number) ?? 45,
    // Withheld until confirmed, on purpose.
    meetingUrl: confirmed ? ((round.meeting_url as string) || null) : null,
    venue: venueFor(rules, confirmed),
    openWindows,
    noWindowsBecause: showWindows && openWindows.length === 0 ? open.reason : null,
    needsChoice,
    reschedule,
  }
}

/**
 * May this candidate move their own interview?
 *
 * The policy is the client's (`reschedule_policy`), the allowance is a count
 * (`reschedule_limit`), and `until_notice` means what the candidate was
 * promised: up to the same notice period they were owed before it. Every
 * refusal carries its reason, because "you cannot" with no explanation is
 * the thing that makes somebody email a recruiter.
 */
async function mayReschedule(
  admin: AgencyClient,
  round: Record<string, unknown>,
  now: Date
): Promise<{ allowed: boolean; because: string }> {
  if (round.status === "cancelled" || round.candidate_response !== "confirmed" || !round.scheduled_at) {
    return { allowed: false, because: "" }
  }
  // A held interview, or one whose time has passed, cannot be moved: under
  // the "anytime" policy an old link could rewrite a written-up round's time
  // and take a new window (21 Sep 2026).
  if (round.status === "completed" || Date.parse(round.scheduled_at as string) <= now.getTime()) {
    return { allowed: false, because: "This interview has already happened." }
  }
  const { settings } = await getInterviewSettings(round.agency_id as string, round.role_id as string)
  if (settings.reschedulePolicy === "none") {
    return { allowed: false, because: "This interview cannot be moved online — reply to your recruiter if you need to." }
  }
  const used = (round.rescheduled_count as number) ?? 0
  if (used >= settings.rescheduleLimit) {
    return {
      allowed: false,
      because:
        settings.rescheduleLimit === 0
          ? "This interview cannot be moved online — reply to your recruiter if you need to."
          : "You have already moved this interview. Your recruiter can help if something has changed.",
    }
  }
  if (settings.reschedulePolicy === "until_notice") {
    const cutoff = Date.parse(round.scheduled_at as string) - settings.minNoticeHours * 3_600_000
    if (now.getTime() > cutoff) {
      return { allowed: false, because: "It is too close to the interview to move it here — please reply to your recruiter." }
    }
  }
  return { allowed: true, because: "" }
}

export type RescheduleOutcome = ClaimOutcome | "not_allowed"

/**
 * Move a confirmed interview to another window.
 *
 * Releasing and claiming are one operation on purpose. Releasing first would
 * hand the old window to somebody else while this candidate is still mid-
 * click, and a failed claim would leave them with nothing at all — so the
 * new window is taken first, and only then is the old one let go.
 */
export async function rescheduleBooking(rawToken: string, slotId: string): Promise<RescheduleOutcome> {
  const admin = agencyAdmin()
  const round = await loadByToken(admin, rawToken)
  if (!round) return "not_found"

  const allowed = await mayReschedule(admin, round, new Date())
  if (!allowed.allowed) return "not_allowed"

  const { windows: open } = await listOpenWindows(admin, round.agency_id as string, round.role_id as string)
  const window = open.find((w) => w.slotId === slotId)
  if (!window) return whyNotOpen(admin, round.agency_id as string, round.role_id as string, slotId)

  const previousSlot = round.slot_id as string
  if (previousSlot === slotId) return "already_booked"

  // Take the new window before letting the old one go: the other order can
  // leave somebody with neither.
  const { data: moved, error } = await admin
    .from("interview_rounds")
    .update({
      slot_id: slotId,
      scheduled_at: window.start,
      // A new time is owed a fresh reminder.
      pre_reminded_at: null,
      rescheduled_count: ((round.rescheduled_count as number) ?? 0) + 1,
    })
    .eq("id", round.id as string)
    .eq("slot_id", previousSlot)
    .select("id")
  if (error) {
    if ((error as { code?: string }).code === "23505") return "taken"
    throw error
  }
  // Zero rows is not success: another tab moved it first (21 Sep 2026).
  if (!moved || moved.length === 0) return "already_booked"

  const { data: candidate } = await admin
    .from("candidates")
    .select("ref")
    .eq("id", round.candidate_id as string)
    .maybeSingle()
  const ref = (candidate?.ref as string) ?? ""

  await writeAudit(admin, {
    agencyId: round.agency_id as string,
    roleId: round.role_id as string,
    candidateId: round.candidate_id as string,
    actorId: null,
    entityType: "round",
    entityRef: ref,
    action: "booking_rescheduled",
    reason: "candidate moved their own interview",
    toValue: { round_id: round.id, from_slot: previousSlot, to_slot: slotId },
  })

  await notify(admin, {
    kind: "booking_answered",
    agencyId: round.agency_id as string,
    actorId: null,
    roleId: round.role_id as string,
    candidateRef: ref,
  })

  return "claimed"
}

/**
 * The windows still open on a role: offered, not revoked, not already held
 * by a round, far enough ahead to respect the notice the rules promise, and
 * long enough for the interview.
 *
 * A window offered against another role is not on offer here; one offered
 * against no role is on offer for all, which is how the hiring manager's
 * general diary works.
 */
async function listOpenWindows(
  admin: AgencyClient,
  agencyId: string,
  roleId: string
): Promise<{ windows: Array<{ slotId: string; start: string; end: string }>; reason: NoWindowsReason | null }> {
  const { settings } = await getInterviewSettings(agencyId, roleId)
  const notFor = new Date(Date.now() + settings.minNoticeHours * 3_600_000).toISOString()
  const duration = settings.durationMinutes * 60_000

  const [{ data: slots }, { data: taken }, roleContacts] = await Promise.all([
    admin
      .from("availability_slots")
      .select("id, role_id, contact_id, starts_at, ends_at")
      .eq("agency_id", agencyId)
      .is("revoked_at", null)
      .gt("starts_at", notFor)
      .order("starts_at", { ascending: true }),
    admin
      .from("interview_rounds")
      .select("slot_id")
      .eq("agency_id", agencyId)
      .neq("status", "cancelled")
      .not("slot_id", "is", null),
    contactsTiedToRole(admin, agencyId, roleId),
  ])
  const held = new Set((taken ?? []).map((r) => r.slot_id as string))
  const mine = (slots ?? []).filter((s) => slotIsForRole(s, roleId, roleContacts))
  const free = mine.filter((s) => !held.has(s.id as string))
  const windows = free
    .filter((s) => Date.parse(s.ends_at as string) - Date.parse(s.starts_at as string) >= duration)
    .map((s) => ({ slotId: s.id as string, start: s.starts_at as string, end: s.ends_at as string }))

  /* The reason, narrowed from the widest fact to the narrowest, so the
   * candidate is told the truest thing rather than the first thing:
   *   nothing on this role at all        -> none_offered
   *   everything on it is held           -> all_taken
   *   some remain but none can be taken  -> unbookable (too soon / too short)
   *
   * `mine` is filtered ONLY by role, so it still counts the windows this
   * query's `.gt(starts_at, notFor)` already dropped for being too soon —
   * which is exactly the case that produced the false "taken" message. */
  const anyOnRole = await countWindowsOnRole(admin, agencyId, roleId)
  const reason: NoWindowsReason | null =
    windows.length > 0 ? null
      : anyOnRole === 0 ? "none_offered"
        : free.length === 0 ? "all_taken"
          : "unbookable"
  return { windows, reason }
}

/** Every unrevoked window on this role, whatever its time — the denominator
 *  that tells "none were ever offered" apart from "none can be taken". */
async function countWindowsOnRole(admin: AgencyClient, agencyId: string, roleId: string): Promise<number> {
  const [{ data }, roleContacts] = await Promise.all([
    admin
      .from("availability_slots")
      .select("id, role_id, contact_id")
      .eq("agency_id", agencyId)
      .is("revoked_at", null),
    contactsTiedToRole(admin, agencyId, roleId),
  ])
  return (data ?? []).filter((s) => slotIsForRole(s, roleId, roleContacts)).length
}

export type ClaimOutcome = "claimed" | "taken" | "too_soon" | "gone" | "not_found" | "not_open" | "already_booked"

/**
 * Why a window the candidate chose is no longer on the list (30 Sep 2026).
 * `not_open` used to cover all of it, and the doorway read every one as
 * "just been taken" — including a window that had simply slid inside the
 * minimum-notice cutoff while the page sat open. Narrowed the same way
 * listOpenWindows narrows its empty state: held by someone → taken; still
 * free but too near → too_soon; anything else (revoked, another role, too
 * short) stays not_open.
 */
async function whyNotOpen(
  admin: AgencyClient,
  agencyId: string,
  roleId: string,
  slotId: string
): Promise<"taken" | "too_soon" | "not_open"> {
  const [{ data: slot }, { data: holder }, roleContacts] = await Promise.all([
    admin.from("availability_slots").select("id, role_id, contact_id, starts_at, revoked_at").eq("agency_id", agencyId).eq("id", slotId).maybeSingle(),
    admin.from("interview_rounds").select("id").eq("agency_id", agencyId).eq("slot_id", slotId).neq("status", "cancelled").limit(1),
    contactsTiedToRole(admin, agencyId, roleId),
  ])
  if (!slot || slot.revoked_at || !slotIsForRole(slot, roleId, roleContacts)) return "not_open"
  if ((holder ?? []).length > 0) return "taken"
  const { settings } = await getInterviewSettings(agencyId, roleId)
  const notFor = Date.now() + settings.minNoticeHours * 3_600_000
  return Date.parse(slot.starts_at as string) <= notFor ? "too_soon" : "not_open"
}

/**
 * The candidate takes a time.
 *
 * The race is settled by the database, not by checking first: the partial
 * unique index on (slot_id) where slot_id is not null means exactly one
 * round can hold a window, so two candidates clicking the same slot at the
 * same moment end with one claim and one honest "someone just took that".
 * Checking availability before writing would only narrow the window for the
 * race, never close it.
 */
export async function claimBookingSlot(rawToken: string, slotId: string): Promise<ClaimOutcome> {
  const admin = agencyAdmin()
  const round = await loadByToken(admin, rawToken)
  if (!round) return "not_found"
  if (round.status === "cancelled") return "gone"
  if (round.slot_id) return "already_booked"

  const { windows: open } = await listOpenWindows(admin, round.agency_id as string, round.role_id as string)
  const window = open.find((w) => w.slotId === slotId)
  if (!window) return whyNotOpen(admin, round.agency_id as string, round.role_id as string, slotId)

  const { settings } = await getInterviewSettings(round.agency_id as string, round.role_id as string)
  const { data: claimedRows, error } = await admin
    .from("interview_rounds")
    .update({
      slot_id: slotId,
      scheduled_at: window.start,
      duration_minutes: settings.durationMinutes,
      candidate_response: "confirmed",
      candidate_responded_at: new Date().toISOString(),
      // The client's standing joining link, if they gave one. Withheld from
      // the doorway until confirmed either way — this only stores it.
      ...(joiningLink(settings.locationKind, settings.locationDetail)
        ? { meeting_url: joiningLink(settings.locationKind, settings.locationDetail) }
        : {}),
    })
    .eq("id", round.id as string)
    .is("slot_id", null)
    .select("id")
  if (error) {
    // 23505: the index did its job and somebody else holds this window.
    if ((error as { code?: string }).code === "23505") return "taken"
    throw error
  }
  // Zero rows is not success. Two tabs, both clicked: the first took a slot,
  // this update matched nothing — and used to return "claimed" for the
  // window the candidate does NOT hold (21 Sep 2026).
  if (!claimedRows || claimedRows.length === 0) return "already_booked"

  const { data: candidate } = await admin
    .from("candidates")
    .select("ref")
    .eq("id", round.candidate_id as string)
    .maybeSingle()
  const ref = (candidate?.ref as string) ?? ""

  await writeAudit(admin, {
    agencyId: round.agency_id as string,
    roleId: round.role_id as string,
    candidateId: round.candidate_id as string,
    // The candidate is not an auth user; the action names who acted.
    actorId: null,
    entityType: "round",
    entityRef: ref,
    action: "booking_self_booked",
    reason: "candidate chose their time",
    toValue: { round_id: round.id, round_number: round.round_number, slot_id: slotId },
  })

  await notify(admin, {
    kind: "booking_answered",
    agencyId: round.agency_id as string,
    actorId: null,
    roleId: round.role_id as string,
    candidateRef: ref,
  })

  return "claimed"
}

export type BookingOutcome = "confirmed" | "declined" | "already_answered" | "not_found" | "gone"

/**
 * The candidate answers. Idempotent for a repeat of the same answer, because
 * people click twice and a second tap should not read as a change of mind.
 */
export async function respondToBooking(
  rawToken: string,
  answer: "confirmed" | "declined"
): Promise<BookingOutcome> {
  const admin = agencyAdmin()
  const round = await loadByToken(admin, rawToken)
  if (!round) return "not_found"

  if (round.candidate_response === answer) return answer
  if (round.status === "cancelled") return "gone"
  // An interview that has been HELD is not the candidate's to decline: a
  // hand-booked round left "pending" could be cancelled after its write-up,
  // sending the loop back to "to book" (21 Sep 2026).
  if (round.status === "completed") return "already_answered"
  if (round.candidate_response !== "pending") return "already_answered"

  const nowIso = new Date().toISOString()

  // Declining cancels THIS MEETING and releases the slot. slot_id must be
  // cleared in the same write: the unique index that prevents double-booking
  // is (slot_id) WHERE slot_id IS NOT NULL and is status-agnostic, so a
  // cancelled round keeping its slot_id would hold that window forever —
  // exactly the bug setRoundStatus() documents.
  const patch: Record<string, unknown> =
    answer === "declined"
      ? { candidate_response: "declined", candidate_responded_at: nowIso, status: "cancelled", slot_id: null, booking_token_hash: null }
      : { candidate_response: "confirmed", candidate_responded_at: nowIso }

  const { error } = await admin
    .from("interview_rounds")
    .update(patch)
    .eq("id", round.id as string)
    .eq("candidate_response", "pending")
  if (error) throw error

  const { data: candidate } = await admin
    .from("candidates")
    .select("ref")
    .eq("id", round.candidate_id as string)
    .maybeSingle()
  const ref = (candidate?.ref as string) ?? ""

  await writeAudit(admin, {
    agencyId: round.agency_id as string,
    roleId: round.role_id as string,
    candidateId: round.candidate_id as string,
    // The candidate is not an auth user; the action names who acted.
    actorId: null,
    entityType: "round",
    entityRef: ref,
    action: `booking_${answer}`,
    reason: "candidate decision",
    toValue: { round_id: round.id, round_number: round.round_number, slot_released: answer === "declined" },
  })

  // Tell the recruiter, or we have rebuilt the polling problem notifications
  // exist to solve. Agency-bound only — nothing here reaches the client.
  await notify(admin, {
    kind: "booking_answered",
    agencyId: round.agency_id as string,
    actorId: null,
    roleId: round.role_id as string,
    candidateRef: ref,
  })

  return answer
}

/**
 * The invitation itself: agency-branded, on the notices pattern rather than
 * the internal notification one, because this goes to a person rather than a
 * colleague.
 */
export async function sendBookingInvite(
  admin: AgencyClient,
  roundId: string,
  rawToken: string
): Promise<{ sent: boolean; reason?: string }> {
  const { data: round } = await admin
    .from("interview_rounds")
    .select("id, agency_id, role_id, contact_id, candidate_id, round_number, scheduled_at, duration_minutes")
    .eq("id", roundId)
    .maybeSingle()
  // This path states a time and attaches an .ics, so it genuinely needs one.
  // A round with no time is a SELF-BOOKING invitation and goes out through
  // sendSelfBookingInvite instead.
  if (!round?.scheduled_at) return { sent: false, reason: "no_time" }

  const [{ data: candidate }, { data: agency }, { data: contact }, { settings: rules }] = await Promise.all([
    admin.from("candidates").select("full_name, email").eq("id", round.candidate_id as string).maybeSingle(),
    admin.from("agencies").select("name, notice_from_name, notice_reply_to").eq("id", round.agency_id as string).maybeSingle(),
    admin.from("client_contacts").select("company").eq("id", round.contact_id as string).maybeSingle(),
    getInterviewSettings(round.agency_id as string, round.role_id as string),
  ])
  if (!candidate?.email) return { sent: false, reason: "no_contact_details" }
  // Not yet confirmed: the address only, never the floor or arrival notes.
  const address = venueFor(rules, false).address

  const agencyName = (agency?.notice_from_name as string) || (agency?.name as string) || "A recruitment agency"
  const company = (contact?.company as string) ?? ""
  const start = new Date(round.scheduled_at as string)
  const minutes = (round.duration_minutes as number) ?? 45
  const end = new Date(start.getTime() + minutes * 60_000)
  const url = bookingUrl(rawToken)

  const ics = buildIcs({
    uid: `tailr-round-${round.id}@gettailr.com`,
    start,
    end,
    summary: company ? `Interview — ${company}` : "Interview",
    description: `Arranged by ${agencyName}. Confirm or rearrange: ${url}`,
    ...(address ? { location: address } : {}),
    organiserName: agencyName,
    now: new Date(),
  })

  const result = await sendEmail({
    to: candidate.email as string,
    subject: company ? `Interview with ${company}` : "Your interview",
    html: bookingHtml({
      candidateName: (candidate.full_name as string) ?? "",
      agencyName,
      company,
      start,
      minutes,
      url,
      address,
    }),
    from: agencyNoticeFrom(agencyName),
    replyTo: (agency?.notice_reply_to as string) || undefined,
    attachments: [{ filename: "interview.ics", content: ics, contentType: "text/calendar" }],
  })

  return { sent: result.sent, reason: result.error ?? result.skipped }
}

// UK time, labelled. Formatted on the server with no zone, times came out in
// UTC — an hour early all summer (21 Sep 2026). The booking PAGE still shows
// the candidate's own zone; an email cannot know it, so it says which it is.
const EMAIL_TZ = "Europe/London"
function fmt(d: Date, minutes: number): string {
  const day = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: EMAIL_TZ })
  const from = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: EMAIL_TZ })
  const to = new Date(d.getTime() + minutes * 60_000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: EMAIL_TZ })
  return `${day}, ${from} – ${to} (UK time)`
}

export function bookingHtml(o: {
  candidateName: string
  agencyName: string
  company: string
  start: Date
  minutes: number
  url: string
  /** In person: the address, so the journey can be judged before confirming. */
  address?: string
}): string {
  const firstName = o.candidateName.split(" ")[0] || "there"
  const who = o.company ? escapeHtml(o.company) : "the company"
  return `
<div style="max-width:560px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;background:#fffdfa;color:#1e1813;padding:32px 28px;">
  <p style="margin:0 0 4px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#dc4f33;font-weight:700;">Your interview</p>
  <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;">A time has been held for you, ${escapeHtml(firstName)}.</h1>
  <p style="margin:0 0 16px;line-height:1.6;">${escapeHtml(o.agencyName)} has arranged an interview with ${who}. It is in the diary as:</p>
  <p style="margin:0 0 16px;padding:14px 16px;background:#f2eee2;border-radius:8px;font-size:16px;font-weight:600;">${escapeHtml(fmt(o.start, o.minutes))}</p>
  ${o.address ? `<p style="margin:0 0 16px;line-height:1.6;">In person, at ${escapeHtml(o.address)}. Which floor and what to do on arrival appear on the page once you confirm.</p>` : ""}
  <p style="margin:0 0 16px;line-height:1.6;">Please say whether that works. If it does not, say so and the time goes back — it costs you nothing and it is not a comment on the role.</p>
  <p style="margin:0 0 16px;"><a href="${o.url}" style="display:inline-block;background:#1e1813;color:#fffdfa;border-radius:8px;padding:11px 18px;font-weight:600;text-decoration:none;">Confirm or rearrange</a></p>
  <p style="margin:0 0 16px;line-height:1.6;font-size:13px;color:#4e463d;">There is a calendar file attached${o.address ? "" : ", and the joining link appears on that page once you confirm"}. No account needed, and you can reply to this email instead if you prefer.</p>
  <p style="margin:24px 0 0;font-size:12px;color:#7a7266;line-height:1.5;">Sent on behalf of ${escapeHtml(o.agencyName)}, who arranged this interview. Tailr processes it on their behalf.</p>
</div>`
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}


/**
 * The self-booking invitation: no time stated, because there is not one yet.
 *
 * No calendar attachment either — an .ics for an unchosen hour is a lie a
 * phone will happily put in someone's week. The link is the whole message.
 */
export async function sendSelfBookingInvite(
  admin: AgencyClient,
  roundId: string,
  rawToken: string
): Promise<{ sent: boolean; reason?: string }> {
  const { data: round } = await admin
    .from("interview_rounds")
    .select("id, agency_id, contact_id, candidate_id")
    .eq("id", roundId)
    .maybeSingle()
  if (!round) return { sent: false, reason: "no_round" }

  const [{ data: candidate }, { data: agency }, { data: contact }] = await Promise.all([
    admin.from("candidates").select("full_name, email").eq("id", round.candidate_id as string).maybeSingle(),
    admin.from("agencies").select("name, notice_from_name, notice_reply_to").eq("id", round.agency_id as string).maybeSingle(),
    admin.from("client_contacts").select("company").eq("id", round.contact_id as string).maybeSingle(),
  ])
  if (!candidate?.email) return { sent: false, reason: "no_contact_details" }

  const agencyName = (agency?.notice_from_name as string) || (agency?.name as string) || "your recruiter"
  const company = (contact?.company as string) ?? ""
  const url = bookingUrl(rawToken)
  const first = ((candidate.full_name as string) ?? "").trim().split(/\s+/)[0] || "there"

  const result = await sendEmail({
    to: candidate.email as string,
    subject: company ? `Choose your interview time with ${company}` : "Choose your interview time",
    html: selfBookingHtml({ candidateName: first, agencyName, company, url }),
    from: agencyNoticeFrom(agencyName),
    replyTo: (agency?.notice_reply_to as string) || undefined,
  })
  return { sent: result.sent, reason: result.error ?? result.skipped }
}

export function selfBookingHtml(o: {
  candidateName: string
  agencyName: string
  company: string
  url: string
}): string {
  const who = o.company ? `an interview with ${escapeHtml(o.company)}` : "an interview"
  return `<!doctype html><html><body style="margin:0;background:#f9f6f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1e1813">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px">Hi ${escapeHtml(o.candidateName)},</p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px">
      ${escapeHtml(o.agencyName)} has arranged ${who}. Pick whichever time suits you — the page shows
      what is still free, in your own timezone.
    </p>
    <p style="margin:24px 0">
      <a href="${o.url}" style="display:inline-block;background:#dc4f33;color:#fdfcf9;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:15px">Choose your time</a>
    </p>
    <p style="font-size:13px;line-height:1.6;color:#6b615a;margin:0">
      No account needed. If none of the times work, say so on the same page and ${escapeHtml(o.agencyName)}
      will arrange more — it is not a comment on your application.
    </p>
  </div>
</body></html>`
}


/**
 * The joining link, when the client gave one.
 *
 * Tailr does not mint Meet or Teams links: the calendar consent it asks for
 * is read-only, and widening it to write events is a bigger question than a
 * convenience. So a standing link the client pasted into their rules is
 * carried through to the people they are meeting, and anything that is not a
 * link stays a description.
 */
/**
 * What the candidate is told about where. The address of an in-person
 * interview always; the floor or room and the arrival notes only once
 * they have confirmed. Nothing for video or phone — the joining link has
 * its own withheld field.
 */
export function venueFor(
  s: { locationKind: "video" | "phone" | "in_person"; locationDetail: string; locationRoom: string; arrivalNotes: string },
  confirmed: boolean
): BookingView["venue"] {
  if (s.locationKind !== "in_person") return { kind: s.locationKind, address: "", room: "", arrival: "" }
  return {
    kind: "in_person",
    address: s.locationDetail.trim(),
    room: confirmed ? s.locationRoom.trim() : "",
    arrival: confirmed ? s.arrivalNotes.trim() : "",
  }
}

export function joiningLink(kind: string, detail: string): string {
  if (kind !== "video") return ""
  const trimmed = detail.trim()
  return /^https:\/\/\S+$/i.test(trimmed) ? trimmed.slice(0, 500) : ""
}
