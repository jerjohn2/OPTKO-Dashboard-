import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CsvImportPanel } from "../components/CsvImportPanel";
import { Dialog } from "../components/Dialog";
import { backupIsDue } from "../lib/alerts";
import { todayLocal } from "../lib/dates";
import { downloadJson } from "../lib/download";
import { buildSampleData } from "../lib/sample";
import { bandDescription, thresholdErrors } from "../lib/scoring";
import { previewImport, type ImportCounts, type ImportPreview } from "../lib/validate";
import { seedVendors } from "../lib/vendors";
import { backupFilename, createEmptyWorkspace, stampBackup, vendorUsageCount } from "../lib/workspace";
import { useWorkspace } from "../state/WorkspaceContext";
import type { Theme, Thresholds, Vendor } from "../types";

const THRESHOLD_FIELDS: { key: keyof Thresholds; label: string; hint: string }[] = [
  { key: "attackNowMin", label: "Attack Now at or above", hint: "Default 60." },
  { key: "developMin", label: "Develop at or above", hint: "Default 27. Lower scores are Plant the Flag." },
  { key: "stalledDays", label: "Stalled after this many days without activity", hint: "Default 21. Parked plays are never stalled." },
  { key: "staleIntelDays", label: "Stale intel after this many days", hint: "Default 90. A missing verified date is always stale." },
  { key: "triggerSoonDays", label: "Trigger soon within this many days", hint: "Default 120, counting today." },
  { key: "backupReminderDays", label: "Remind me to back up after this many days", hint: "Default 7." },
];

const ZERO_COUNTS: ImportCounts = {
  accounts: 0,
  positions: 0,
  plays: 0,
  triggers: 0,
  activities: 0,
  competitorNotes: 0,
  erateRecords: 0,
  vendors: 0,
};

type ConfirmKind = "samples" | "clear" | null;

