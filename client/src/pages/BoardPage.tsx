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
        <Kpi label="Open plays" value={String(visible.length)} tone="blue" />
        <Kpi label="Pipeline value" value={formatDollars(value)} tone="hold" />
        <Kpi label="Attack Now" value={String(counts["Attack Now"])} tone="attack" />
        <Kpi label="Stalled" value={String(stalled.length)} tone="develop" />
      </div>
      <p className="mt-3 flex flex-wrap gap-2 text-sm text-stone-700 dark:text-stone-300">
        <span className="band band-develop">Develop {counts.Develop}</span>
        <span className="band band-plant">Plant the Flag {counts["Plant the Flag"]}</span>
      </p>

      <div className="filters mt-5 grid gap-3 md:grid-cols-5">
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
          <ul className="mt-3 overflow-hidden rounded-2xl border border-amber-700/25 bg-white dark:border-amber-200/20 dark:bg-night-card">
            {stalled.map((row) => (
              <li key={row.play.id} className="border-b border-amber-700/15 last:border-b-0 dark:border-amber-200/10">
                <a className="flex items-center justify-between gap-4 border-l-[3px] border-l-[#b2650c] px-3 py-2.5 text-sm hover:bg-amber-50 dark:hover:bg-amber-950/30" href={`#/card/${encodeURIComponent(row.play.id)}`}>
                  <span>
                    <span className="font-semibold">{row.play.name}</span>
                    <span className="mt-0.5 block text-xs text-stone-600 dark:text-stone-300">{accountName(row.play.accountId)}</span>
                  </span>
                  <span className="band band-develop shrink-0">
                    {row.reasons.length} {row.reasons.length === 1 ? "reason" : "reasons"}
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
                  <td className="px-3 py-3">
                    <Band band={row.band} />
                  </td>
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

function Kpi({ label, value, tone }: { label: string; value: string; tone: "blue" | "hold" | "attack" | "develop" }) {
  const accent = tone === "attack" ? "border-t-[#b81d41]" : tone === "develop" ? "border-t-[#b2650c]" : tone === "hold" ? "border-t-[#087d5b]" : "border-t-[#1a6eb5]";
  return (
    <div className={`rounded-2xl border border-line border-t-[3px] bg-white px-4 py-3.5 shadow-sm dark:border-night-line dark:bg-night-card ${accent}`}>
      <p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{label}</p>
      <p className="mt-1 text-[1.7rem] leading-none font-bold tracking-[-0.04em]">{value}</p>
    </div>
  );
}

function Band({ band }: { band: string }) {
  const tone = band === "Attack Now" ? "band-attack" : band === "Develop" ? "band-develop" : band === "Plant the Flag" ? "band-plant" : "band-neutral";
  return <span className={`band ${tone}`}>{band}</span>;
}
