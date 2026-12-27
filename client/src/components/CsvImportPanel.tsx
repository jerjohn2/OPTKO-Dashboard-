import { useMemo, useState, type ChangeEvent } from "react";
import { csvDocument, parseCsv } from "../lib/csv";
import {
  CSV_FIELDS,
  CSV_KINDS,
  CSV_TEMPLATES,
  applyCsvImport,
  inspectCsv,
  suggestMapping,
  type CsvKind,
} from "../lib/csvImport";
import { todayLocal } from "../lib/dates";
import { downloadText } from "../lib/download";
import { useWorkspace } from "../state/WorkspaceContext";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night";

const KIND_LABELS: Record<CsvKind, string> = {
  accounts: "Accounts",
  positions: "Footprint rows",
  "erate-c2": "E-Rate Category 2",
};

export function CsvImportPanel() {
  const { data, update } = useWorkspace();
  const today = todayLocal();
  const [kind, setKind] = useState<CsvKind>("accounts");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [body, setBody] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Array<number | null>>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fields = CSV_FIELDS[kind];
  const preview = useMemo(
    () => (headers.length === 0 ? null : inspectCsv(kind, headers, body, mapping, data)),
    [kind, headers, body, mapping, data],
  );
  const ready = preview?.rows.filter((row) => row.errors.length === 0).length ?? 0;

  function switchKind(next: CsvKind) {
    setKind(next);
    setFileName("");
    setHeaders([]);
    setBody([]);
    setMapping([]);
    setMessage(null);
    setFileError(null);
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setMessage(null);
    if (!file) return;
    if (file.size > 1_000_000) {
      setFileError("That CSV is larger than 1 MB.");
      return;
    }
    const text = await file.text();
    const table = parseCsv(text);
    const header = table[0];
    if (!header || header.every((cell) => cell.trim() === "")) {
      setFileError("The file has no header row.");
      return;
    }
    setFileError(null);
    setFileName(file.name);
    setHeaders(header);
    setBody(table.slice(1));
    setMapping(suggestMapping(header, CSV_FIELDS[kind]));
  }

  function commit() {
    const result = applyCsvImport(kind, headers, body, mapping, data, today);
    if (result.imported === 0) {
      setMessage("Nothing was imported.");
      return;
    }
    update(() => result.data);
    setMessage(`Imported ${result.imported} ${result.imported === 1 ? "row" : "rows"}. Skipped ${result.skipped}.`);
    setHeaders([]);
    setBody([]);
    setMapping([]);
    setFileName("");
  }

  return (
    <section aria-labelledby="csv-heading" className="rounded-lg border border-line bg-white p-5 dark:border-night-line dark:bg-night-card">
      <h2 id="csv-heading" className="text-lg font-semibold">
        CSV import
      </h2>
      <p className="mt-2 text-sm leading-6">
        Accounts, footprint rows, and E-Rate Category 2 dollars use this same mapping screen. Valid rows are added. Duplicates and bad rows are skipped. This does not replace the workspace the way a JSON backup does.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {CSV_KINDS.map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-md px-3 py-2 text-sm font-semibold ${item === kind ? "bg-pine text-white" : "border border-line dark:border-night-line"}`}
            onClick={() => switchKind(item)}
          >
            {KIND_LABELS[item]}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line"
          onClick={() => {
            const template = CSV_TEMPLATES[kind];
            downloadText(template.filename, csvDocument(template.headers, template.example));
          }}
        >
          Download template
        </button>
        <label className="rounded-md border border-line px-3 py-2 text-sm font-semibold dark:border-night-line">
          Choose CSV
          <input className="sr-only" type="file" accept=".csv,text/csv" onChange={(event) => void onFile(event)} />
        </label>
      </div>
      {fileName ? <p className="mt-3 text-sm">File: {fileName}</p> : null}
      {fileError ? <p role="alert" className="mt-3 text-sm text-red-800 dark:text-red-200">{fileError}</p> : null}

      {headers.length > 0 ? (
        <div className="mt-4 space-y-3">
          <h3 className="text-sm font-semibold">Column mapping</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {fields.map((field, index) => (
              <label key={field.key} className="text-sm font-semibold">
                {field.label}
                {field.required ? " (required)" : ""}
                <select
                  className={inputClass}
                  value={mapping[index] ?? ""}
                  onChange={(event) => {
                    const next = mapping.slice();
                    next[index] = event.target.value === "" ? null : Number(event.target.value);
                    setMapping(next);
                  }}
                >
                  <option value="">{field.required ? "Choose a column" : "Not mapped"}</option>
                  {headers.map((header, headerIndex) => (
                    <option key={`${header}-${headerIndex}`} value={headerIndex}>
                      {header || `Column ${headerIndex + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {preview?.mappingError ? (
            <p role="alert" className="text-sm text-red-800 dark:text-red-200">
              {preview.mappingError}
            </p>
          ) : (
            <>
              <h3 className="text-sm font-semibold">Preview</h3>
              <p className="text-sm">
                {ready} {ready === 1 ? "row is" : "rows are"} ready. {(preview?.rows.length ?? 0) - ready} will be skipped.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line dark:border-night-line">
                      <th className="px-2 py-1">Line</th>
                      <th className="px-2 py-1">Row</th>
                      <th className="px-2 py-1">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview?.rows.slice(0, 30).map((row) => (
                      <tr key={row.line} className="border-b border-line align-top dark:border-night-line">
                        <td className="px-2 py-2">{row.line}</td>
                        <td className="px-2 py-2">{row.cells.join(" · ")}</td>
                        <td className="px-2 py-2">{row.errors.length === 0 ? "Ready" : row.errors.join(" ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(preview?.rows.length ?? 0) > 30 ? <p className="text-sm">Showing the first 30 rows.</p> : null}
              <button
                type="button"
                className="rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                disabled={ready === 0}
                onClick={commit}
              >
                Import {ready} {ready === 1 ? "row" : "rows"}
              </button>
            </>
          )}
        </div>
      ) : null}
      {message ? <p role="status" className="mt-3 text-sm">{message}</p> : null}
    </section>
  );
}
