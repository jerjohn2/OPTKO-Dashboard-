import { isOpenPlay, isStaleIntel, isTriggerSoon } from "../lib/alerts";
import { todayLocal } from "../lib/dates";
import { formatDollars } from "../lib/money";
import { CISCO_VENDOR_ID } from "../lib/vendors";
import { useWorkspace } from "../state/WorkspaceContext";

export function DefensePage() {
  const { data } = useWorkspace();
  const today = todayLocal();
  const cisco = data.vendors.find((vendor) => vendor.id === CISCO_VENDOR_ID);
  const ciscoName = cisco?.name ?? "Cisco";
  const positions = data.positions.filter((position) => position.vendorId === CISCO_VENDOR_ID);
  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Unknown account";

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Defense Mode</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6">
        {ciscoName} is a vendor name in this workspace. This view lists the footprint already held under that name and the open plays sitting in the same accounts. No logo is shown.
      </p>
      {positions.length === 0 ? (
        <p className="mt-6 text-sm">No {ciscoName} footprint is stored in this browser.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {positions.map((position) => {
            const stale = isStaleIntel(position.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays);
            const soon =
              position.contractEndDate !== null &&
              isTriggerSoon(position.contractEndDate, today, data.settings.thresholds.triggerSoonDays);
            const pressure = data.plays.filter(
              (play) => play.accountId === position.accountId && isOpenPlay(play.status) && play.vendorId !== CISCO_VENDOR_ID,
            );
            return (
              <li key={position.id} className="rounded-lg border border-line bg-white px-4 py-4 text-sm dark:border-night-line dark:bg-night-card">
                <p className="text-lg font-semibold">{accountName(position.accountId)}</p>
                <p className="mt-1">
                  {ciscoName} · {position.domain} · {formatDollars(position.value)}
                </p>
                <p className="mt-1 text-stone-700 dark:text-stone-300">
                  {position.contractEndDate ? `Contract ends ${position.contractEndDate}` : "No contract end date"}
                  {soon ? " · Soon" : ""}
                  {stale ? " · Stale intel" : ""}
                </p>
                {position.notes ? <p className="mt-2 whitespace-pre-wrap">{position.notes}</p> : null}
                <div className="mt-3">
                  <p className="font-semibold">Open plays in this account</p>
                  {pressure.length === 0 ? (
                    <p className="mt-1">None. This hold is not paired with an open takeout play.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {pressure.map((play) => (
                        <li key={play.id}>
                          <a className="underline" href={`#/card/${encodeURIComponent(play.id)}`}>
                            {play.name}
                          </a>{" "}
                          · {play.status} · {data.vendors.find((vendor) => vendor.id === play.vendorId)?.name ?? "No vendor"}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="mt-3">
                  <a className="underline" href="#/footprint">
                    Edit this row on the Footprint Grid
                  </a>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
