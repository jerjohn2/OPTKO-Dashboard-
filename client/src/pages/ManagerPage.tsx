import { isStaleIntel, stallInputForPlay, stallReasons } from "../lib/alerts";
import { bandCounts, pipelineValue, rankOpenPlays } from "../lib/board";
import { todayLocal } from "../lib/dates";
import { formatDollars } from "../lib/money";
import { buildTimeline } from "../lib/timeline";
import { useWorkspace } from "../state/WorkspaceContext";

export function ManagerPage() {
  const { data } = useWorkspace();
  const today = todayLocal();
  const ranked = rankOpenPlays(data, today);
  const counts = bandCounts(ranked);
  const value = pipelineValue(
    ranked.map((row) => row.play),
    data.positions,
  );
  const stalled = ranked.filter((row) => row.stalled);
  const soon = buildTimeline(data, today).filter((item) => item.soon);
  const staleNotes = data.competitorNotes.filter((note) =>
    isStaleIntel(note.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays),
  );
  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Unknown account";

  return (
    <article className="print-sheet">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Manager Summary</h1>
          <p className="mt-2 text-sm">Prepared {today}. This page stays in this browser.</p>
        </div>
        <button type="button" className="no-print rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white" onClick={() => window.print()}>
          Print summary
        </button>
      </div>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Summary numbers">
        <Stat label="Open plays" value={String(ranked.length)} accent="border-t-[#1a6eb5]" />
        <Stat label="Pipeline value" value={formatDollars(value)} accent="border-t-[#087d5b]" />
        <Stat label="Stalled" value={String(stalled.length)} accent="border-t-[#b2650c]" />
        <Stat label="Soon items" value={String(soon.length)} accent="border-t-[#1a6eb5]" />
      </section>
      <p className="mt-3 flex flex-wrap gap-2 text-sm">
        <span className="band band-attack">Attack Now {counts["Attack Now"]}</span>
        <span className="band band-develop">Develop {counts.Develop}</span>
        <span className="band band-plant">Plant the Flag {counts["Plant the Flag"]}</span>
      </p>

      <section className="mt-6" aria-labelledby="manager-top">
        <h2 id="manager-top" className="text-lg font-semibold">
          Top open plays
        </h2>
        {ranked.length === 0 ? (
          <p className="mt-2 text-sm">No open plays.</p>
        ) : (
          <ol className="mt-2 space-y-2 text-sm">
            {ranked.slice(0, 10).map((row, index) => (
              <li key={row.play.id}>
                {index + 1}. {row.play.name} · {accountName(row.play.accountId)} · score {row.attackScore} · {row.band} ·{" "}
                {formatDollars(row.positionValue === 0 ? null : row.positionValue)}
                {row.stalled ? " · Stalled" : ""}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-6" aria-labelledby="manager-stalled">
        <h2 id="manager-stalled" className="text-lg font-semibold">
          Stalled
        </h2>
        {stalled.length === 0 ? (
          <p className="mt-2 text-sm">No stalled open plays.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {stalled.map((row) => (
              <li key={row.play.id}>
                {row.play.name} · {accountName(row.play.accountId)} ·{" "}
                {stallReasons(stallInputForPlay(row.play, data.activities, today, data.settings.thresholds))
                  .map((reason) =>
                    reason === "no-next-move"
                      ? "no next move"
                      : reason === "overdue-next-move"
                        ? "next move date is past"
                        : "no recent activity",
                  )
                  .join(", ")}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" aria-labelledby="manager-soon">
        <h2 id="manager-soon" className="text-lg font-semibold">
          Coming up
        </h2>
        {soon.length === 0 ? (
          <p className="mt-2 text-sm">Nothing falls inside the trigger window.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {soon.map((item) => (
              <li key={`${item.source}-${item.id}`}>
                {item.date} · {item.label} · {accountName(item.accountId)} · {item.source === "contract" ? "Contract end" : item.kind}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" aria-labelledby="manager-notes">
        <h2 id="manager-notes" className="text-lg font-semibold">
          Stale competitor notes
        </h2>
        {staleNotes.length === 0 ? (
          <p className="mt-2 text-sm">No stale competitor notes.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {staleNotes.map((note) => (
              <li key={note.id}>
                {accountName(note.accountId)} · {data.vendors.find((vendor) => vendor.id === note.vendorId)?.name ?? "Vendor"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className={`rounded-2xl border border-line border-t-[3px] bg-white px-4 py-3.5 shadow-sm dark:border-night-line dark:bg-night-card ${accent}`}>
      <p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{label}</p>
      <p className="mt-1 text-[1.7rem] leading-none font-bold tracking-[-0.04em]">{value}</p>
    </div>
  );
}
