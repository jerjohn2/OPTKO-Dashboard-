import { useMemo, useState } from "react";
import { applyBoardFilter, bandCounts, pipelineValue, rankOpenPlays, type BoardFilter } from "../lib/board";
import { todayLocal } from "../lib/dates";
import { formatDollars } from "../lib/money";
import { useWorkspace } from "../state/WorkspaceContext";
import { ATTACK_BANDS, SEGMENTS, type AttackBand, type Segment } from "../types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";

export function BoardPage() {
  const { data } = useWorkspace();
  const today = todayLocal();
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<Segment | "all">("all");
  const [vendorId, setVendorId] = useState("all");
  const [band, setBand] = useState<AttackBand | "all">("all");
  const [stalledOnly, setStalledOnly] = useState(false);

  const filter: BoardFilter = { search, segment, vendorId, band, stalledOnly };
  const ranked = useMemo(() => rankOpenPlays(data, today), [data, today]);
  const visible = useMemo(() => applyBoardFilter(ranked, data.accounts, filter), [ranked, data.accounts, filter]);
  const counts = bandCounts(visible);
  const value = pipelineValue(
    visible.map((row) => row.play),
    data.positions,
  );
  const stalled = visible.filter((row) => row.stalled);
  const top = visible.slice(0, 10);
  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Unknown account";
  const vendorName = (id: string | null) => data.vendors.find((vendor) => vendor.id === id)?.name ?? "No vendor";

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Takeout Board</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-700 dark:text-stone-300">
        Open plays ranked by attack score, then by the footprint value. A position’s dollars are counted once even when several plays use it. Parked, won, and lost plays stay off this board.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Open plays" value={String(visible.length)} />
        <Kpi label="Pipeline value" value={formatDollars(value)} />
        <Kpi label="Attack Now" value={String(counts["Attack Now"])} />
        <Kpi label="Stalled" value={String(stalled.length)} />
      </div>
      <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">
        Develop {counts.Develop} · Plant the Flag {counts["Plant the Flag"]}
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-5">
        <label className="text-sm font-semibold">
          Search
          <input className={inputClass} value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          Segment
          <select className={inputClass} value={segment} onChange={(event) => setSegment(event.target.value as Segment | "all")}>
            <option value="all">All segments</option>
            {SEGMENTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Vendor
          <select className={inputClass} value={vendorId} onChange={(event) => setVendorId(event.target.value)}>
            <option value="all">All vendors</option>
            {data.vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Band
          <select className={inputClass} value={band} onChange={(event) => setBand(event.target.value as AttackBand | "all")}>
            <option value="all">All bands</option>
            {ATTACK_BANDS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={stalledOnly} onChange={(event) => setStalledOnly(event.target.checked)} />
          Stalled only
        </label>
      </div>

      <section className="mt-5" aria-labelledby="stalled-heading">
        <h2 id="stalled-heading" className="text-lg font-semibold">
          Stalled alerts
        </h2>
        {stalled.length === 0 ? (
          <p className="mt-2 text-sm">No stalled plays in this view.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {stalled.map((row) => (
              <li key={row.play.id}>
                <a className="block rounded-md border border-amber-700/40 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" href={`#/card/${encodeURIComponent(row.play.id)}`}>
                  <span className="font-semibold">{row.play.name}</span>
                  <span className="mt-1 block">
                    {accountName(row.play.accountId)} · {row.reasons.length} stall {row.reasons.length === 1 ? "reason" : "reasons"}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" aria-labelledby="top-heading">
        <h2 id="top-heading" className="text-lg font-semibold">
          Top 10
        </h2>
        <p className="mt-1 text-sm">
          {visible.length === 0
            ? "No open plays match these filters."
            : `Showing ${top.length} of ${visible.length} open ${visible.length === 1 ? "play" : "plays"}.`}
        </p>
        <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white dark:border-night-line dark:bg-night-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <caption className="sr-only">Highest ranked open plays</caption>
            <thead>
              <tr className="border-b border-line dark:border-night-line">
                <th className="px-3 py-2">Play</th>
                <th className="px-3 py-2">Score</th>
                <th className="px-3 py-2">Band</th>
                <th className="px-3 py-2">Value</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {top.map((row) => (
                <tr key={row.play.id} className="border-b border-line dark:border-night-line">
                  <td className="px-3 py-3">
                    <a className="font-semibold underline" href={`#/card/${encodeURIComponent(row.play.id)}`}>
                      {row.play.name}
                    </a>
                    <div className="mt-1 text-xs text-stone-600 dark:text-stone-300">
                      {accountName(row.play.accountId)} · {vendorName(row.play.vendorId)}
                      {row.stalled ? " · Stalled" : ""}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-semibold">{row.attackScore}</td>
                  <td className="px-3 py-3">{row.band}</td>
                  <td className="px-3 py-3">{formatDollars(row.positionValue === 0 ? null : row.positionValue)}</td>
                  <td className="px-3 py-3">{row.play.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3 dark:border-night-line dark:bg-night-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
