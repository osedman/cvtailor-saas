"use client"

/**
 * Frame 48, screen 3: the pack.
 *
 * Three columns on desktop, one on mobile with the CV first. Answers that
 * need the candidate look different and are counted at the top. Nothing here
 * submits anything: "Open application" opens the employer's own form.
 *
 * Frame 49 (node 796:2, signed off 27 Dec 2026) adds: the line saying who
 * sends it, "This isn't true" on drafted answers, the cover letter, the
 * profile asked once in the first pack, and "Delete this pack".
 */

const ASK_SKIPPED = "tailr-apply-ask-skipped"
const SYMBOL: Record<string, string> = { GBP: "£", EUR: "€", USD: "$" }
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { FormattedCV } from "@/components/cv-tailor/results-tabs"
import { useCvTemplate } from "@/hooks/use-cv-template"
import { buildCvHtml, downloadLetterDoc, downloadWordDoc } from "@/lib/word"
import type { PackAnswer } from "@/lib/apply/answers"
import { parseCheck, readCvFacts } from "@/lib/apply/cv-facts"
import { asksForCoverLetter, cvFileName, longFormFamily, longFormRows, overLimit, profilePatch, type StoredProfile } from "@/lib/apply/pack"
import type { ClientPack } from "@/lib/apply/run"
import { formatDayShort } from "@/lib/format-date"
import { FirstPackAsk, type AskValues } from "./first-pack-ask"
import { printCvAsPdf } from "./print-cv"

const BOARD: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", smartrecruiters: "SmartRecruiters", workable: "Workable" }

const LONG_FORM_PAGES = [
  ["My Information", "Legal name, address, how you heard"],
  ["My Experience", "Work history, education, languages, skills"],
  ["Application Questions", "Worked here before, sponsorship, 18 or over"],
  ["Voluntary Disclosures", "Yours to answer on the form"],
]

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error("Couldn't copy. Select the text and copy it yourself.")
  }
}

async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, data }
  } catch {
    return { ok: false, data: { error: "Something went wrong on our side. Please try again." } }
  }
}
const errorOf = (d: Record<string, unknown>) => (typeof d.error === "string" ? d.error : "Something went wrong on our side. Please try again.")

