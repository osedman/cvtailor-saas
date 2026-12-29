/**
 * An ILIKE pattern that matches one email address exactly, case-insensitively.
 *
 * `.ilike("email", email)` treats `%` and `_` in the address as wildcards, and
 * PostgREST also reads `*` as `%`. An owner inviting `jo%@gmail.com` therefore
 * matched a stranger's account and attached it to the agency (security sweep,
 * 29 Dec 2026). `_` is common in real addresses, so it is escaped rather than
 * refused; `*` cannot be escaped through PostgREST, so an address containing
 * one gets null and the caller refuses it.
 */
export function exactEmailPattern(email: string): string | null {
  if (email.includes("*")) return null
  return email.replace(/[\\%_]/g, "\\$&")
}
