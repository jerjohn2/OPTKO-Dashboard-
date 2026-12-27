import { useState } from "react";
import { Dialog } from "../components/Dialog";
import { isStaleIntel } from "../lib/alerts";
import { parseLocalDate, todayLocal } from "../lib/dates";
import { useWorkspace } from "../state/WorkspaceContext";
import type { CompetitorNote } from "../types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";
const buttonClass = "rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line";
const primaryClass = "rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white";

type Draft = {
  id: string | null;
  accountId: string;
  vendorId: string;
  note: string;
  lastVerifiedDate: string;
};

export function CompetitorPage() {
  const { data, update } = useWorkspace();
  const today = todayLocal();
  const [search, setSearch] = useState("");
  const [staleOnly, setStaleOnly] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CompetitorNote | null>(null);
  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Unknown account";
  const vendorName = (id: string) => data.vendors.find((vendor) => vendor.id === id)?.name ?? "Unknown vendor";
  const query = search.trim().toLowerCase();
  const notes = data.competitorNotes
    .filter((note) => {
      const stale = isStaleIntel(note.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays);
      if (staleOnly && !stale) return false;
      if (!query) return true;
      const haystack = `${accountName(note.accountId)} ${vendorName(note.vendorId)} ${note.note}`.toLowerCase();
      return haystack.includes(query);
    })
    .slice()
    .sort((a, b) => accountName(a.accountId).localeCompare(accountName(b.accountId)) || vendorName(a.vendorId).localeCompare(vendorName(b.vendorId)));

  function save() {
    if (!draft) return;
    if (!draft.accountId || !draft.vendorId) {
      setError("Choose an account and a vendor.");
      return;
    }
    if (draft.note.trim() === "") {
      setError("Write the note.");
      return;
    }
    if (draft.lastVerifiedDate && parseLocalDate(draft.lastVerifiedDate) === null) {
      setError("Last verified must be a real date or blank.");
      return;
    }
    const next: CompetitorNote = {
      id: draft.id ?? crypto.randomUUID(),
      accountId: draft.accountId,
      vendorId: draft.vendorId,
      note: draft.note.trim(),
      lastVerifiedDate: draft.lastVerifiedDate || null,
      createdDate: draft.id
        ? data.competitorNotes.find((note) => note.id === draft.id)?.createdDate ?? today
        : today,
    };
    update((current) => ({
      ...current,
      competitorNotes: draft.id
        ? current.competitorNotes.map((note) => (note.id === draft.id ? next : note))
        : [...current.competitorNotes, next],
    }));
    setDraft(null);
    setError(null);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Competitor View</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6">
            Notes on who else is in an account. A missing check, or one older than {data.settings.thresholds.staleIntelDays} days, is stale.
          </p>
        </div>
        <button
          type="button"
          className={primaryClass}
          onClick={() => {
            setError(null);
            setDraft({
              id: null,
              accountId: data.accounts[0]?.id ?? "",
              vendorId: data.vendors.find((vendor) => vendor.id !== "vendor-cisco")?.id ?? data.vendors[0]?.id ?? "",
              note: "",
              lastVerifiedDate: today,
            });
          }}
        >
          Add note
        </button>
      </div>

      <div className="filters mt-5 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Search
          <input className={inputClass} value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={staleOnly} onChange={(event) => setStaleOnly(event.target.checked)} />
          Stale notes only
        </label>
      </div>

      <ul className="mt-5 space-y-3">
        {notes.length === 0 ? (
          <li className="text-sm">No competitor notes match.</li>
        ) : (
          notes.map((note) => {
            const stale = isStaleIntel(note.lastVerifiedDate, today, data.settings.thresholds.staleIntelDays);
            return (
              <li key={note.id} className="rounded-lg border border-line bg-white px-4 py-3 text-sm dark:border-night-line dark:bg-night-card">
                <p className="font-semibold">
                  {vendorName(note.vendorId)} · {accountName(note.accountId)}
                </p>
                <p className="mt-2 whitespace-pre-wrap">{note.note}</p>
                <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">
                  {stale ? "Stale intel" : `Checked ${note.lastVerifiedDate}`}
                </p>
                <div className="mt-2 flex gap-3">
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: note.id,
                        accountId: note.accountId,
                        vendorId: note.vendorId,
                        note: note.note,
                        lastVerifiedDate: note.lastVerifiedDate ?? "",
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="text-xs underline" onClick={() => setPendingDelete(note)}>
                    Delete
                  </button>
                </div>
              </li>
            );
          })
        )}
      </ul>

      {draft ? (
        <Dialog title={draft.id ? "Edit competitor note" : "Add competitor note"} onClose={() => setDraft(null)}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold">
              Account
              <select className={inputClass} value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })}>
                {data.accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Vendor
              <select className={inputClass} value={draft.vendorId} onChange={(event) => setDraft({ ...draft, vendorId: event.target.value })}>
                {data.vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Note
              <textarea className={inputClass} rows={4} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Last verified
              <input type="date" className={inputClass} value={draft.lastVerifiedDate} onChange={(event) => setDraft({ ...draft, lastVerifiedDate: event.target.value })} />
            </label>
            {error ? <p role="alert" className="text-sm text-red-800 dark:text-red-200">{error}</p> : null}
            <div className="flex gap-3">
              <button type="button" className={primaryClass} onClick={save}>
                Save note
              </button>
              <button type="button" className={buttonClass} onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {pendingDelete ? (
        <Dialog title="Delete this note?" onClose={() => setPendingDelete(null)}>
          <p className="text-sm leading-6">This removes the competitor note for {vendorName(pendingDelete.vendorId)}.</p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => {
                update((current) => ({
                  ...current,
                  competitorNotes: current.competitorNotes.filter((note) => note.id !== pendingDelete.id),
                }));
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
}
