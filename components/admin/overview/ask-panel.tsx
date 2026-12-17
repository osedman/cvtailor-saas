"use client"

/**
 * "Ask about an issue": a side panel where an admin types a question in
 * plain words and gets an answer from admin data, with what it looked at
 * and a button to the right screen. It can look, not change.
 * Built to the Figma frame "Admin — Ask about an issue (side panel 440)".
 */
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { adminErrorMessage } from "@/components/admin/admin-shell"
import { QUESTION_MAX, type AskAnswer, type AskTurn } from "@/lib/admin-ask"

const SUGGESTIONS = [
  "What changed in the last 24 hours?",
  "Which integrations are failing or switched off?",
  "Did the scheduled jobs run this week?",
]

type Turn = { role: "user"; content: string } | ({ role: "assistant" } & AskAnswer)

export function AskPanel({ onClose, onGo }: { onClose: () => void; onGo: (target: string) => void }) {
  const router = useRouter()
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    input.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [turns, busy])

  async function send(question: string) {
    const q = question.trim()
    if (!q || busy) return
    setError(null)
    setBusy(true)
    const history: AskTurn[] = turns.map((t) => ({ role: t.role, content: t.role === "user" ? t.content : t.answer }))
    setTurns((prev) => [...prev, { role: "user", content: q }])
    setText("")
    try {
      const res = await fetch("/api/admin/ask", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, history }),
      })
      if (!res.ok) throw new Error(await adminErrorMessage(res, "The assistant could not answer just now."))
      const answer = (await res.json()) as AskAnswer
      setTurns((prev) => [...prev, { role: "assistant", ...answer }])
    } catch (e) {
      setError(e instanceof Error ? e.message : "The assistant could not answer just now.")
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  function follow(href: string) {
    onClose()
    if (href.startsWith("/admin/overview?tab=")) onGo(`tab:${href.split("=")[1]}`)
    else router.push(href)
  }

  return (
    <>
      <div className="ns-admin-ask-scrim" onClick={onClose} aria-hidden />
      <aside className="ns-admin-ask" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <header className="flex items-center justify-between gap-3 border-b border-[#eee6da] px-5 py-4">
          <div>
            <h2 id="ask-title" className="text-[15px] font-bold text-[#1e1813]">Ask about an issue</h2>
            <p className="text-[11.5px] text-[#5c534c]">Answers from admin data. It can look, not change.</p>
          </div>
          <button type="button" className="ns-admin-link !text-[#1e1813]/70" onClick={onClose}>Close</button>
        </header>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-5" aria-live="polite">
          {turns.map((t, i) => t.role === "user" ? (
            <div key={i} className="ml-auto max-w-[300px] rounded-xl bg-[#1e1813] px-3.5 py-3">
              <p className="text-[10.5px] font-bold tracking-[0.04em] text-white/60">YOU</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-[1.5] text-white">{t.content}</p>
            </div>
          ) : (
            <div key={i} className="mr-auto max-w-[360px] rounded-xl border border-[#eee6da] bg-[#f9f6f0] px-3.5 py-3">
              <p className="text-[10.5px] font-bold tracking-[0.04em] text-[#5c534c]">TAILR ADMIN</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-[1.5] text-[#1e1813]">{t.answer}</p>
              {t.lookedAt.length > 0 && (
                <div className="mt-3">
                  <p className="text-[10.5px] font-bold text-[#5c534c]">Looked at</p>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {t.lookedAt.map((s) => <li key={s} className="text-[11.5px] font-medium text-[#b3341b]">{s}</li>)}
                  </ul>
                </div>
              )}
              {t.open && (
                <button type="button" className="ns-admin-btn ns-admin-btn-primary mt-3" onClick={() => follow(t.open!.href)}>{t.open.label}</button>
              )}
            </div>
          ))}
          {busy && (
            <p className="flex items-center gap-2 text-[12.5px] text-[#5c534c]" role="status">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#dc4f33]" aria-hidden /> Looking through the admin data…
            </p>
          )}
          {error && <p role="alert" className="text-[12.5px] font-medium text-[#b3341b]">{error}</p>}
          {turns.length === 0 && !busy && (
            <div className="flex flex-col items-start gap-1.5">
              <p className="text-[10.5px] font-bold text-[#5c534c]">Try asking</p>
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="ns-admin-filter !bg-white" onClick={() => void send(s)}>{s}</button>
              ))}
            </div>
          )}
          <div ref={end} />
        </div>

        <form className="flex flex-col gap-2 border-t border-[#eee6da] px-5 py-4"
          onSubmit={(e) => { e.preventDefault(); void send(text) }}>
          <label htmlFor="ask-input" className="sr-only">Your question</label>
          <div className="flex items-end gap-2.5">
            <textarea id="ask-input" ref={input} rows={2} maxLength={QUESTION_MAX} className="ns-admin-input flex-1 resize-none"
              placeholder="Describe the issue in your own words" value={text} readOnly={busy} aria-busy={busy}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text) } }} />
            <button type="submit" className="ns-admin-btn ns-admin-btn-primary" disabled={busy || text.trim().length < 3}>Ask</button>
          </div>
          <p className="text-[11px] leading-[1.45] text-[#5c534c]">
            It sees counts, statuses and the activity log. It never sees CVs, candidate details, job descriptions or email addresses. Questions are recorded in Activity.
          </p>
        </form>
      </aside>
    </>
  )
}
