import { useMemo, useState } from "react";
import { Dialog } from "../components/Dialog";
import { isStaleIntel } from "../lib/alerts";
import { todayLocal } from "../lib/dates";
import {
  accountsForFilter,
  cellPositions,
  createPlayFromPosition,
  isCompetitorPosition,
  removeAccount,
  removePosition,
  type FootprintFilter,
} from "../lib/footprint";
import { formatDollars, parseDollars } from "../lib/money";
import { useWorkspace } from "../state/WorkspaceContext";
import { DOMAINS, SEGMENTS, type Account, type Domain, type Position, type Segment } from "../types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";
const buttonClass = "rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line";
const primaryClass = "rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white";

type AccountDraft = {
  id: string | null;
  name: string;
  segment: Segment;
  locality: string;
  notes: string;
};

type PositionDraft = {
  id: string | null;
  accountId: string;
  domain: Domain;
  vendorId: string;
  contractEndDate: string;
  lastVerifiedDate: string;
  value: string;
  notes: string;
};

export function FootprintPage() {
  const { data, update } = useWorkspace();
  const today = todayLocal();
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<Segment | "all">("all");
  const [vendorId, setVendorId] = useState("all");
  const [staleOnly, setStaleOnly] = useState(false);
  const [showC2, setShowC2] = useState(false);
  const [accountDraft, setAccountDraft] = useState<AccountDraft | null>(null);
  const [positionDraft, setPositionDraft] = useState<PositionDraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ kind: "account" | "position"; id: string; label: string } | null>(null);

  const filter: FootprintFilter = {
    search,
    segment,
    vendorId,
    staleOnly,
    today,
    staleDays: data.settings.thresholds.staleIntelDays,
  };
  const accounts = useMemo(
    () => accountsForFilter(data.accounts, data.positions, filter),
    [data.accounts, data.positions, filter],
  );
  const vendorName = (id: string) => data.vendors.find((vendor) => vendor.id === id)?.name ?? "Unknown vendor";
  const category2Total = (accountId: string) => {
    const amounts = data.erateRecords
      .filter((record) => record.accountId === accountId && record.category === "Category 2" && record.availableDollars !== null)
      .map((record) => record.availableDollars ?? 0);
    return amounts.length === 0 ? null : amounts.reduce((sum, amount) => sum + amount, 0);
  };

  function saveAccount() {
    if (!accountDraft) return;
    const name = accountDraft.name.trim();
    if (!name) {
      setFormError("Enter an account name.");
      return;
    }
    update((current) => {
      if (accountDraft.id) {
        return {
          ...current,
          accounts: current.accounts.map((account) =>
            account.id === accountDraft.id
              ? { ...account, name, segment: accountDraft.segment, locality: accountDraft.locality, notes: accountDraft.notes }
              : account,
          ),
        };
      }
      const account: Account = {
        id: crypto.randomUUID(),
        name,
        segment: accountDraft.segment,
        locality: accountDraft.locality.trim(),
        notes: accountDraft.notes,
        createdDate: today,
      };
      return { ...current, accounts: [...current.accounts, account] };
    });
    setAccountDraft(null);
    setFormError(null);
  }

  function savePosition() {
    if (!positionDraft) return;
    if (!positionDraft.accountId || !positionDraft.vendorId) {
      setFormError("Choose an account and a vendor.");
      return;
    }
    const value = parseDollars(positionDraft.value);
    if (value === undefined) {
      setFormError("Value must be a whole dollar amount, or left blank.");
      return;
    }
    update((current) => {
      const next: Position = {
        id: positionDraft.id ?? crypto.randomUUID(),
        accountId: positionDraft.accountId,
        domain: positionDraft.domain,
        vendorId: positionDraft.vendorId,
        contractEndDate: positionDraft.contractEndDate || null,
        lastVerifiedDate: positionDraft.lastVerifiedDate || null,
        value,
        notes: positionDraft.notes,
      };
      const positions = positionDraft.id
        ? current.positions.map((position) => (position.id === positionDraft.id ? next : position))
        : [...current.positions, next];
      return { ...current, positions };
    });
    setPositionDraft(null);
    setFormError(null);
  }

  function startPlay(position: Position) {
    const account = data.accounts.find((item) => item.id === position.accountId);
    const play = createPlayFromPosition(position, account?.name ?? "Account", today);
    update((current) => ({ ...current, plays: [...current.plays, play] }));
    window.location.hash = `#/card/${encodeURIComponent(play.id)}`;
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Footprint Grid</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-700 dark:text-stone-300">
            Each cell can hold more than one vendor. Stale means the last check is missing or older than{" "}
            {data.settings.thresholds.staleIntelDays} days. Cisco rows are the footprint you already hold.
          </p>
        </div>
        <button
          type="button"
          className={primaryClass}
          onClick={() => {
            setFormError(null);
            setAccountDraft({ id: null, name: "", segment: "State Agency", locality: "", notes: "" });
          }}
        >
          Add account
        </button>
      </div>

      <div className="filters mt-5 grid gap-3 md:grid-cols-3">
        <label className="text-sm font-semibold">
          Search accounts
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
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={staleOnly} onChange={(event) => setStaleOnly(event.target.checked)} />
          Stale intel only
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={showC2} onChange={(event) => setShowC2(event.target.checked)} />
          Show C2 dollars
        </label>
      </div>

      <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-white dark:border-night-line dark:bg-night-card">
        <table className="min-w-[1380px] w-full border-collapse text-left text-sm">
          <caption className="sr-only">Installed footprint by account and technology area</caption>
          <thead>
            <tr className="border-b border-line dark:border-night-line">
              <th scope="col" className="px-3 py-2 font-semibold">
                Account
              </th>
              {DOMAINS.map((domain) => (
                <th key={domain} scope="col" className="px-3 py-2 font-semibold">
                  {domain}
                </th>
              ))}
              {showC2 ? (
                <th scope="col" className="px-3 py-2 font-semibold">
                  C2 dollars
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={DOMAINS.length + 1 + (showC2 ? 1 : 0)} className="px-3 py-6 text-stone-600 dark:text-stone-300">
                  No accounts match these filters.
                </td>
              </tr>
            ) : (
              accounts.map((account) => (
                <tr key={account.id} className="border-b border-line align-top dark:border-night-line">
                  <th scope="row" className="px-3 py-3 font-semibold">
                    <div>{account.name}</div>
                    <div className="mt-1 text-xs font-normal text-stone-600 dark:text-stone-300">
                      {account.segment}
                      {account.locality ? ` · ${account.locality}` : ""}
                    </div>
                    <div className="mt-2 flex gap-2 font-normal">
                      <button type="button" className="text-xs underline" onClick={() => openAccount(account)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-xs underline"
                        onClick={() => setPendingDelete({ kind: "account", id: account.id, label: account.name })}
                      >
                        Delete
                      </button>
                    </div>
                  </th>
                  {DOMAINS.map((domain) => {
                    const rows = cellPositions(data.positions, account.id, domain, filter);
                    return (
                      <td key={domain} className="px-3 py-3">
                        <ul className="space-y-3">
                          {rows.map((position) => {
                            const stale = isStaleIntel(position.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays);
                            return (
                              <li key={position.id} className="rounded-md bg-paper px-2 py-2 dark:bg-night">
                                <div className="font-semibold">{vendorName(position.vendorId)}</div>
                                <div className="mt-1 text-xs leading-5 text-stone-700 dark:text-stone-300">
                                  {formatDollars(position.value)}
                                  {position.contractEndDate ? ` · ends ${position.contractEndDate}` : ""}
                                </div>
                                {stale ? (
                                  <p className="mt-1 text-xs font-semibold text-amber-900 dark:text-amber-100">Stale intel</p>
                                ) : (
                                  <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
                                    Checked {position.lastVerifiedDate}
                                  </p>
                                )}
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button type="button" className="text-xs underline" onClick={() => openPosition(position)}>
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="text-xs underline"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: "position",
                                        id: position.id,
                                        label: `${vendorName(position.vendorId)} ${domain}`,
                                      })
                                    }
                                  >
                                    Delete
                                  </button>
                                  {isCompetitorPosition(position) ? (
                                    <button type="button" className="text-xs font-semibold underline" onClick={() => startPlay(position)}>
                                      Start a play
                                    </button>
                                  ) : null}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                        <button
                          type="button"
                          className="mt-2 text-xs underline"
                          onClick={() =>
                            openPosition({
                              id: "",
                              accountId: account.id,
                              domain,
                              vendorId: data.vendors[0]?.id ?? "",
                              contractEndDate: null,
                              lastVerifiedDate: null,
                              value: null,
                              notes: "",
                            })
                          }
                        >
                          Add vendor
                        </button>
                      </td>
                    );
                  })}
                  {showC2 ? <td className="px-3 py-3">{formatDollars(category2Total(account.id))}</td> : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {accountDraft ? (
        <Dialog title={accountDraft.id ? "Edit account" : "Add account"} onClose={() => setAccountDraft(null)}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold">
              Name
              <input className={inputClass} value={accountDraft.name} onChange={(event) => setAccountDraft({ ...accountDraft, name: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Segment
              <select className={inputClass} value={accountDraft.segment} onChange={(event) => setAccountDraft({ ...accountDraft, segment: event.target.value as Segment })}>
                {SEGMENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Locality
              <input className={inputClass} value={accountDraft.locality} onChange={(event) => setAccountDraft({ ...accountDraft, locality: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Notes
              <textarea className={inputClass} rows={3} value={accountDraft.notes} onChange={(event) => setAccountDraft({ ...accountDraft, notes: event.target.value })} />
            </label>
            {formError ? <p role="alert" className="text-sm text-red-800 dark:text-red-200">{formError}</p> : null}
            <div className="flex gap-3">
              <button type="button" className={primaryClass} onClick={saveAccount}>
                Save account
              </button>
              <button type="button" className={buttonClass} onClick={() => setAccountDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {positionDraft ? (
        <Dialog title={positionDraft.id ? "Edit footprint row" : "Add footprint row"} onClose={() => setPositionDraft(null)}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold">
              Account
              <select className={inputClass} value={positionDraft.accountId} onChange={(event) => setPositionDraft({ ...positionDraft, accountId: event.target.value })}>
                {data.accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Area
              <select className={inputClass} value={positionDraft.domain} onChange={(event) => setPositionDraft({ ...positionDraft, domain: event.target.value as Domain })}>
                {DOMAINS.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Vendor
              <select className={inputClass} value={positionDraft.vendorId} onChange={(event) => setPositionDraft({ ...positionDraft, vendorId: event.target.value })}>
                {data.vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Contract end
              <input type="date" className={inputClass} value={positionDraft.contractEndDate} onChange={(event) => setPositionDraft({ ...positionDraft, contractEndDate: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Last verified
              <input type="date" className={inputClass} value={positionDraft.lastVerifiedDate} onChange={(event) => setPositionDraft({ ...positionDraft, lastVerifiedDate: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Value in whole dollars
              <input className={inputClass} inputMode="numeric" value={positionDraft.value} onChange={(event) => setPositionDraft({ ...positionDraft, value: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Notes
              <textarea className={inputClass} rows={3} value={positionDraft.notes} onChange={(event) => setPositionDraft({ ...positionDraft, notes: event.target.value })} />
            </label>
            {formError ? <p role="alert" className="text-sm text-red-800 dark:text-red-200">{formError}</p> : null}
            <div className="flex gap-3">
              <button type="button" className={primaryClass} onClick={savePosition}>
                Save row
              </button>
              <button type="button" className={buttonClass} onClick={() => setPositionDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {pendingDelete ? (
        <Dialog title={`Delete ${pendingDelete.label}?`} onClose={() => setPendingDelete(null)}>
          <p className="text-sm leading-6">
            {pendingDelete.kind === "account"
              ? "This also removes that account’s footprint rows, plays, activities, triggers, competitor notes, and E-Rate records."
              : "Plays that started from this row stay, but they no longer point at it. Scores are left as entered."}
          </p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => {
                update((current) =>
                  pendingDelete.kind === "account" ? removeAccount(current, pendingDelete.id) : removePosition(current, pendingDelete.id),
                );
                setPendingDelete(null);
              }}
            >
              Delete
            </button>
            <button type="button" className={buttonClass} onClick={() => setPendingDelete(null)}>
              Cancel
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );

  function openAccount(account: Account) {
    setFormError(null);
    setAccountDraft({
      id: account.id,
      name: account.name,
      segment: account.segment,
      locality: account.locality,
      notes: account.notes,
    });
  }

  function openPosition(position: Position) {
    setFormError(null);
    setPositionDraft({
      id: position.id || null,
      accountId: position.accountId,
      domain: position.domain,
      vendorId: position.vendorId,
      contractEndDate: position.contractEndDate ?? "",
      lastVerifiedDate: position.lastVerifiedDate ?? "",
      value: position.value === null ? "" : String(position.value),
      notes: position.notes,
    });
  }
}
