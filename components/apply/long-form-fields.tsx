"use client"

/**
 * Frame 49, screen 1: the long-form fields of the Apply profile (FR-G1).
 * Figma file AWRRbEOX6rLsltutFDL3zs, node 796:2, signed off 27 Dec 2026.
 *
 * What Workday, iCIMS, Taleo and SuccessFactors ask for on top of the usual
 * facts. Same row as the profile above: label, value, last confirmed, Edit or
 * Add. "How you heard" and "Worked here before" change with each employer, so
 * they are asked on the pack and never kept here.
 */
import { useState } from "react"
import { confirmedLabel, parseLanguages, type StoredProfile } from "@/lib/apply/pack"

type Key = "legal_name" | "address" | "education" | "languages" | "skills" | "sponsorship" | "over_18"
type Entry = { school: string; qualification: string; subject: string; from: string; to: string }

const ROWS: Array<{ key: Key; label: string; placeholder: string; autoComplete?: string }> = [
  { key: "legal_name", label: "Legal name", placeholder: "As it is on your passport…", autoComplete: "name" },
  { key: "address", label: "Address", placeholder: "14 Calder Street, Leeds LS2 7HQ…", autoComplete: "street-address" },
  { key: "education", label: "Education", placeholder: "" },
  { key: "languages", label: "Languages", placeholder: "English (native), French (conversational)…" },
  { key: "skills", label: "Skills", placeholder: "Product strategy, SQL, user research…" },
  { key: "sponsorship", label: "Do you need sponsorship to work in the UK?", placeholder: "No…" },
  { key: "over_18", label: "Aged 18 or over", placeholder: "Yes…" },
]

const EMPTY_ENTRY: Entry = { school: "", qualification: "", subject: "", from: "", to: "" }
const ENTRY_FIELDS: Array<[keyof Entry, string, string]> = [
  ["school", "School or university", "University of Leeds…"],
  ["qualification", "Qualification", "BSc…"],
  ["subject", "Subject", "Computer Science…"],
  ["from", "From", "2014…"],
  ["to", "To", "2017…"],
]

const educationLine = (e: Entry) =>
  [[e.qualification, e.subject].filter(Boolean).join(" "), e.school, [e.from, e.to].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")

function valueOf(p: StoredProfile, key: Key): string {
  if (key === "education") return (p.education ?? []).map(educationLine).filter(Boolean).join("\n")
  if (key === "languages") return (p.languages ?? []).map((l) => (l.level ? `${l.language} (${l.level})` : l.language)).join(", ")
  if (key === "skills") return (p.skills ?? []).join(", ")
  return p[key] ?? ""
}

export function LongFormFields({ profile, put, saving }: { profile: StoredProfile; put: (body: Record<string, unknown>) => Promise<boolean>; saving: boolean }) {
  const [editing, setEditing] = useState<Key | null>(null)
  const [text, setText] = useState("")
  const [entries, setEntries] = useState<Entry[]>([])

  const start = (key: Key) => {
    if (key === "education") setEntries((profile.education ?? []).length > 0 ? (profile.education ?? []).map((e) => ({ ...e })) : [{ ...EMPTY_ENTRY }])
    else setText(valueOf(profile, key))
    setEditing(key)
  }

  const save = async () => {
    if (!editing) return
    const body: Record<string, unknown> =
      editing === "education" ? { education: entries }
        : editing === "languages" ? { languages: parseLanguages(text) }
          : editing === "skills" ? { skills: text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean) }
            : { [editing]: text }
    if (await put(body)) setEditing(null)
  }

  const setEntry = (i: number, k: keyof Entry, v: string) => setEntries((list) => list.map((e, n) => (n === i ? { ...e, [k]: v } : e)))

  const actions = (
    <div className="mt-2 flex gap-2">
      <button type="submit" className="ns-btn ns-btn-dark ns-btn-sm" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
      <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
    </div>
  )

  return (
    <div className="mt-7">
      <h3 id="apply-long-forms" className="text-[18px] font-semibold">For long forms</h3>
      <p className="t-body mt-2 max-w-[64ch]" style={{ color: "var(--ns-ink-70)" }}>
        Workday, iCIMS, Taleo and SuccessFactors ask for more than other forms. Fill these once; a pack for one of those sites shows them as copy fields, in the form&rsquo;s page order.
      </p>
      <ul className="mt-4" aria-labelledby="apply-long-forms">
        {ROWS.map((row) => {
          const value = valueOf(profile, row.key)
          const confirmed = row.key === "sponsorship" || row.key === "over_18" ? confirmedLabel(profile.confirmed_at?.[row.key]) : null
          return (
            <li key={row.key} className="py-3" style={{ borderTop: "1px solid var(--ns-border)" }}>
              {editing === row.key ? (
                <form onSubmit={(e) => { e.preventDefault(); void save() }}>
                  {row.key === "education" ? (
                    <fieldset>
                      <legend className="t-small">Education</legend>
                      {entries.map((entry, i) => (
                        <div key={i} className="mt-2 rounded-xl p-3" style={{ background: "var(--ns-cream)" }}>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {ENTRY_FIELDS.map(([k, label, ph]) => (
                              <div key={k} className={k === "school" ? "sm:col-span-2" : undefined}>
                                <label htmlFor={`lf-edu-${i}-${k}`} className="t-small">{label}</label>
                                <input id={`lf-edu-${i}-${k}`} name={`education-${i}-${k}`} type="text" autoComplete="off" inputMode={k === "from" || k === "to" ? "numeric" : undefined}
                                  className="ns-input mt-1" placeholder={ph} value={entry[k]} onChange={(e) => setEntry(i, k, e.target.value)} autoFocus={i === 0 && k === "school"} />
                              </div>
                            ))}
                          </div>
                          {entries.length > 1 && (
                            <button type="button" className="ns-link mt-2" onClick={() => setEntries((list) => list.filter((_, n) => n !== i))} aria-label={`Remove education entry ${i + 1}`}>Remove</button>
                          )}
                        </div>
                      ))}
                      {entries.length < 8 && (
                        <button type="button" className="ns-link mt-2" onClick={() => setEntries((list) => [...list, { ...EMPTY_ENTRY }])}>Add another</button>
                      )}
                    </fieldset>
                  ) : (
                    <>
                      <label htmlFor={`lf-${row.key}`} className="t-small">{row.label}</label>
                      <input id={`lf-${row.key}`} name={row.key} type="text" autoComplete={row.autoComplete ?? "off"} className="ns-input mt-1" placeholder={row.placeholder}
                        value={text} onChange={(e) => setText(e.target.value)} autoFocus />
                      {(row.key === "languages" || row.key === "skills") && <p className="t-small mt-1">Separate each one with a comma.</p>}
                    </>
                  )}
                  {actions}
                </form>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="t-small">{row.label}</p>
                    <p className="t-body whitespace-pre-line break-words" style={value ? undefined : { color: "var(--ns-ink-55)" }}>{value || "Not set"}</p>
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
    </div>
  )
}
