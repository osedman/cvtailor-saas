"use client"

/**
 * Frame 48, screen 4: the Apply profile (settings, and asked once in the
 * first pack). Figma file AWRRbEOX6rLsltutFDL3zs, node 766:2, approved
 * 18 Dec 2026.
 *
 * The facts employers ask for, exactly as the candidate wrote them. A fact
 * older than 90 days is flagged for a check; deleting is immediate. There is
 * no field here for a diversity answer, and there never will be.
 */
import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { readCvFacts } from "@/lib/apply/cv-facts"
import { confirmedLabel, type StoredProfile } from "@/lib/apply/pack"
import { LongFormFields } from "./long-form-fields"

type RowKey = "phone" | "right_to_work" | "notice_period" | "relocate" | "links" | "salary"

const ROWS: Array<{ key: Exclude<RowKey, "salary">; label: string; placeholder: string; type?: string; autoComplete?: string }> = [
  { key: "phone", label: "Phone", placeholder: "+44 7700 900123…", type: "tel", autoComplete: "tel" },
  { key: "right_to_work", label: "Right to work in the UK", placeholder: "Yes, British citizen…" },
  { key: "notice_period", label: "Notice period", placeholder: "One month…" },
  { key: "relocate", label: "Willing to relocate", placeholder: "Yes, within the UK…" },
  { key: "links", label: "Links", placeholder: "" },
]

const SYMBOL: Record<string, string> = { GBP: "£", EUR: "€", USD: "$" }
const money = (n: number | undefined, c: string) => (n ? `${SYMBOL[c] ?? ""}${n.toLocaleString("en-GB")}` : "")

function valueOf(p: StoredProfile, key: Exclude<RowKey, "salary">): string {
  if (key === "right_to_work") return p.right_to_work?.answer ?? ""
  if (key === "links") return [p.links?.linkedin && "LinkedIn", p.links?.portfolio && "portfolio"].filter(Boolean).join(", ")
  return p[key] ?? ""
}

