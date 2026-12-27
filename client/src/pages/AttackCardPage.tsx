import { useEffect, useState } from "react";
import { Dialog } from "../components/Dialog";
import { ACTIVE_GATE_LABELS, canMoveToActive, missingActiveGateFields } from "../lib/activeGate";
import { stallInputForPlay, stallReasons, type StallReason } from "../lib/alerts";
import { parseLocalDate, todayLocal } from "../lib/dates";
import { MEDDPICC_FIELDS, meddpiccGaps } from "../lib/meddpicc";
import { formatDollars } from "../lib/money";
import { RUBRIC, SCORE_LEVELS } from "../lib/rubric";
import { bandDescription, deriveAttack } from "../lib/scoring";
import { parseLocation } from "../routes";
import { useWorkspace } from "../state/WorkspaceContext";
import {
  ACTIVITY_KINDS,
  PLAY_STATUSES,
  type Activity,
  type ActivityKind,
  type ErateRecord,
  type Meddpicc,
  type Play,
  type PlayStatus,
} from "../types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";
const buttonClass = "rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line";
const primaryClass = "rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white";

const STALL_LABELS: Record<StallReason, string> = {
  "no-next-move": "No next move is written down",
  "overdue-next-move": "The next move date is past",
  "no-recent-activity": "No activity inside the stall window",
};

type ActivityDraft = {
  id: string | null;
  date: string;
  kind: ActivityKind;
  summary: string;
};

