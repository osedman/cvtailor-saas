/**
 * Which client contacts a role belongs to — the role-side inverse of
 * `listClientRoles` (client-header.ts), with the same four ties and the same
 * revocation rule.
 *
 * WHY THIS EXISTS (security sweep, 29 Dec 2026). A window a hiring manager
 * offers against no role is "on offer for every role" — but that used to mean
 * every role in the AGENCY. A candidate invited for client A's role was shown,
 * and could claim, the general diary of client B's hiring manager. A general
 * window is general across that contact's own roles, not across clients.
 */
import type { AgencyClient } from "./db"
import { revokedPairs, isCut } from "./revocation"

/** Contact ids tied to this role by a row the agency wrote, minus revoked ones. */
export async function contactsTiedToRole(
  admin: AgencyClient,
  agencyId: string,
  roleId: string
): Promise<Set<string>> {
  const [role, briefs, recipients, rounds] = await Promise.all([
    admin.from("job_roles").select("contact_id").eq("agency_id", agencyId).eq("id", roleId).is("discarded_at", null).maybeSingle(),
    admin.from("role_briefs").select("contact_id").eq("agency_id", agencyId).eq("role_id", roleId),
    admin
      .from("submission_recipients")
      .select("contact_id, submissions!inner(role_id)")
      .eq("agency_id", agencyId)
      .eq("submissions.role_id", roleId)
      .is("revoked_at", null),
    admin.from("interview_rounds").select("contact_id").eq("agency_id", agencyId).eq("role_id", roleId),
  ])
  // A failed read must not quietly become "no windows".
  for (const r of [role, briefs, recipients, rounds]) if (r.error) throw r.error

  const ids = new Set<string>()
  const add = (v: unknown) => {
    if (typeof v === "string" && v) ids.add(v)
  }
  add(role.data?.contact_id)
  for (const r of briefs.data ?? []) add(r.contact_id)
  for (const r of recipients.data ?? []) add(r.contact_id)
  for (const r of rounds.data ?? []) add(r.contact_id)
  if (ids.size === 0) return ids

  const cut = await revokedPairs([...ids])
  for (const id of [...ids]) if (isCut(cut, roleId, id)) ids.delete(id)
  return ids
}

/**
 * Is this window on offer for this role? One offered FOR the role is (the tie
 * was checked when it was offered); one offered against no role is only when
 * the contact who offered it is one of the role's own.
 */
export function slotIsForRole(
  slot: { role_id?: unknown; contact_id?: unknown },
  roleId: string,
  roleContacts: Set<string>
): boolean {
  if (slot.role_id) return slot.role_id === roleId
  return typeof slot.contact_id === "string" && roleContacts.has(slot.contact_id)
}