export function ApplyProfileCard() {
  const [profile, setProfile] = useState<StoredProfile | null>(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<RowKey | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const res = await fetch("/api/apply-profile")
      if (!res.ok) throw new Error()
      setProfile((await res.json()).profile as StoredProfile)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  // FR-F1: an empty phone or LinkedIn field opens prefilled from the CV last
  // tailored. Nothing is stored until the candidate saves it.
  const [fromCv, setFromCv] = useState<{ phone: string; linkedin: string }>({ phone: "", linkedin: "" })
  useEffect(() => {
    let on = true
    fetch("/api/apply-pack/base-cv").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!on || typeof d?.cv !== "string" || !d.cv) return
      const f = readCvFacts(d.cv)
      setFromCv({ phone: f.phone, linkedin: f.linkedin })
    }).catch(() => {})
    return () => { on = false }
  }, [])

  const put = async (body: Record<string, unknown>): Promise<boolean> => {
    setSaving(true)
    try {
      const res = await fetch("/api/apply-profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof d.error === "string" ? d.error : "")
      setProfile(d.profile as StoredProfile)
      return true
    } catch (e) {
      toast.error((e instanceof Error && e.message) || "Couldn't save that. Please try again.")
      return false
    } finally {
      setSaving(false)
    }
  }

  const start = (key: RowKey) => {
    if (!profile) return
    setDraft(
      key === "links" ? { linkedin: profile.links?.linkedin || fromCv.linkedin, portfolio: profile.links?.portfolio ?? "" }
        : key === "salary" ? { min: profile.salary?.min ? String(profile.salary.min) : "", max: profile.salary?.max ? String(profile.salary.max) : "" }
          : { value: valueOf(profile, key) || (key === "phone" ? fromCv.phone : "") },
    )
    setEditing(key)
  }

  const save = async () => {
    if (!editing || !profile) return
    const body: Record<string, unknown> =
      editing === "links" ? { links: { ...(profile.links ?? {}), linkedin: draft.linkedin, portfolio: draft.portfolio } }
        : editing === "salary" ? { salary: { ...(profile.salary ?? {}), min: draft.min, max: draft.max } }
          : editing === "right_to_work" ? { right_to_work: { answer: draft.value } }
            : { [editing]: draft.value }
    if (await put(body)) setEditing(null)
  }

  const remove = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/apply-profile", { method: "DELETE" })
      if (!res.ok) throw new Error()
      setProfile((await res.json()).profile as StoredProfile)
      setConfirmDelete(false)
      toast.success("Your Apply profile is deleted")
    } catch {
      toast.error("Couldn't delete it. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const actions = (
    <div className="mt-2 flex gap-2">
      <button type="submit" className="ns-btn ns-btn-dark ns-btn-sm" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
      <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
    </div>
  )

  const salary = profile?.salary ?? {}
  const currency = salary.currency ?? "GBP"
  const salaryText = [money(salary.min, currency), money(salary.max, currency)].filter(Boolean).join(" – ")

  return (
    <section id="apply-profile" className="mt-6 rounded-2xl border p-6" style={{ background: "#fff", borderColor: "var(--ns-border)" }} aria-labelledby="apply-profile-heading">
      <h2 id="apply-profile-heading" className="t-title text-xl">Apply profile</h2>
      <p className="t-body mt-2 max-w-[64ch]" style={{ color: "var(--ns-ink-70)" }}>
        The facts employers ask for. Every pack uses these exactly as you wrote them; we never guess one.
      </p>

      {failed ? (
        <div className="mt-4">
          <p className="t-body" style={{ color: "var(--ns-coral-deep)" }}>We couldn&rsquo;t load your Apply profile.</p>
          <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm mt-2" onClick={() => void load()}>Try again</button>
        </div>
      ) : !profile ? (
        <div className="mt-4 flex items-center gap-2" role="status" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="t-small">Loading your Apply profile…</span>
        </div>
      ) : (
        <>
          <ul className="mt-4">
            {ROWS.map((row) => {
              const value = valueOf(profile, row.key)
              const confirmed = row.key === "phone" || row.key === "links" ? null : confirmedLabel(profile.confirmed_at?.[row.key])
              return (
                <li key={row.key} className="py-3" style={{ borderTop: "1px solid var(--ns-border)" }}>
                  {editing === row.key ? (
                    <form onSubmit={(e) => { e.preventDefault(); void save() }}>
                      {row.key === "links" ? (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {([["linkedin", "LinkedIn", "https://linkedin.com/in/…"], ["portfolio", "Portfolio", "https://…"]] as const).map(([k, label, ph]) => (
                            <div key={k}>
                              <label htmlFor={`ap-${k}`} className="t-small">{label}</label>
                              <input id={`ap-${k}`} name={k} type="url" inputMode="url" autoComplete="url" spellCheck={false} className="ns-input mt-1" placeholder={ph}
                                value={draft[k] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} autoFocus={k === "linkedin"} />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <label htmlFor={`ap-${row.key}`} className="t-small">{row.label}</label>
                          <input id={`ap-${row.key}`} name={row.key} type={row.type ?? "text"} autoComplete={row.autoComplete ?? "off"} className="ns-input mt-1" placeholder={row.placeholder}
                            value={draft.value ?? ""} onChange={(e) => setDraft({ value: e.target.value })} autoFocus />
                        </>
                      )}
                      {actions}
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="t-small">{row.label}</p>
                        <p className="t-body break-words" style={value ? undefined : { color: "var(--ns-ink-55)" }}>{value || "Not set"}</p>
                      </div>
                      <div className="flex flex-none items-center gap-3">
                        {value && confirmed && (
                          <span className="t-small hidden text-right sm:block" style={confirmed.stale ? { color: "var(--ns-coral-deep)" } : undefined}>{confirmed.text}</span>
                        )}
                        <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" onClick={() => start(row.key)} aria-label={`${value ? "Edit" : "Add"} ${row.label.toLowerCase()}`}>
                          {value ? "Edit" : "Add"}
                        </button>
                      </div>
                    </div>
                  )}
                  {editing !== row.key && value && confirmed?.stale && (
                    <p className="t-small mt-1 sm:hidden" style={{ color: "var(--ns-coral-deep)" }}>{confirmed.text}</p>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="ns-quiet-box mt-2">
            {editing === "salary" ? (
              <form onSubmit={(e) => { e.preventDefault(); void save() }}>
                <p className="text-[13px] font-semibold">Salary expectation</p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {([["min", "From (£ a year)", "68000"], ["max", "To (£ a year)", "72000"]] as const).map(([k, label, ph]) => (
                    <div key={k}>
                      <label htmlFor={`ap-salary-${k}`} className="t-small">{label}</label>
                      <input id={`ap-salary-${k}`} name={`salary-${k}`} type="text" inputMode="numeric" autoComplete="off" className="ns-input mt-1" placeholder={`${ph}…`}
                        value={draft[k] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} autoFocus={k === "min"} />
                    </div>
                  ))}
                </div>
                {actions}
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold">Salary expectation</p>
                  <button type="button" className="ns-link mt-0.5 !font-normal" style={{ color: salaryText ? "var(--ns-ink)" : "var(--ns-ink-55)", fontSize: 14 }} onClick={() => start("salary")} aria-label={`${salaryText ? "Edit" : "Add"} salary expectation`}>
                    {salaryText || "Not set"}
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button" role="switch" className="ns-switch" aria-checked={!!salary.ask_each_time} aria-labelledby="ap-ask-label" disabled={saving}
                    onClick={() => void put({ salary: { ...salary, ask_each_time: !salary.ask_each_time } })}
                  />
                  <span id="ap-ask-label" className="t-small">Ask me each time</span>
                </div>
              </div>
            )}
          </div>

          <LongFormFields profile={profile} put={put} saving={saving} />

          <div className="mt-6">
            {confirmDelete ? (
              <div role="alertdialog" aria-labelledby="ap-delete-q" className="flex flex-wrap items-center gap-2.5">
                <p id="ap-delete-q" className="t-small" style={{ color: "var(--ns-ink)" }}>Delete every fact above, now? Packs you already made keep their answers.</p>
                <button type="button" className="ns-btn ns-btn-dark ns-btn-sm" disabled={saving} onClick={() => void remove()}>{saving ? "Deleting…" : "Delete it"}</button>
                <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={saving} onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            ) : (
              <button type="button" className="ns-link" onClick={() => setConfirmDelete(true)}>Delete my Apply profile</button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