export function SettingsPage() {
  const { data, update, replaceAll } = useWorkspace();
  const today = todayLocal();
  const due = backupIsDue(data.lastBackupDate, today, data.settings.thresholds.backupReminderDays);
  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [clearText, setClearText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importName, setImportName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function exportBackup() {
    const stamped = stampBackup(data, today);
    update(() => stamped);
    downloadJson(backupFilename(today), stamped);
  }

  function loadSamples() {
    const sample = buildSampleData(today);
    replaceAll({ ...sample, settings: { ...sample.settings, theme: data.settings.theme } });
    setConfirm(null);
  }

  function clearData() {
    const empty = createEmptyWorkspace();
    replaceAll({ ...empty, settings: { ...empty.settings, theme: data.settings.theme } });
    setClearText("");
    setConfirm(null);
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportName(file.name);
    if (file.size > 5_000_000) {
      setPreview({
        ok: false,
        data: null,
        counts: ZERO_COUNTS,
        errors: ["That file is larger than 5 MB. OPTKO backups are small JSON files."],
      });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text()) as unknown;
    } catch {
      setPreview({
        ok: false,
        data: null,
        counts: ZERO_COUNTS,
        errors: ["This file is not valid JSON."],
      });
      return;
    }
    setPreview(previewImport(parsed));
  }

  function confirmImport() {
    if (!preview?.ok) return;
    replaceAll(preview.data);
    setPreview(null);
  }

  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-2 leading-7 text-stone-700 dark:text-stone-300">
          Saved in this browser: {data.accounts.length} accounts, {data.plays.length} plays,{" "}
          {data.positions.length} footprint rows. Changes are stored on this computer.
        </p>
      </header>

      <section aria-labelledby="backup-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
        <h2 id="backup-heading" className="text-lg font-semibold">
          Backup
        </h2>
        <p className="mt-2 text-sm leading-6">
          Last backup: {data.lastBackupDate ?? "never"}. Export writes {backupFilename(today)}.
        </p>
        {due ? (
          <p role="status" className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-950 dark:bg-amber-950/40 dark:text-amber-50">
            {data.lastBackupDate
              ? `The last backup is at least ${data.settings.thresholds.backupReminderDays} days old. Export a new file so you have a copy outside this browser.`
              : "You have not exported a backup yet. Export one when you have data you want to keep."}
          </p>
        ) : (
          <p className="mt-3 text-sm leading-6">The last backup is inside your reminder window.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white" onClick={exportBackup}>
            Export JSON
          </button>
          <button type="button" className="rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line" onClick={() => fileRef.current?.click()}>
            Choose a file to import
          </button>
          <input
            ref={fileRef}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            aria-label="Backup file"
            tabIndex={-1}
            onChange={(event) => void onFile(event)}
          />
        </div>
      </section>

      <ThresholdEditor />
      <VendorEditor />

      <section aria-labelledby="appearance-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
        <h2 id="appearance-heading" className="text-lg font-semibold">
          Appearance
        </h2>
        <fieldset className="mt-3">
          <legend className="text-sm">Theme</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {(
              [
                ["light", "Light"],
                ["dark", "Dark"],
                ["system", "Match this device"],
              ] as const
            ).map(([theme, label]) => (
              <label key={theme} className="inline-flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="theme"
                  value={theme}
                  checked={data.settings.theme === theme}
                  onChange={() => setTheme(theme)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <CsvImportPanel />

      <section aria-labelledby="samples-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
        <h2 id="samples-heading" className="text-lg font-semibold">
          Sample accounts
        </h2>
        <p className="mt-2 text-sm leading-6">
          Load 12 fictional accounts across state, K-12, higher education, county, city, and other. Dates are set from today. No real customers are included.
        </p>
        <button type="button" className="mt-4 rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line" onClick={() => setConfirm("samples")}>
          Load sample accounts
        </button>
      </section>

      <section aria-labelledby="clear-heading" className="rounded-lg border border-red-900/30 bg-white p-5 dark:border-red-300/30 dark:bg-night-card">
        <h2 id="clear-heading" className="text-lg font-semibold">
          Clear data
        </h2>
        <p className="mt-2 text-sm leading-6">
          This removes accounts, plays, notes, and the stored backup date. The starter vendor list and default cutoffs come back. Your theme stays.
        </p>
        <button type="button" className="mt-4 rounded-md border border-red-800 px-3 py-2 text-sm font-semibold text-red-800 dark:border-red-300 dark:text-red-200" onClick={() => { setClearText(""); setConfirm("clear"); }}>
          Clear all data
        </button>
      </section>

      {confirm === "samples" ? (
        <Dialog title="Load sample accounts?" onClose={() => setConfirm(null)}>
          <p className="text-sm leading-6">
            This replaces accounts, plays, footprint rows, notes, triggers, and the vendor list. Your theme stays. Export a backup first if you need what is here now.
          </p>
          <div className="mt-4 flex gap-3">
            <button type="button" className="rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white" onClick={loadSamples}>
              Replace with samples
            </button>
            <button type="button" className="rounded-md border border-line px-3 py-2 text-sm dark:border-night-line" onClick={() => setConfirm(null)}>
              Cancel
            </button>
          </div>
        </Dialog>
      ) : null}

      {confirm === "clear" ? (
        <Dialog title="Clear all data?" onClose={() => setConfirm(null)}>
          <p className="text-sm leading-6">Type CLEAR to delete the workspace stored in this browser.</p>
          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (clearText === "CLEAR") clearData();
            }}
          >
            <label htmlFor="clear-confirm" className="text-sm font-semibold">
              Confirmation
            </label>
            <input
              id="clear-confirm"
              className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 dark:border-night-line dark:bg-night"
              value={clearText}
              onChange={(event) => setClearText(event.target.value)}
              autoComplete="off"
            />
            <div className="mt-4 flex gap-3">
              <button type="submit" className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={clearText !== "CLEAR"}>
                Delete data
              </button>
              <button type="button" className="rounded-md border border-line px-3 py-2 text-sm dark:border-night-line" onClick={() => setConfirm(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {preview ? (
        <Dialog title={preview.ok ? "Replace with this backup?" : "This file cannot be imported"} onClose={() => setPreview(null)}>
          <p className="text-sm leading-6">{importName || "Selected file"}</p>
          {preview.ok ? (
            <>
              <p className="mt-2 text-sm leading-6">
                Importing replaces everything in this browser, including vendors, cutoffs, and the last backup date. Your current data is not merged.
              </p>
              <CountList counts={preview.counts} />
              <div className="mt-4 flex gap-3">
                <button type="button" className="rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white" onClick={confirmImport}>
                  Replace data
                </button>
                <button type="button" className="rounded-md border border-line px-3 py-2 text-sm dark:border-night-line" onClick={() => setPreview(null)}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6">
                {preview.errors.map((error, index) => (
                  <li key={`${index}-${error}`}>{error}</li>
                ))}
              </ul>
              <button type="button" className="mt-4 rounded-md border border-line px-3 py-2 text-sm dark:border-night-line" onClick={() => setPreview(null)}>
                Close
              </button>
            </>
          )}
        </Dialog>
      ) : null}
    </div>
  );

  function setTheme(theme: Theme) {
    update((current) => ({ ...current, settings: { ...current.settings, theme } }));
  }
}

function CountList({ counts }: { counts: ImportCounts }) {
  const rows: [string, number][] = [
    ["Accounts", counts.accounts],
    ["Footprint rows", counts.positions],
    ["Plays", counts.plays],
    ["Triggers", counts.triggers],
    ["Activities", counts.activities],
    ["Competitor notes", counts.competitorNotes],
    ["E-Rate records", counts.erateRecords],
    ["Vendors", counts.vendors],
  ];
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 border-b border-line py-1 dark:border-night-line">
          <dt>{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ThresholdEditor() {
  const { data, update } = useWorkspace();
  const [draft, setDraft] = useState<Record<keyof Thresholds, string>>(() => toDraft(data.settings.thresholds));
  const [message, setMessage] = useState<string | null>(null);
  const storedKey = JSON.stringify(data.settings.thresholds);

  useEffect(() => {
    setDraft(toDraft(data.settings.thresholds));
    setMessage(null);
  }, [storedKey, data.settings.thresholds]);

  function onChange(key: keyof Thresholds, value: string) {
    const nextDraft = { ...draft, [key]: value };
    setDraft(nextDraft);
    const parsed = parseDraft(nextDraft);
    if (!parsed) {
      setMessage("Enter whole numbers. Empty or decimal values are not saved.");
      return;
    }
    const errors = thresholdErrors(parsed);
    if (errors.length > 0) {
      setMessage(errors[0] ?? "Those cutoffs do not work together.");
      return;
    }
    setMessage(null);
    if (JSON.stringify(parsed) === storedKey) return;
    update((current) => ({
      ...current,
      settings: { ...current.settings, thresholds: parsed },
    }));
  }

  return (
    <section aria-labelledby="threshold-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
      <h2 id="threshold-heading" className="text-lg font-semibold">
        Cutoffs
      </h2>
      <p className="mt-2 text-sm leading-6">
        Attack score is vulnerability × access × prize. {bandDescription(data.settings.thresholds)} Changing a cutoff does not change the three numbers on a play.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {THRESHOLD_FIELDS.map((field) => {
          const inputId = `threshold-${field.key}`;
          return (
            <div key={field.key}>
              <label htmlFor={inputId} className="text-sm font-semibold">
                {field.label}
              </label>
              <input
                id={inputId}
                inputMode="numeric"
                className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 dark:border-night-line dark:bg-night"
                value={draft[field.key]}
                aria-describedby={`${inputId}-hint`}
                onChange={(event) => onChange(field.key, event.target.value)}
              />
              <p id={`${inputId}-hint`} className="mt-1 text-xs leading-5 text-stone-600 dark:text-stone-300">
                {field.hint}
              </p>
            </div>
          );
        })}
      </div>
      {message ? (
        <p role="status" className="mt-3 text-sm text-red-800 dark:text-red-200">
          {message}
        </p>
      ) : null}
    </section>
  );
}

function toDraft(thresholds: Thresholds): Record<keyof Thresholds, string> {
  return {
    attackNowMin: String(thresholds.attackNowMin),
    developMin: String(thresholds.developMin),
    stalledDays: String(thresholds.stalledDays),
    staleIntelDays: String(thresholds.staleIntelDays),
    triggerSoonDays: String(thresholds.triggerSoonDays),
    backupReminderDays: String(thresholds.backupReminderDays),
  };
}

function parseDraft(draft: Record<keyof Thresholds, string>): Thresholds | null {
  const parsed = {} as Thresholds;
  for (const key of Object.keys(draft) as (keyof Thresholds)[]) {
    const value = draft[key];
    if (!/^\d+$/.test(value)) return null;
    parsed[key] = Number(value);
  }
  return parsed;
}

function VendorEditor() {
  const { data, update } = useWorkspace();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const nameId = useId();

  function addVendor(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage("Enter a vendor name.");
      return;
    }
    if (data.vendors.some((vendor) => vendor.name.toLowerCase() === trimmed.toLowerCase())) {
      setMessage("That vendor is already on the list.");
      return;
    }
    const vendor: Vendor = { id: crypto.randomUUID(), name: trimmed };
    update((current) => ({ ...current, vendors: [...current.vendors, vendor] }));
    setName("");
    setMessage(null);
  }

  function commitRename(vendor: Vendor) {
    const trimmed = editingName.trim();
    setEditingId(null);
    if (!trimmed || trimmed === vendor.name) return;
    if (data.vendors.some((item) => item.id !== vendor.id && item.name.toLowerCase() === trimmed.toLowerCase())) {
      setMessage("That vendor is already on the list.");
      return;
    }
    update((current) => ({
      ...current,
      vendors: current.vendors.map((item) => (item.id === vendor.id ? { ...item, name: trimmed } : item)),
    }));
    setMessage(null);
  }

  function removeVendor(vendor: Vendor) {
    const used = vendorUsageCount(data, vendor.id);
    if (used > 0) {
      setMessage(`${vendor.name} is used on ${used} record${used === 1 ? "" : "s"}. Leave it, or remove those records first.`);
      return;
    }
    update((current) => ({ ...current, vendors: current.vendors.filter((item) => item.id !== vendor.id) }));
    setMessage(null);
  }

  function restoreStarterList() {
    update((current) => {
      const have = new Set(current.vendors.map((vendor) => vendor.id));
      const missing = seedVendors().filter((vendor) => !have.has(vendor.id));
      if (missing.length === 0) return current;
      return { ...current, vendors: [...current.vendors, ...missing] };
    });
    setMessage("Missing starter vendors were added. Renames were left as they are.");
  }

  return (
    <section aria-labelledby="vendor-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
      <h2 id="vendor-heading" className="text-lg font-semibold">
        Vendors
      </h2>
      <p className="mt-2 text-sm leading-6">
        Cisco is a name in this list for Defense Mode. No logos are shown. You can rename, add, or remove vendors.
      </p>
      {message ? (
        <p role="status" className="mt-3 text-sm leading-6">
          {message}
        </p>
      ) : null}
      <ul className="mt-4 divide-y divide-line dark:divide-night-line">
        {data.vendors.map((vendor) => {
          const used = vendorUsageCount(data, vendor.id);
          const editing = editingId === vendor.id;
          return (
            <li key={vendor.id} className="flex flex-wrap items-center gap-3 py-3">
              {editing ? (
                <input
                  aria-label={`Rename ${vendor.name}`}
                  className="min-w-48 flex-1 rounded-md border border-line bg-white px-3 py-2 dark:border-night-line dark:bg-night"
                  value={editingName}
                  autoFocus
                  onChange={(event) => setEditingName(event.target.value)}
                  onBlur={() => commitRename(vendor)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitRename(vendor);
                    }
                  }}
                />
              ) : (
                <span className="min-w-48 flex-1 text-sm">{vendor.name}</span>
              )}
              <span className="text-xs text-stone-600 dark:text-stone-300">{used === 0 ? "Not used" : `Used on ${used}`}</span>
              <button
                type="button"
                className="text-sm underline"
                onClick={() => {
                  setEditingId(vendor.id);
                  setEditingName(vendor.name);
                }}
              >
                Rename
              </button>
              <button
                type="button"
                className="text-sm underline disabled:no-underline disabled:opacity-50"
                disabled={used > 0}
                onClick={() => removeVendor(vendor)}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      <form className="mt-4 flex flex-wrap gap-3" onSubmit={addVendor}>
        <div className="min-w-48 flex-1">
          <label htmlFor={nameId} className="text-sm font-semibold">
            Add a vendor
          </label>
          <input
            id={nameId}
            className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 dark:border-night-line dark:bg-night"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button type="submit" className="self-end rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white">
          Add
        </button>
      </form>
      <button type="button" className="mt-4 text-sm underline" onClick={restoreStarterList}>
        Restore the starter vendor list
      </button>
    </section>
  );
}
