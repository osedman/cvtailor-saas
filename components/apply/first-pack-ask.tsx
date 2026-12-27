"use client"

/**
 * Frame 49, screen 2: the Apply profile, asked once in the first pack (FR-F1).
 * Figma file AWRRbEOX6rLsltutFDL3zs, node 796:2, signed off 27 Dec 2026.
 *
 * Shown at the top of the Answers column while the Apply profile is empty.
 * Blank fields are simply not saved; nothing is guessed. The phone opens
 * prefilled from the CV and is only stored when the candidate saves it.
 */
import { useState } from "react"

export type AskValues = { phone: string; right_to_work: string; notice_period: string; salaryMin: string; salaryMax: string }

export function FirstPackAsk({ phoneFromCv, saving, onSave, onSkip }: {
  phoneFromCv: string
  saving: boolean
  onSave: (v: AskValues) => void
  onSkip: () => void
}) {
  const [v, setV] = useState<AskValues>({ phone: phoneFromCv, right_to_work: "", notice_period: "", salaryMin: "", salaryMax: "" })
  const set = (k: keyof AskValues) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [k]: e.target.value }))
  const empty = !Object.values(v).some((x) => x.trim())

  return (
    <form
      className="mt-4 rounded-xl border p-5"
      style={{ background: "var(--ns-tint-1)", borderColor: "var(--ns-tint-2)" }}
      aria-labelledby="pack-ask"
      onSubmit={(e) => { e.preventDefault(); if (!empty) onSave(v) }}
    >
      <h3 id="pack-ask" className="text-[15px] font-semibold">Four facts every form asks</h3>
      <p className="t-small mt-1.5">Add them once and every pack uses them, exactly as you wrote them. We never guess one.</p>

      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="ask-phone" className="t-small">Phone</label>
          <input id="ask-phone" name="phone" type="tel" autoComplete="tel" className="ns-input mt-1" placeholder="+44 7700 900123…" value={v.phone} onChange={set("phone")} />
          {phoneFromCv && v.phone === phoneFromCv && <p className="t-small mt-1">From your CV. Check it.</p>}
        </div>
        <div>
          <label htmlFor="ask-rtw" className="t-small">Right to work in the UK</label>
          <input id="ask-rtw" name="right_to_work" type="text" autoComplete="off" className="ns-input mt-1" placeholder="Yes, British citizen…" value={v.right_to_work} onChange={set("right_to_work")} />
        </div>
        <div>
          <label htmlFor="ask-notice" className="t-small">Notice period</label>
          <input id="ask-notice" name="notice_period" type="text" autoComplete="off" className="ns-input mt-1" placeholder="One month…" value={v.notice_period} onChange={set("notice_period")} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="ask-salary-min" className="t-small">Salary from (£ a year)</label>
            <input id="ask-salary-min" name="salary-min" type="text" inputMode="numeric" autoComplete="off" className="ns-input mt-1" placeholder="68000…" value={v.salaryMin} onChange={set("salaryMin")} />
          </div>
          <div>
            <label htmlFor="ask-salary-max" className="t-small">To (£ a year)</label>
            <input id="ask-salary-max" name="salary-max" type="text" inputMode="numeric" autoComplete="off" className="ns-input mt-1" placeholder="72000…" value={v.salaryMax} onChange={set("salaryMax")} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="ns-btn ns-btn-dark ns-btn-sm" disabled={saving || empty}>{saving ? "Saving…" : "Save to my profile"}</button>
        <button type="button" className="ns-btn ns-btn-secondary ns-btn-sm" disabled={saving} onClick={onSkip}>Skip for now</button>
      </div>
    </form>
  )
}