function AnswerCard({ a, packId, onChange }: { a: PackAnswer; packId: string; onChange: (a: PackAnswer) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(a.answer)
  const [saving, setSaving] = useState(false)
  const [showSources, setShowSources] = useState(false)
  const [offer, setOffer] = useState<Record<string, unknown> | null>(null)
  const needs = a.state !== "ready"
  const over = overLimit(a)

  const save = async () => {
    setSaving(true)
    const r = await send(`/api/apply-pack/${packId}`, "PATCH", { answer: { id: a.id, text: draft } })
    setSaving(false)
    if (!r.ok) { toast.error(errorOf(r.data)); return }
    const saved = r.data.answer as PackAnswer
    onChange(saved)
    setEditing(false)
    const patch = r.data.saveToProfile ? profilePatch(saved.key, saved.answer) : null
    if (!patch) { setOffer(null); return }
    // "Add to profile" on a fact the profile lacks saves it there; changing a
    // fact that was already answered only offers to.
    if (needs) await saveToProfile(patch)
    else setOffer(patch)
  }

  const saveToProfile = async (patch: Record<string, unknown>) => {
    const r = await send("/api/apply-profile", "PUT", patch)
    if (!r.ok) { toast.error(errorOf(r.data)); setOffer(patch); return }
    toast.success("Saved to your Apply profile")
    setOffer(null)
  }

  const start = () => { setDraft(a.answer); setEditing(true) }

  // Frame 49: a drafted answer that isn't true is removed and reported.
  const notTrue = async () => {
    setSaving(true)
    const r = await send(`/api/apply-pack/${packId}`, "PATCH", { notTrue: a.id })
    setSaving(false)
    if (!r.ok) { toast.error(errorOf(r.data)); return }
    setShowSources(false)
    onChange(r.data.answer as PackAnswer)
  }

  if (a.kind === "eo") {
    return (
      <li className="ns-answer ns-answer-need">
        <h3 className="text-[13.5px] font-semibold">{a.question}</h3>
        <p className="t-body mt-1.5" style={{ color: "var(--ns-coral-deep)" }}>{a.note}</p>
      </li>
    )
  }

  return (
    <li className={`ns-answer${needs ? " ns-answer-need" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-[13.5px] font-semibold leading-snug">{a.question}</h3>
        {!needs && !editing && (
          <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm flex-none" onClick={() => void copy(a.answer, "Answer")} aria-label={`Copy the answer to: ${a.question}`}>
            Copy
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-2">
          <label htmlFor={`answer-${a.id}`} className="sr-only">Your answer to: {a.question}</label>
          {a.kind === "fact" && a.key !== "heard_from" ? (
            <input id={`answer-${a.id}`} name={`answer-${a.id}`} className="ns-input" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          ) : (
            <textarea id={`answer-${a.id}`} name={`answer-${a.id}`} className="ns-input min-h-[120px]" rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          )}
          <div className="mt-2 flex gap-2">
            <button type="button" className="ns-btn ns-btn-dark ns-btn-sm" disabled={saving} onClick={() => void save()}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={saving} onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : needs ? (
        <>
          <p className="t-body mt-1.5" style={{ color: "var(--ns-coral-deep)" }}>{a.note}</p>
          <button type="button" className="ns-link mt-1.5" onClick={start}>{a.kind === "fact" ? "Add to profile" : a.flagged ? "Write my answer" : "Write it now"}</button>
        </>
      ) : (
        <>
          <p className="t-body mt-1.5 whitespace-pre-wrap break-words">{a.answer}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] font-medium" style={{ color: "var(--ns-coral-deep)" }}>
            {a.sources.length > 0 ? (
              <button type="button" className="ns-link" aria-expanded={showSources} onClick={() => setShowSources((s) => !s)}>
                From your CV · {a.sources.length} line{a.sources.length === 1 ? "" : "s"} ›
              </button>
            ) : (
              <span>{a.note.split(" · ")[0]}{a.kind === "fact" && a.note.includes(" · ") ? ` · ${a.note.split(" · ")[1]}` : ""}</span>
            )}
            {a.wordLimit ? (
              <span>· {a.answer.trim().split(/\s+/).filter(Boolean).length} of {a.wordLimit} words{over ? ": over the limit" : ""}</span>
            ) : null}
            <span aria-hidden="true">·</span>
            <button type="button" className="ns-link" onClick={start}>Edit</button>
            {a.kind === "free" && !a.edited && (
              <>
                <span aria-hidden="true">·</span>
                <button type="button" className="ns-link" style={{ color: "var(--ns-ink-55)" }} disabled={saving} onClick={() => void notTrue()}>This isn&rsquo;t true</button>
              </>
            )}
          </p>
          {showSources && (
            <ul className="mt-2 space-y-1.5 border-l-2 pl-3" style={{ borderColor: "var(--ns-tint-2)" }}>
              {a.sources.map((s, i) => <li key={i} className="t-quote">{s}</li>)}
            </ul>
          )}
        </>
      )}

      {offer && !editing && (
        <p className="t-small mt-2">
          Use this for every pack?{" "}
          <button type="button" className="ns-link" onClick={() => void saveToProfile(offer)}>Save to my Apply profile</button>
        </p>
      )}
    </li>
  )
}

export function PackView({ initial, tailoredCv, accountEmail, initialLetter = "" }: { initial: ClientPack; tailoredCv: string; accountEmail: string; initialLetter?: string }) {
  const [pack, setPack] = useState(initial)
  const [applying, setApplying] = useState(false)
  const [pasted, setPasted] = useState("")
  const [drafting, setDrafting] = useState(false)
  const { template } = useCvTemplate()
  const lastTabbed = useRef(false)
  // What the candidate typed into their Apply profile wins over what the CV says.
  const [profile, setProfile] = useState<StoredProfile>({})
  // null until we know: the ask must never flash for someone who has a profile.
  const [profileExists, setProfileExists] = useState<boolean | null>(null)
  const [askSkipped, setAskSkipped] = useState(true)
  const [askSaving, setAskSaving] = useState(false)
  useEffect(() => {
    let on = true
    try { setAskSkipped(window.localStorage.getItem(ASK_SKIPPED) === "1") } catch { setAskSkipped(false) }
    fetch("/api/apply-profile").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!on || !d?.profile) return
      setProfile(d.profile as StoredProfile)
      setProfileExists(d.exists === true)
    }).catch(() => {})
    return () => { on = false }
  }, [])
  const [letter, setLetter] = useState(initialLetter)
  const [writingLetter, setWritingLetter] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const job = pack.job
  const answers = pack.answers ?? []
  const facts = useMemo(() => readCvFacts(tailoredCv), [tailoredCv])
  const check = useMemo(() => parseCheck(tailoredCv, (t) => buildCvHtml(t, template)), [tailoredCv, template])
  const need = answers.filter((a) => a.state !== "ready").length
  const applyLink = job.applyUrl || pack.job_url || ""
  const longForm = longFormFamily(applyLink)
  const pdfName = cvFileName(facts.name, job.company, job.title, "pdf")
  const applied = pack.status === "applied"
  const setAside = pack.status === "archived"
  const wantsLetter = useMemo(() => asksForCoverLetter(job), [job])
  const longRows = useMemo(() => (longForm ? longFormRows(profile) : []), [longForm, profile])
  const identity = longRows.filter(([l]) => l === "Legal name" || l === "Address")
  const experience = longRows.filter(([l]) => l !== "Legal name" && l !== "Address")
  const title = [job.title, job.company].filter(Boolean).join(" · ") || "Your pack"
  const meta = [job.location, job.salary, job.board ? `via ${BOARD[job.board] ?? job.board}` : ""].filter(Boolean).join(" · ")
  const formCount = (job.questions ?? []).length

  const fields: Array<[string, string]> = ([
    ...identity,
    ["Full name", facts.name],
    ["Email", facts.email || accountEmail],
    ["Phone", profile.phone || facts.phone],
    ["LinkedIn", profile.links?.linkedin || facts.linkedin],
    ["Portfolio", profile.links?.portfolio ?? ""],
    ["Current title", facts.currentTitle],
    ["Current employer", facts.currentEmployer],
    ["Years of experience", facts.yearsOfExperience === null ? "" : String(facts.yearsOfExperience)],
    ...experience,
  ] as Array<[string, string]>).filter(([, v]) => v)

  const replaceAnswer = useCallback((a: PackAnswer) => {
    setPack((p) => ({ ...p, answers: (p.answers ?? []).map((x) => (x.id === a.id ? a : x)) }))
  }, [])

  const markApplied = async () => {
    setApplying(true)
    const r = await send(`/api/apply-pack/${pack.id}/applied`, "POST")
    setApplying(false)
    if (!r.ok) { toast.error(errorOf(r.data)); return }
    setPack((p) => ({ ...p, ...(r.data.pack as ClientPack), answers: p.answers }))
    toast.success("Moved to Applied in your tracker")
  }

  const draftPasted = async () => {
    if (!pasted.trim()) return
    setDrafting(true)
    const r = await send(`/api/apply-pack/${pack.id}/questions`, "POST", { text: pasted })
    setDrafting(false)
    if (!r.ok) { toast.error(errorOf(r.data)); return }
    setPack((p) => ({ ...p, answers: r.data.answers as PackAnswer[] }))
    setPasted("")
    const n = Number(r.data.added) || 0
    toast.success(`${n} answer${n === 1 ? "" : "s"} added`)
  }

  const skipAsk = () => {
    try { window.localStorage.setItem(ASK_SKIPPED, "1") } catch { /* private mode: skipped for this visit */ }
    setAskSkipped(true)
  }

  // The first-pack ask: save what was typed, then fill this pack's waiting
  // facts with it. One answer at a time: each save rewrites the pack's list.
  const saveAsk = async (v: AskValues) => {
    const body: Record<string, unknown> = {}
    if (v.phone.trim()) body.phone = v.phone
    if (v.right_to_work.trim()) body.right_to_work = { answer: v.right_to_work }
    if (v.notice_period.trim()) body.notice_period = v.notice_period
    if (v.salaryMin.trim() || v.salaryMax.trim()) body.salary = { min: v.salaryMin, max: v.salaryMax }
    setAskSaving(true)
    const r = await send("/api/apply-profile", "PUT", body)
    if (!r.ok) { setAskSaving(false); toast.error(errorOf(r.data)); return }
    const saved = r.data.profile as StoredProfile
    setProfile(saved)
    setProfileExists(true)
    const sal = saved.salary ?? {}
    const sym = SYMBOL[sal.currency ?? "GBP"] ?? ""
    const text: Record<string, string> = {
      right_to_work: saved.right_to_work?.answer ?? "",
      notice_period: saved.notice_period ?? "",
      salary: [sal.min, sal.max].filter(Boolean).map((n) => `${sym}${(n as number).toLocaleString("en-GB")}`).join(" – "),
    }
    for (const a of answers) {
      const value = a.kind === "fact" && a.state !== "ready" && a.key ? text[a.key] : ""
      if (!value) continue
      const e = await send(`/api/apply-pack/${pack.id}`, "PATCH", { answer: { id: a.id, text: value } })
      if (e.ok) replaceAnswer(e.data.answer as PackAnswer)
    }
    setAskSaving(false)
    toast.success("Saved to your Apply profile")
  }

  const writeLetter = async () => {
    if (!job.description) { toast.error("We don't have the advert's text for this pack, so we can't write a letter for it."); return }
    setWritingLetter(true)
    const r = await send("/api/cover-letter", "POST", { cv: tailoredCv, jobDescription: job.description })
    const text = typeof r.data.coverLetter === "string" ? r.data.coverLetter.trim() : ""
    if (!r.ok || !text) { setWritingLetter(false); toast.error("We couldn't write the letter. Please try again."); return }
    setLetter(text)
    const kept = pack.tailor_history_id ? await send(`/api/history/${pack.tailor_history_id}`, "PATCH", { coverLetter: text }) : { ok: false }
    setWritingLetter(false)
    if (!kept.ok) toast.error("Written, but we couldn't save it. Copy it before you leave this page.")
  }

  const deletePack = async () => {
    setDeleting(true)
    const r = await send(`/api/apply-pack/${pack.id}`, "DELETE")
    if (!r.ok) { setDeleting(false); toast.error(errorOf(r.data)); return }
    window.location.assign("/apply")
  }

  // "Tab copies the next one": moving to a row with Tab copies it.
  const rowProps = (label: string, value: string) => ({
    onClick: () => void copy(value, label),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Tab") lastTabbed.current = true },
    onFocus: () => { if (lastTabbed.current) { lastTabbed.current = false; void copy(value, label) } },
    onBlur: () => { window.setTimeout(() => { lastTabbed.current = false }, 0) },
  })

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="t-title text-[26px] [text-wrap:balance]">{title}</h1>
          <p className="t-small mt-1.5 flex flex-wrap items-center gap-2">
            {meta && <span>{meta}</span>}
            {need > 0 && <span className="ns-pill ns-pill-coral">{need} field{need === 1 ? "" : "s"} need{need === 1 ? "s" : ""} you</span>}
          </p>
          <p className="t-small mt-1.5">You send this, not Tailr. Read each answer before you paste it.</p>
        </div>
        <div className="flex flex-none flex-wrap items-center gap-2.5">
          {applied ? (
            <span className="ns-pill">Applied {formatDayShort(pack.applied_at)}</span>
          ) : setAside ? (
            <span className="ns-pill">Not applying</span>
          ) : (
            <button type="button" className="ns-btn ns-btn-secondary" disabled={applying} onClick={() => void markApplied()}>
              {applying && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              I&rsquo;ve applied
            </button>
          )}
          {applyLink && (
            <a className="ns-btn ns-btn-primary" href={applyLink} target="_blank" rel="noopener noreferrer">
              Open application <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">(opens the employer&rsquo;s site in a new tab)</span>
            </a>
          )}
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* CV, then the cover letter */}
        <div className="space-y-5">
        <section className="ns-panel" aria-labelledby="pack-cv">
          <h2 id="pack-cv" className="text-[15px] font-semibold">Your CV for this role</h2>
          <div className="mt-3 max-h-[340px] overflow-y-auto rounded-xl border p-4" style={{ borderColor: "var(--ns-border)", background: "var(--ns-paper)" }} tabIndex={0} role="region" aria-label="Tailored CV preview">
            <div style={{ zoom: 0.62 }}><FormattedCV text={tailoredCv} template={template} /></div>
          </div>
          <p className="t-small mt-2.5 break-all">{pdfName}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" className="ns-btn ns-btn-dark ns-btn-sm" onClick={() => printCvAsPdf(tailoredCv, pdfName, template)}>Download PDF</button>
            <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" onClick={() => void downloadWordDoc(tailoredCv, cvFileName(facts.name, job.company, job.title, "docx"), template)}>Word</button>
            <Link className="ns-btn ns-btn-secondary ns-btn-sm" href="/history">Open in editor</Link>
          </div>
          <div className="mt-3 flex items-start gap-2.5">
            <span className={`ns-pill flex-none${check.ok ? "" : " ns-pill-coral"}`}>{check.ok ? "Reads cleanly" : "Check before sending"}</span>
            <p className="t-small">{check.summary}</p>
          </div>
          {!letter && !wantsLetter && (
            <button type="button" className="ns-link mt-3" disabled={writingLetter} onClick={() => void writeLetter()}>
              {writingLetter ? "Writing your cover letter…" : "Add a cover letter"}
            </button>
          )}
        </section>

        {(letter || wantsLetter) && (
          <section className="rounded-xl border p-5" style={{ background: "#fff", borderColor: "var(--ns-border)" }} aria-labelledby="pack-letter">
            <h2 id="pack-letter" className="text-[16px] font-semibold">Cover letter</h2>
            {letter ? (
              <>
                <div className="mt-2.5 max-h-[260px] overflow-y-auto rounded-lg p-3" style={{ background: "var(--ns-cream)" }} tabIndex={0} role="region" aria-label="Cover letter">
                  <p className="t-body whitespace-pre-wrap break-words">{letter}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className="ns-btn ns-btn-dark ns-btn-sm" onClick={() => void copy(letter, "Cover letter")}>Copy</button>
                  <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" onClick={() => void downloadLetterDoc(letter, cvFileName(facts.name, job.company, "Cover letter", "docx"))}>Word</button>
                  <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={writingLetter} onClick={() => void writeLetter()}>
                    {writingLetter && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    {writingLetter ? "Writing…" : "Write again"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="t-small mt-1.5">This job asks for one.</p>
                <button type="button" className="ns-btn ns-btn-dark ns-btn-sm mt-2.5" disabled={writingLetter} onClick={() => void writeLetter()}>
                  {writingLetter && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  {writingLetter ? "Writing…" : "Write cover letter"}
                </button>
              </>
            )}
          </section>
        )}
        </div>

        {/* Answers */}
        <section className="ns-panel" aria-labelledby="pack-answers">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pack-answers" className="text-[15px] font-semibold">Answers for the form</h2>
            <p className="t-small">{formCount > 0 ? `${formCount} question${formCount === 1 ? "" : "s"} read from the job` : "The questions most forms ask"}</p>
          </div>
          {profileExists === false && !askSkipped && (
            <FirstPackAsk phoneFromCv={facts.phone} saving={askSaving} onSave={(v) => void saveAsk(v)} onSkip={skipAsk} />
          )}
          {answers.length === 0 ? (
            <p className="t-body mt-4" style={{ color: "var(--ns-ink-70)" }}>No answers were drafted for this pack. Paste the form&rsquo;s questions below to draft them.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {answers.map((a) => <AnswerCard key={a.id} a={a} packId={pack.id} onChange={replaceAnswer} />)}
            </ul>
          )}

          <div className="mt-4 rounded-xl border border-dashed p-4" style={{ borderColor: "var(--ns-border-strong)" }}>
            <h3 className="text-[13.5px] font-semibold">More questions on the form?</h3>
            <p className="t-small mt-1.5">Workday and similar sites show their own questions after you sign in. Paste them here and we&rsquo;ll draft answers the same way.</p>
            <label htmlFor="pack-more" className="sr-only">Questions from the form, one per line</label>
            <textarea id="pack-more" name="questions" className="ns-input mt-3 min-h-[76px]" rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the questions here…" />
            <button type="button" className="ns-btn ns-btn-dark ns-btn-sm mt-2.5" disabled={drafting || !pasted.trim()} onClick={() => void draftPasted()}>
              {drafting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {drafting ? "Drafting…" : "Draft answers"}
            </button>
          </div>
        </section>

        {/* Copy fields */}
        <div className="space-y-5">
          {longForm && (
            <section className="rounded-2xl border p-5" style={{ background: "var(--ns-tint-1)", borderColor: "var(--ns-tint-2)" }} aria-labelledby="pack-longform">
              <h2 id="pack-longform" className="text-[14px] font-semibold">This job applies through {longForm}</h2>
              <p className="t-small mt-1.5">Expect {LONG_FORM_PAGES.length} pages. Your answers below are in {longForm}&rsquo;s order.</p>
              <ul className="mt-3">
                {LONG_FORM_PAGES.map(([name, what]) => (
                  <li key={name} className="py-2.5" style={{ borderTop: "1px solid var(--ns-tint-2)" }}>
                    <p className="text-[13px] font-semibold">{name}</p>
                    <p className="t-small">{what}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="ns-panel" aria-labelledby="pack-copy">
            <h2 id="pack-copy" className="text-[15px] font-semibold">Copy into the form</h2>
            <p className="t-small mt-1.5">Click a row to copy. Tab copies the next one.</p>
            <div className="mt-3">
              {fields.map(([label, value], i) => (
                <button key={`${label}-${i}`} type="button" className="ns-row-copy" {...rowProps(label, value)}>
                  <span className="min-w-0">
                    <span className="t-small block">{label}</span>
                    <span className="t-body block truncate">{value}</span>
                  </span>
                  <span className="ns-row-copy-act" aria-hidden="true">Copy</span>
                </button>
              ))}
            </div>
          </section>

          {facts.roles.length > 0 && (
            <section className="ns-panel" aria-labelledby="pack-history">
              <h2 id="pack-history" className="text-[15px] font-semibold">Work history, role by role</h2>
              <div className="mt-3">
                {facts.roles.map((r, i) => (
                  <button key={i} type="button" className="ns-row-copy" {...rowProps(r.title, r.text)}>
                    <span className="min-w-0">
                      <span className="t-body block truncate font-medium">{[r.title, r.company].filter(Boolean).join(" · ")}</span>
                      <span className="t-small block">{r.dates}</span>
                    </span>
                    <span className="ns-row-copy-act" aria-hidden="true">Copy</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <div className="mt-8">
        {confirmDelete ? (
          <div role="alertdialog" aria-labelledby="pack-delete-q" className="flex flex-wrap items-center gap-2.5">
            <p id="pack-delete-q" className="text-[13.5px]">Delete this pack? Its answers go now. The tailored CV stays in your History.</p>
            <button type="button" className="ns-btn ns-btn-dark ns-btn-sm" disabled={deleting} onClick={() => void deletePack()}>{deleting ? "Deleting…" : "Delete"}</button>
            <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</button>
          </div>
        ) : (
          <button type="button" className="ns-link" onClick={() => setConfirmDelete(true)}>Delete this pack</button>
        )}
      </div>
    </div>
  )
}
