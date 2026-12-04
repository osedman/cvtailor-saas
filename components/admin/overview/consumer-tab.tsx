"use client"

/**
 * Overview · Consumer tab: the journey this week, where people are stuck,
 * and the full charts folded away underneath.
 */
import { useMemo } from "react"
import { buildConsumerOverview } from "@/lib/admin-overview"
import { AllNumbers, type StatsPayload } from "@/components/admin/all-numbers"
import { JourneySteps, SectionHead, StoryCallout } from "./shared"

export function ConsumerTab({ stats, openStuck, onToggleStuck, onGo }: {
  stats: StatsPayload
  openStuck: string | null
  onToggleStuck: (key: string) => void
  onGo: (target: string) => void
}) {
  const overview = useMemo(() => buildConsumerOverview(stats.health), [stats])
  const stuck = useMemo(() => [...stats.health.stuck].sort((a, b) => b.count - a.count), [stats])

  return (
    <div className="flex flex-col gap-3.5">
      <SectionHead title="The journey this week"
        sub="Four steps every person goes through. Where a step can be compared with the week before, it is, and the one that fell furthest is marked." />
      <JourneySteps steps={overview.steps} />
      <StoryCallout story={overview.story} onGo={onGo} />

      <SectionHead title="Where people are stuck" sub="Largest group first. Open a group to see the people in it." />
      <ul className="ns-admin-card px-4">
        {stuck.map((b, i) => {
          const open = openStuck === b.key
          return (
            <li key={b.key} id={`stuck-${b.key}`} className={i > 0 ? "border-t border-[#eee6da]" : ""}>
              <div className="flex items-center gap-3.5 py-3">
                <span className={`w-11 shrink-0 text-right text-[15px] font-bold tabular-nums ${i === 0 && b.count > 0 ? "text-[#b3341b]" : "text-[#1e1813]"}`}>{b.count}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-[#1e1813]">{b.label}</span>
                  <span className="block text-[11.5px] text-[#5c534c]">{b.meaning}</span>
                </span>
                {b.count > 0 && (
                  <button type="button" className="ns-admin-link shrink-0" aria-expanded={open} aria-controls={`stuck-${b.key}-people`}
                    onClick={() => onToggleStuck(b.key)}>
                    {open ? "Hide people" : "See people"}
                  </button>
                )}
              </div>
              {open && (
                <ul id={`stuck-${b.key}-people`} className="flex flex-wrap gap-1.5 pb-3.5 pl-[58px]">
                  {b.users.map((u) => (
                    <li key={u} className="rounded bg-[#f9f6f0] px-2 py-0.5 text-[11.5px] text-[#1e1813]/75">{u}</li>
                  ))}
                  {b.count > b.users.length && <li className="px-1 text-[11.5px] text-[#5c534c]">and {b.count - b.users.length} more</li>}
                </ul>
              )}
            </li>
          )
        })}
      </ul>

      <SectionHead title="All the numbers" sub="The full charts and tables, closed until you open them." />
      <AllNumbers stats={stats} />
    </div>
  )
}
