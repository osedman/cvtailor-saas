"use client"

/**
 * Pieces the Overview tabs share: the section heading, the journey steps
 * with the weakest one marked, and the one-sentence story under them.
 * Built to the Figma frames "Admin — Overview · Consumer tab / Agencies tab".
 */
import type { JourneyStep, Story } from "@/lib/admin-overview"

export function SectionHead({ title, sub, count, id }: { title: string; sub?: string; count?: number; id?: string }) {
  return (
    <header className="pt-3.5">
      <div className="flex items-center gap-2">
        <h2 id={id} className="text-[15px] font-bold text-[#1e1813]">{title}</h2>
        {count != null && count > 0 && <span className="ns-admin-count tabular-nums">{count}</span>}
      </div>
      {sub && <p className="mt-0.5 text-[12.5px] leading-[1.5] text-[#5c534c]">{sub}</p>}
    </header>
  )
}

export function JourneySteps({ steps }: { steps: JourneyStep[] }) {
  return (
    <ol className={`grid grid-cols-2 gap-2.5 ${steps.length === 5 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
      {steps.map((s) => (
        <li key={s.key} className="ns-admin-step flex flex-col gap-1.5" data-weakest={s.weakest}>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5c534c]">{s.eyebrow}</p>
          <p className="text-[28px] font-bold leading-none tabular-nums text-[#1e1813]">{s.value}</p>
          <p className="text-[12.5px] font-medium leading-[1.35] text-[#1e1813]/75">{s.label}</p>
          {s.change && (
            <p className={`text-[11.5px] font-medium tabular-nums ${s.direction === "down" ? "text-[#b3341b]" : s.direction === "flat" ? "text-[#5c534c]" : "text-[#1e1813]/75"}`}>
              {s.change}
            </p>
          )}
          {s.weakest && <span className="ns-admin-chip ns-admin-chip-coral mt-0.5 self-start">Biggest drop</span>}
        </li>
      ))}
    </ol>
  )
}

export function StoryCallout({ story, onGo }: { story: Story; onGo: (target: string) => void }) {
  return (
    <div className="ns-admin-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-[#1e1813]">{story.headline}</p>
        <p className="mt-1 text-[12.5px] leading-[1.5] text-[#1e1813]/70">{story.detail}</p>
      </div>
      {story.cta && (
        <button type="button" className="ns-admin-btn ns-admin-btn-primary shrink-0" onClick={() => onGo(story.cta!.target)}>
          {story.cta.label}
        </button>
      )}
    </div>
  )
}

/** "Could not load" for one part of the page, so the rest still shows. */
export function PartError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="ns-admin-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <p className="text-[12.5px] font-medium text-[#b3341b]">{what}</p>
      <button type="button" className="ns-admin-btn ns-admin-btn-sm" onClick={onRetry}>Try again</button>
    </div>
  )
}
