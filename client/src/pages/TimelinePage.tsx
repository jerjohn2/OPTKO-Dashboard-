import { useMemo, useState } from "react";
import { Dialog } from "../components/Dialog";
import { parseLocalDate, todayLocal } from "../lib/dates";
import { buildTimeline, type TimelineItem } from "../lib/timeline";
import { useWorkspace } from "../state/WorkspaceContext";
import { TRIGGER_KINDS, type Trigger, type TriggerKind } from "../types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";
const buttonClass = "rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line";
const primaryClass = "rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white";

type Draft = {
  id: string | null;
  accountId: string;
  playId: string;
  kind: TriggerKind;
  date: string;
  label: string;
  notes: string;
};

export function TimelinePage() {
  const { data, update } = useWorkspace();
  const today = todayLocal();
  const [soonOnly, setSoonOnly] = useState(false);
  const [accountId, setAccountId] = useState("all");
  const [source, setSource] = useState<"all" | "trigger" | "contract">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Trigger | null>(null);
  const items = useMemo(() => buildTimeline(data, today), [data, today]);
  const visible = items.filter((item) => {
    if (soonOnly && !item.soon) return false;
    if (accountId !== "all" && item.accountId !== accountId) return false;
    if (source !== "all" && item.source !== source) return false;
    return true;
  });
  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Unknown account";

  function save() {
    if (!draft) return;
    if (!draft.accountId) {
      setError("Choose an account.");
      return;
    }
    if (parseLocalDate(draft.date) === null) {
      setError("Enter a real date.");
      return;
    }
    if (draft.label.trim() === "") {
      setError("Enter a label.");
      return;
    }
    const next: Trigger = {
      id: draft.id ?? crypto.randomUUID(),
      accountId: draft.accountId,
      playId: draft.playId || null,
      kind: draft.kind,
      date: draft.date,
      label: draft.label.trim(),
      notes: draft.notes,
    };
    update((current) => ({
      ...current,
      triggers: draft.id
        ? current.triggers.map((trigger) => (trigger.id === draft.id ? next : trigger))
        : [...current.triggers, next],
    }));
    setDraft(null);
    setError(null);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Trigger Timeline</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6">
            Contract end dates come from the footprint and are not saved again as triggers. Soon means today through{" "}
            {data.settings.thresholds.triggerSoonDays} days.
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
              playId: "",
              kind: "Other",
              date: today,
              label: "",
              notes: "",
            });
          }}
        >
          Add trigger
        </button>
      </div>

      <div className="filters mt-5 grid gap-3 md:grid-cols-3">
        <label className="text-sm font-semibold">
          Account
          <select className={inputClass} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
            <option value="all">All accounts</option>
            {data.accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Source
          <select className={inputClass} value={source} onChange={(event) => setSource(event.target.value as "all" | "trigger" | "contract")}>
            <option value="all">Triggers and contract ends</option>
            <option value="trigger">Triggers only</option>
            <option value="contract">Contract ends only</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={soonOnly} onChange={(event) => setSoonOnly(event.target.checked)} />
          Soon only
        </label>
      </div>

      <ol className="mt-5 space-y-3">
        {visible.length === 0 ? (
          <li className="text-sm">Nothing on the timeline matches these filters.</li>
        ) : (
          visible.map((item) => <TimelineRow key={`${item.source}-${item.id}`} item={item} accountName={accountName(item.accountId)} onEdit={openTrigger} onDelete={setPendingDelete} plays={data.plays} />)
        )}
      </ol>

      {draft ? (
        <Dialog title={draft.id ? "Edit trigger" : "Add trigger"} onClose={() => setDraft(null)}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold">
              Account
              <select className={inputClass} value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value, playId: "" })}>
                {data.accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Play
              <select className={inputClass} value={draft.playId} onChange={(event) => setDraft({ ...draft, playId: event.target.value })}>
                <option value="">No play</option>
                {data.plays
                  .filter((play) => play.accountId === draft.accountId)
                  .map((play) => (
                    <option key={play.id} value={play.id}>
                      {play.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Kind
              <select className={inputClass} value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as TriggerKind })}>
                {TRIGGER_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Date
              <input type="date" className={inputClass} value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Label
              <input className={inputClass} value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">
              Notes
              <textarea className={inputClass} rows={3} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </label>
            {error ? <p role="alert" className="text-sm text-red-800 dark:text-red-200">{error}</p> : null}
            <div className="flex gap-3">
              <button type="button" className={primaryClass} onClick={save}>
                Save trigger
              </button>
              <button type="button" className={buttonClass} onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {pendingDelete ? (
        <Dialog title={`Delete ${pendingDelete.label}?`} onClose={() => setPendingDelete(null)}>
          <p className="text-sm leading-6">This removes the trigger. Contract end dates on the footprint stay.</p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => {
                update((current) => ({
                  ...current,
                  triggers: current.triggers.filter((trigger) => trigger.id !== pendingDelete.id),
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

  function openTrigger(trigger: Trigger) {
    setError(null);
    setDraft({
      id: trigger.id,
      accountId: trigger.accountId,
      playId: trigger.playId ?? "",
      kind: trigger.kind,
      date: trigger.date,
      label: trigger.label,
      notes: trigger.notes,
    });
  }
}

function TimelineRow({
  item,
  accountName,
  onEdit,
  onDelete,
  plays,
}: {
  item: TimelineItem;
  accountName: string;
  onEdit: (trigger: Trigger) => void;
  onDelete: (trigger: Trigger) => void;
  plays: { id: string; name: string }[];
}) {
  return (
    <li className="rounded-lg border border-line bg-white px-4 py-3 text-sm dark:border-night-line dark:bg-night-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {item.date} · {item.label}
        </p>
        {item.soon ? <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">Soon</p> : null}
      </div>
      <p className="mt-1 text-stone-700 dark:text-stone-300">
        {accountName} · {item.source === "trigger" ? item.kind : "Contract end"}
        {item.source === "trigger" && item.playId
          ? ` · ${plays.find((play) => play.id === item.playId)?.name ?? "Play"}`
          : ""}
      </p>
      {item.source === "trigger" ? (
        <>
          {item.notes ? <p className="mt-2 whitespace-pre-wrap">{item.notes}</p> : null}
          <div className="mt-2 flex gap-3">
            <button
              type="button"
              className="text-xs underline"
              onClick={() =>
                onEdit({
                  id: item.id,
                  accountId: item.accountId,
                  playId: item.playId,
                  kind: item.kind,
                  date: item.date,
                  label: item.label,
                  notes: item.notes,
                })
              }
            >
              Edit
            </button>
            <button
              type="button"
              className="text-xs underline"
              onClick={() =>
                onDelete({
                  id: item.id,
                  accountId: item.accountId,
                  playId: item.playId,
                  kind: item.kind,
                  date: item.date,
                  label: item.label,
                  notes: item.notes,
                })
              }
            >
              Delete
            </button>
          </div>
        </>
      ) : (
        <p className="mt-2">
          Taken from the footprint.{" "}
          <a className="underline" href="#/footprint">
            Edit the contract end on the grid
          </a>
          .
        </p>
      )}
    </li>
  );
}