export function AttackCardPage() {
  const { data, update } = useWorkspace();
  const playId = usePlayId();
  const today = todayLocal();
  const play = data.plays.find((item) => item.id === playId) ?? null;
  const [gateMissing, setGateMissing] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<{ status: "Won" | "Lost"; reason: string } | null>(null);
  const [outcomeError, setOutcomeError] = useState<string | null>(null);
  const [activityDraft, setActivityDraft] = useState<ActivityDraft | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<"play" | string | null>(null);

  if (!playId || !play) {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Attack Card</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6">
          {playId
            ? "That play is not in this browser."
            : "Open a play to see its score, the case for moving, MEDDPICC, and the activity log."}
        </p>
        <PlayList plays={data.plays} accounts={data.accounts} />
      </div>
    );
  }

  const account = data.accounts.find((item) => item.id === play.accountId);
  const attack = deriveAttack(play, data.settings.thresholds);
  const gaps = meddpiccGaps(play.meddpicc);
  const reasons = stallReasons(stallInputForPlay(play, data.activities, today, data.settings.thresholds));
  const activities = data.activities
    .filter((activity) => activity.playId === play.id)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const positions = data.positions.filter((position) => position.accountId === play.accountId);
  const levelText = (key: keyof typeof RUBRIC, score: number) => RUBRIC[key].levels[score - 1] ?? "";

  const patch = (partial: Partial<Play>) => {
    update((current) => ({
      ...current,
      plays: current.plays.map((item) => (item.id === play.id ? { ...item, ...partial } : item)),
      activities:
        partial.accountId && partial.accountId !== play.accountId
          ? current.activities.map((activity) =>
              activity.playId === play.id ? { ...activity, accountId: partial.accountId as string } : activity,
            )
          : current.activities,
    }));
  };

  const onStatus = (next: PlayStatus) => {
    if (next === play.status) return;
    if (next === "Active" && !canMoveToActive(play)) {
      setGateMissing(missingActiveGateFields(play).map((field) => ACTIVE_GATE_LABELS[field]));
      return;
    }
    setGateMissing([]);
    if (next === "Won" || next === "Lost") {
      setOutcomeError(null);
      setOutcome({ status: next, reason: play.outcomeReason });
      return;
    }
    patch({ status: next });
  };

  const saveOutcome = () => {
    if (!outcome) return;
    if (outcome.reason.trim() === "") {
      setOutcomeError("Enter why this play was won or lost. The status stays where it is until you do.");
      return;
    }
    patch({ status: outcome.status, outcomeReason: outcome.reason.trim() });
    setOutcome(null);
    setOutcomeError(null);
  };

  const saveActivity = () => {
    if (!activityDraft) return;
    if (parseLocalDate(activityDraft.date) === null) {
      setActivityError("Enter a real activity date.");
      return;
    }
    if (activityDraft.summary.trim() === "") {
      setActivityError("Write what happened.");
      return;
    }
    const next: Activity = {
      id: activityDraft.id ?? crypto.randomUUID(),
      playId: play.id,
      accountId: play.accountId,
      date: activityDraft.date,
      kind: activityDraft.kind,
      summary: activityDraft.summary.trim(),
    };
    update((current) => ({
      ...current,
      activities: activityDraft.id
        ? current.activities.map((activity) => (activity.id === activityDraft.id ? next : activity))
        : [...current.activities, next],
    }));
    setActivityDraft(null);
    setActivityError(null);
  };

  const changeAccount = (accountId: string) => {
    const stillFits =
      play.positionId !== null &&
      data.positions.some((position) => position.id === play.positionId && position.accountId === accountId);
    patch({ accountId, positionId: stillFits ? play.positionId : null });
  };

  return (
    <article className="print-sheet">
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <a href="#/card" className="text-sm underline">
          All plays
        </a>
        <button type="button" className={buttonClass} onClick={() => window.print()}>
          Print this card
        </button>
      </div>
      <header className="mt-3">
        <p className="text-sm font-semibold text-pine dark:text-moss">{account?.name ?? "Unknown account"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          <label className="sr-only" htmlFor="play-name">
            Play name
          </label>
          <input
            id="play-name"
            className="w-full bg-transparent text-2xl font-semibold outline-none"
            value={play.name}
            onChange={(event) => patch({ name: event.target.value })}
          />
        </h1>
      </header>

      <section className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]" aria-labelledby="score-heading">
        <div className="rounded-lg border border-line bg-white p-4 dark:border-night-line dark:bg-night-card">
          <h2 id="score-heading" className="text-lg font-semibold">
            Scoring rubric
          </h2>
          <p className="mt-1 text-sm leading-6">{bandDescription(data.settings.thresholds)}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {(["vulnerability", "access", "prize"] as const).map((key) => (
              <label key={key} className="text-sm font-semibold">
                {RUBRIC[key].label}
                <span className="mt-1 block text-xs font-normal text-stone-600 dark:text-stone-300">{RUBRIC[key].prompt}</span>
                <select
                  className={inputClass}
                  value={play[key]}
                  onChange={(event) => patch({ [key]: Number(event.target.value) })}
                >
                  {SCORE_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level} — {RUBRIC[key].levels[level - 1]}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal">{levelText(key, play[key])}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="score-card">
          <p className="text-[11px] font-bold tracking-[0.08em] text-white/60 uppercase">Live score</p>
          <p className="mt-2 text-5xl leading-none font-bold tracking-[-0.05em]">{attack.attackScore}</p>
          <p className="mt-2 text-sm text-white/75">
            {play.vulnerability} × {play.access} × {play.prize}
          </p>
          <p className="mt-4">
            <BandName band={attack.band} />
          </p>
          <p className="mt-3 text-xs leading-5 text-white/60">Calculated on this card. The number itself is not stored.</p>
        </div>
      </section>

      {reasons.length > 0 ? (
        <p role="status" className="mt-4 rounded-md border border-amber-700/40 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
          Stalled: {reasons.map((reason) => STALL_LABELS[reason]).join(". ")}.
        </p>
      ) : null}

      <section className="mt-5 grid gap-4 md:grid-cols-2" aria-labelledby="facts-heading">
        <h2 id="facts-heading" className="sr-only">
          Play details
        </h2>
        <label className="text-sm font-semibold">
          Account
          <select className={inputClass} value={play.accountId} onChange={(event) => changeAccount(event.target.value)}>
            {data.accounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Footprint row
          <select
            className={inputClass}
            value={play.positionId ?? ""}
            onChange={(event) => patch({ positionId: event.target.value || null })}
          >
            <option value="">No linked row</option>
            {positions.map((position) => (
              <option key={position.id} value={position.id}>
                {position.domain} · {data.vendors.find((vendor) => vendor.id === position.vendorId)?.name ?? "Vendor"} ·{" "}
                {formatDollars(position.value)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Status
          <select className={inputClass} value={play.status} onChange={(event) => onStatus(event.target.value as PlayStatus)}>
            {PLAY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Incumbent vendor
          <select
            className={inputClass}
            value={play.vendorId ?? ""}
            onChange={(event) => patch({ vendorId: event.target.value || null })}
          >
            <option value="">No vendor</option>
            {data.vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Created
          <input
            type="date"
            className={inputClass}
            value={play.createdDate}
            onChange={(event) => {
              if (event.target.value) patch({ createdDate: event.target.value });
            }}
          />
        </label>
        <label className="text-sm font-semibold">
          Next move date
          <input
            type="date"
            className={inputClass}
            value={play.nextMoveDate ?? ""}
            onChange={(event) => patch({ nextMoveDate: event.target.value || null })}
          />
        </label>
      </section>

      {account?.segment === "K-12" ? (
        <Category2Dollars
          records={data.erateRecords.filter((record) => record.accountId === play.accountId && record.category === "Category 2")}
          onChange={(recordId, availableDollars) =>
            update((current) => ({
              ...current,
              erateRecords: current.erateRecords.map((record) =>
                record.id === recordId ? { ...record, availableDollars } : record,
              ),
            }))
          }
          onAdd={(fundingYear, availableDollars) =>
            update((current) => ({
              ...current,
              erateRecords: [
                ...current.erateRecords,
                {
                  id: crypto.randomUUID(),
                  accountId: play.accountId,
                  fundingYear,
                  category: "Category 2",
                  status: "Planning",
                  windowDate: null,
                  availableDollars,
                  notes: "",
                },
              ],
            }))
          }
        />
      ) : null}

      {gateMissing.length > 0 ? (
        <div role="alert" className="mt-4 rounded-md border border-red-800/30 bg-red-50 px-3 py-2 text-sm text-red-950 dark:bg-red-950/40 dark:text-red-100">
          <p className="font-semibold">This play stays {play.status}. Active needs:</p>
          <ul className="mt-1 list-disc pl-5">
            {gateMissing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {play.status === "Won" || play.status === "Lost" ? (
        <OutcomeReasonField play={play} onSave={(outcomeReason) => patch({ outcomeReason })} />
      ) : null}

      <section className="mt-5 space-y-4" aria-labelledby="case-heading">
        <h2 id="case-heading" className="text-lg font-semibold">
          The case
        </h2>
        <TextField label="Cost of the status quo" value={play.costOfStatusQuo} onChange={(value) => patch({ costOfStatusQuo: value })} />
        <TextField label="Challenger insight" value={play.challengerInsight} onChange={(value) => patch({ challengerInsight: value })} />
        <TextField label="Why we would lose" value={play.whyWeWouldLose} onChange={(value) => patch({ whyWeWouldLose: value })} />
        <TextField label="Next move" value={play.nextMove} onChange={(value) => patch({ nextMove: value })} />
      </section>

      <section className="mt-6" aria-labelledby="meddpicc-heading">
        <h2 id="meddpicc-heading" className="text-lg font-semibold">
          MEDDPICC
        </h2>
        {gaps.length > 0 ? (
          <p className="mt-1 text-sm">
            Gaps: {gaps.join(", ")}.
          </p>
        ) : (
          <p className="mt-1 text-sm">Every MEDDPICC field has an entry.</p>
        )}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {MEDDPICC_FIELDS.map((field) => {
            const blank = play.meddpicc[field.key].trim() === "";
            return (
              <label key={field.key} className="text-sm font-semibold">
                {field.label}
                {blank ? <span className="ml-2 text-xs font-semibold text-amber-900 dark:text-amber-100">Gap</span> : null}
                <textarea
                  className={inputClass}
                  rows={2}
                  value={play.meddpicc[field.key]}
                  onChange={(event) =>
                    patch({ meddpicc: { ...play.meddpicc, [field.key]: event.target.value } satisfies Meddpicc })
                  }
                />
              </label>
            );
          })}
        </div>
      </section>

      <section className="mt-6" aria-labelledby="activity-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="activity-heading" className="text-lg font-semibold">
            Activity log
          </h2>
          <button
            type="button"
            className={`${primaryClass} no-print`}
            onClick={() => {
              setActivityError(null);
              setActivityDraft({ id: null, date: today, kind: "Note", summary: "" });
            }}
          >
            Add activity
          </button>
        </div>
        {activities.length === 0 ? (
          <p className="mt-2 text-sm">No activity yet. The stall window counts from {play.createdDate} until one is logged.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {activities.map((activity) => (
              <li key={activity.id} className="rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night-card">
                <p className="font-semibold">
                  {activity.date} · {activity.kind}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{activity.summary}</p>
                <div className="mt-2 flex gap-3 no-print">
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={() => {
                      setActivityError(null);
                      setActivityDraft({ id: activity.id, date: activity.date, kind: activity.kind, summary: activity.summary });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="text-xs underline" onClick={() => setPendingDelete(activity.id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-8 no-print">
        <button type="button" className="text-sm font-semibold text-red-800 underline dark:text-red-200" onClick={() => setPendingDelete("play")}>
          Delete this play
        </button>
      </div>

      {outcome ? (
        <Dialog title={`Mark this play ${outcome.status}`} onClose={() => setOutcome(null)}>
          <p className="text-sm leading-6">The status stays {play.status} until you write the reason.</p>
          <label className="mt-3 block text-sm font-semibold">
            Outcome reason
            <textarea
              className={inputClass}
              rows={4}
              value={outcome.reason}
              onChange={(event) => setOutcome({ ...outcome, reason: event.target.value })}
            />
          </label>
          {outcomeError ? (
            <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-200">
              {outcomeError}
            </p>
          ) : null}
          <div className="mt-4 flex gap-3">
            <button type="button" className={primaryClass} onClick={saveOutcome}>
              Save outcome
            </button>
            <button type="button" className={buttonClass} onClick={() => setOutcome(null)}>
              Cancel
            </button>
          </div>
        </Dialog>
      ) : null}

      {activityDraft ? (
        <Dialog title={activityDraft.id ? "Edit activity" : "Add activity"} onClose={() => setActivityDraft(null)}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold">
              Date
              <input
                type="date"
                className={inputClass}
                value={activityDraft.date}
                onChange={(event) => setActivityDraft({ ...activityDraft, date: event.target.value })}
              />
            </label>
            <label className="block text-sm font-semibold">
              Kind
              <select
                className={inputClass}
                value={activityDraft.kind}
                onChange={(event) => setActivityDraft({ ...activityDraft, kind: event.target.value as ActivityKind })}
              >
                {ACTIVITY_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              What happened
              <textarea
                className={inputClass}
                rows={4}
                value={activityDraft.summary}
                onChange={(event) => setActivityDraft({ ...activityDraft, summary: event.target.value })}
              />
            </label>
            {activityError ? (
              <p role="alert" className="text-sm text-red-800 dark:text-red-200">
                {activityError}
              </p>
            ) : null}
            <div className="flex gap-3">
              <button type="button" className={primaryClass} onClick={saveActivity}>
                Save activity
              </button>
              <button type="button" className={buttonClass} onClick={() => setActivityDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {pendingDelete ? (
        <Dialog title={pendingDelete === "play" ? "Delete this play?" : "Delete this activity?"} onClose={() => setPendingDelete(null)}>
          <p className="text-sm leading-6">
            {pendingDelete === "play"
              ? "The play and its activity log are removed. Triggers stay on the account, without this play attached. Scores on other plays stay as entered."
              : "This removes one log entry."}
          </p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className="rounded-md bg-red-800 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => {
                if (pendingDelete === "play") {
                  update((current) => ({
                    ...current,
                    plays: current.plays.filter((item) => item.id !== play.id),
                    activities: current.activities.filter((activity) => activity.playId !== play.id),
                    triggers: current.triggers.map((trigger) =>
                      trigger.playId === play.id ? { ...trigger, playId: null } : trigger,
                    ),
                  }));
                  window.location.hash = "#/card";
                } else {
                  update((current) => ({
                    ...current,
                    activities: current.activities.filter((activity) => activity.id !== pendingDelete),
                  }));
                }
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
    </article>
  );
}

function OutcomeReasonField({ play, onSave }: { play: Play; onSave: (reason: string) => void }) {
  const [value, setValue] = useState(play.outcomeReason);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setValue(play.outcomeReason);
  }, [play.id, play.outcomeReason]);

  return (
    <label className="mt-4 block text-sm font-semibold">
      Outcome reason
      <textarea
        className={inputClass}
        rows={3}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value.trim() === "") {
            setError("A won or lost play keeps its reason. The previous reason is still saved.");
            setValue(play.outcomeReason);
            return;
          }
          setError(null);
          if (value !== play.outcomeReason) onSave(value.trim());
        }}
      />
      {error ? <span className="mt-1 block text-xs font-normal text-red-800 dark:text-red-200">{error}</span> : null}
    </label>
  );
}

function PlayList({
  plays,
  accounts,
}: {
  plays: Play[];
  accounts: { id: string; name: string }[];
}) {
  if (plays.length === 0) {
    return (
      <p className="mt-6 text-sm">
        No plays yet. On the Footprint Grid, use Start a play on a competitor row.
      </p>
    );
  }
  const ordered = plays.slice().sort((a, b) => a.name.localeCompare(b.name));
  return (
    <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-white dark:divide-night-line dark:border-night-line dark:bg-night-card">
      {ordered.map((play) => (
        <li key={play.id}>
          <a className="block px-4 py-3 hover:bg-paper dark:hover:bg-night" href={`#/card/${encodeURIComponent(play.id)}`}>
            <span className="font-semibold">{play.name}</span>
            <span className="mt-1 block text-sm text-stone-700 dark:text-stone-300">
              {accounts.find((account) => account.id === play.accountId)?.name ?? "Unknown account"} · {play.status}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Category2Dollars({
  records,
  onChange,
  onAdd,
}: {
  records: ErateRecord[];
  onChange: (recordId: string, dollars: number) => void;
  onAdd: (year: number, dollars: number) => void;
}) {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [dollars, setDollars] = useState("");
  const [error, setError] = useState<string | null>(null);
  const total = records.reduce((sum, record) => sum + (record.availableDollars ?? 0), 0);
  const hasAmount = records.some((record) => record.availableDollars !== null);

  return (
    <section className="mt-5" aria-labelledby="c2-heading">
      <h2 id="c2-heading" className="text-lg font-semibold">
        E-Rate Category 2
      </h2>
      <p className="mt-1 text-sm">Available dollars: {hasAmount ? formatDollars(total) : "none stored"}.</p>
      <ul className="mt-3 space-y-2">
        {records.map((record) => (
          <li key={record.id} className="text-sm">
            <label className="font-semibold">
              {record.fundingYear} · {record.status}
              <input
                className={inputClass}
                inputMode="numeric"
                value={record.availableDollars ?? ""}
                onChange={(event) => {
                  if (!/^\d+$/.test(event.target.value)) return;
                  onChange(record.id, Number(event.target.value));
                }}
              />
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-3 md:grid-cols-[8rem_12rem_auto] md:items-end">
        <label className="text-sm font-semibold">
          Funding year
          <input className={inputClass} value={year} onChange={(event) => setYear(event.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          Available dollars
          <input className={inputClass} inputMode="numeric" value={dollars} onChange={(event) => setDollars(event.target.value)} />
        </label>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            if (!/^\d{4}$/.test(year) || !/^\d+$/.test(dollars)) {
              setError("Enter a four-digit year and a whole dollar amount.");
              return;
            }
            setError(null);
            onAdd(Number(year), Number(dollars));
            setDollars("");
          }}
        >
          Add C2 year
        </button>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-200">{error}</p> : null}
    </section>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <textarea className={inputClass} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function BandName({ band }: { band: string }) {
  const tone = band === "Attack Now" ? "band-attack" : band === "Develop" ? "band-develop" : band === "Plant the Flag" ? "band-plant" : "band-neutral";
  return <span className={`band ${tone}`}>{band}</span>;
}

function usePlayId(): string | null {
  const [playId, setPlayId] = useState<string | null>(() => parseLocation(window.location.hash)?.playId ?? null);
  useEffect(() => {
    function sync() {
      setPlayId(parseLocation(window.location.hash)?.playId ?? null);
    }
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return playId;
}
