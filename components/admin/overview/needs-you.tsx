"use client"

/**
 * "Needs you": what to act on today, across consumer, agencies and
 * integrations, most urgent first. Stays above the tabs.
 */
import { URGENCY_LABELS, type NeedsYouItem } from "@/lib/admin-overview"
import { SectionHead } from "./shared"

export function NeedsYou({ items, loading, onGo }: { items: NeedsYouItem[]; loading: boolean; onGo: (target: string) => void }) {
  return (
    <section aria-labelledby="needs-you" className="flex flex-col gap-3.5">
      <SectionHead id="needs-you" title="Needs you" count={items.length}
        sub="Across consumer, agencies and integrations, most urgent first." />
      {loading ? (
        <div className="ns-admin-card px-4 py-4 text-[12.5px] text-[#5c534c]" role="status">Checking what needs you…</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#eee6da] px-4 py-4">
          <p className="text-[13.5px] font-semibold text-[#1e1813]">Nothing needs you today.</p>
          <p className="mt-0.5 text-[12.5px] text-[#5c534c]">No failing integration, no review queue, no stuck agency job and no one near a limit.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => (
            <li key={item.key}
              className={`ns-admin-card flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3.5 ${item.urgency === "urgent" ? "!border-[#b3341b]" : ""}`}>
              <div className="sm:w-[104px] sm:shrink-0">
                <span className={`ns-admin-chip ${item.urgency === "urgent" ? "ns-admin-chip-solid" : item.urgency === "week" ? "ns-admin-chip-warn" : ""}`}>
                  {URGENCY_LABELS[item.urgency]}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-[#1e1813]">{item.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[#5c534c]">{item.detail}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <span className="ns-admin-chip ns-admin-chip-quiet">{item.product}</span>
                {item.cta && (
                  <button type="button" className={`ns-admin-btn ${item.urgency === "urgent" ? "ns-admin-btn-primary" : ""}`}
                    onClick={() => onGo(item.cta!.target)}>
                    {item.cta.label}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
