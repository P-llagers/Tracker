"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { importItems } from "@/actions/import";
import { orderStatus, testStatus } from "@/lib/constants";
import { formatPeso } from "@/lib/format";
import {
  autoMap,
  buildPreview,
  findHeaderRow,
  IMPORT_FIELDS,
  parseCSV,
  TEMPLATE_CSV,
  type Cell,
  type FieldKey,
  type Mapping,
} from "@/lib/import";
import { IconAlert, IconCheck, IconDownload, IconUpload } from "@/components/icons";
import { Notice, StatusBadge, TestBadge } from "@/components/ui";

type Sheet = { name: string; rows: Cell[][] };

const colLetter = (i: number) => {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

const cellText = (c: Cell) => (c == null ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c));

function downloadTemplate() {
  const blob = new Blob(["﻿" + TEMPLATE_CSV], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "components-template.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ImportWizard({
  projectId,
  members,
  existingNames,
}: {
  projectId: number;
  members: { id: number; name: string }[];
  existingNames: string[];
}) {
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ imported: number; skipped: number } | null>(null);
  const [saving, startSaving] = useTransition();

  const rows = sheets[sheetIdx]?.rows ?? [];
  const existing = useMemo(() => new Set(existingNames), [existingNames]);
  const preview = useMemo(
    () => (mapping && rows.length ? buildPreview(rows, headerRow, mapping, members) : []),
    [rows, headerRow, mapping, members],
  );
  const chosen = preview.filter((p) => !excluded.has(p.sourceRow));
  const duplicates = chosen.filter((p) => existing.has(p.item.name.trim().toLowerCase()));
  const toImport = skipDuplicates ? chosen.filter((p) => !existing.has(p.item.name.trim().toLowerCase())) : chosen;
  const spent = toImport
    .filter((p) => p.item.status !== "to_order")
    .reduce((s, p) => s + p.item.quantity * p.item.unitPrice + p.item.shippingFee, 0);
  const warningCount = chosen.filter((p) => p.warnings.length).length;
  const headerCells = rows[headerRow] ?? [];
  const columnCount = Math.max(0, ...rows.slice(headerRow, headerRow + 50).map((r) => r.length));

  function selectSheet(list: Sheet[], idx: number) {
    const r = list[idx]?.rows ?? [];
    const h = findHeaderRow(r);
    setSheets(list);
    setSheetIdx(idx);
    setHeaderRow(h);
    setMapping(autoMap(r[h] ?? []));
    setExcluded(new Set());
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setDone(null);
    setLoading(true);
    try {
      const lower = file.name.toLowerCase();
      let list: Sheet[];
      if (lower.endsWith(".xlsx")) {
        const { default: readExcelFile } = await import("read-excel-file/browser");
        const result = await readExcelFile(file);
        list = result.map((s) => ({ name: s.sheet, rows: s.data as Cell[][] }));
      } else if (lower.endsWith(".xls")) {
        throw new Error("Old .xls files aren't supported. In Excel use File → Save As → .xlsx (or .csv) and try again.");
      } else {
        list = [{ name: file.name, rows: parseCSV(await file.text()) }];
      }
      list = list.filter((s) => s.rows.some((r) => r.some((c) => cellText(c).trim())));
      if (!list.length) throw new Error("That file looks empty.");
      // Start on the sheet that looks most like a component list.
      const best = list.reduce((bi, s, i) => (buildScore(s.rows) > buildScore(list[bi].rows) ? i : bi), 0);
      setFileName(file.name);
      selectSheet(list, best);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSheets([]);
    } finally {
      setLoading(false);
    }
  }

  function buildScore(r: Cell[][]) {
    const h = findHeaderRow(r);
    return Object.values(autoMap(r[h] ?? [])).filter((v) => v >= 0).length;
  }

  function save() {
    setError(null);
    startSaving(async () => {
      const res = await importItems(
        projectId,
        chosen.map((p) => p.item),
        { fileName, skipDuplicates },
      );
      if (res.error) setError(res.error);
      else setDone({ imported: res.imported ?? 0, skipped: res.skipped ?? 0 });
    });
  }

  if (done) {
    return (
      <div className="card flex flex-col items-center px-6 py-10 text-center">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ok-bg text-ok-fg">
          <IconCheck size={24} />
        </span>
        <h2 className="text-lg font-bold">Imported {done.imported} components</h2>
        {done.skipped ? <p className="text-sm text-muted">{done.skipped} skipped because they were already in the list.</p> : null}
        <div className="mt-5 flex gap-2">
          <Link href={`/p/${projectId}/items`} className="btn btn-primary">
            View components
          </Link>
          <button className="btn btn-secondary" onClick={() => (setDone(null), setSheets([]), setFileName(""))}>
            Import another file
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Step 1: file */}
      <section className="card p-4 sm:p-5">
        <h2 className="mb-1 font-bold">1. Choose a file</h2>
        <p className="mb-4 text-sm text-muted">
          Excel (.xlsx) or CSV. From Google Sheets: <b>File → Download → Microsoft Excel (.xlsx)</b> or <b>CSV</b>. Title rows, totals
          and summary tables are skipped automatically.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`btn btn-primary ${loading ? "pointer-events-none opacity-60" : ""}`}>
            <IconUpload size={16} /> {loading ? "Reading…" : fileName ? "Choose a different file" : "Choose file"}
            <input
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          <button type="button" className="btn btn-secondary" onClick={downloadTemplate}>
            <IconDownload size={16} /> Blank template
          </button>
          {fileName ? <span className="text-sm text-muted">{fileName}</span> : null}
        </div>
        {error ? (
          <p role="alert" className="mt-3 rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
            {error}
          </p>
        ) : null}
      </section>

      {sheets.length && mapping ? (
        <>
          {/* Step 2: columns */}
          <section className="card p-4 sm:p-5">
            <h2 className="mb-1 font-bold">2. Check the columns</h2>
            <p className="mb-4 text-sm text-muted">We guessed which column is which. Fix anything that&apos;s wrong — “—” means not imported.</p>
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              {sheets.length > 1 ? (
                <div>
                  <label className="label" htmlFor="sheet">
                    Sheet
                  </label>
                  <select id="sheet" className="input" value={sheetIdx} onChange={(e) => selectSheet(sheets, Number(e.target.value))}>
                    {sheets.map((s, i) => (
                      <option key={i} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div>
                <label className="label" htmlFor="header">
                  Header row (column titles)
                </label>
                <select
                  id="header"
                  className="input"
                  value={headerRow}
                  onChange={(e) => {
                    const h = Number(e.target.value);
                    setHeaderRow(h);
                    setMapping(autoMap(rows[h] ?? []));
                    setExcluded(new Set());
                  }}
                >
                  {rows.slice(0, 40).map((r, i) => (
                    <option key={i} value={i}>
                      Row {i + 1}: {r.map(cellText).filter(Boolean).slice(0, 4).join(" · ").slice(0, 70) || "(empty)"}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="label" htmlFor={`map-${f.key}`}>
                    {f.label}
                    {"required" in f && f.required ? " *" : ""}
                  </label>
                  <select
                    id={`map-${f.key}`}
                    className="input"
                    value={mapping[f.key]}
                    onChange={(e) => setMapping({ ...mapping, [f.key as FieldKey]: Number(e.target.value) })}
                  >
                    <option value={-1}>—</option>
                    {Array.from({ length: columnCount }, (_, i) => (
                      <option key={i} value={i}>
                        {colLetter(i)}: {cellText(headerCells[i]).slice(0, 40) || "(no title)"}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {mapping.name < 0 ? (
              <p className="mt-3 text-sm font-semibold text-bad-fg">Choose which column has the item names.</p>
            ) : null}
            <p className="mt-3 text-xs text-muted">
              If there&apos;s a Total column, it wins when it doesn&apos;t match quantity × unit price, so your money totals stay
              exactly as in the sheet. Rows like that get a warning below.
            </p>
          </section>

          {/* Step 3: review */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <div>
                <h2 className="font-bold">3. Review & import</h2>
                <p className="text-sm text-muted">
                  {chosen.length} of {preview.length} rows selected · {formatPeso(spent)} already bought
                  {warningCount ? ` · ${warningCount} with warnings` : ""}
                </p>
              </div>
              {duplicates.length ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} className="h-4 w-4" />
                  Skip {duplicates.length} already in this project
                </label>
              ) : null}
            </div>

            {preview.length ? (
              <div className="max-h-[32rem] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface">
                    <tr className="border-b border-border text-left text-xs tracking-wide text-muted uppercase">
                      <th className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label="Select all rows"
                          checked={excluded.size === 0}
                          onChange={(e) => setExcluded(e.target.checked ? new Set() : new Set(preview.map((p) => p.sourceRow)))}
                          className="h-4 w-4"
                        />
                      </th>
                      <th className="px-2 py-2">Row</th>
                      <th className="px-2 py-2">Item</th>
                      <th className="px-2 py-2 text-right">Qty</th>
                      <th className="px-2 py-2 text-right">Total</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Tested</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {preview.map((p) => {
                      const off = excluded.has(p.sourceRow);
                      const dup = existing.has(p.item.name.trim().toLowerCase());
                      return (
                        <tr key={p.sourceRow} className={`align-top ${off ? "opacity-40" : ""}`}>
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              aria-label={`Import ${p.item.name}`}
                              checked={!off}
                              onChange={() => {
                                const next = new Set(excluded);
                                if (off) next.delete(p.sourceRow);
                                else next.add(p.sourceRow);
                                setExcluded(next);
                              }}
                              className="h-4 w-4"
                            />
                          </td>
                          <td className="tabular px-2 py-2 text-muted">{p.sourceRow}</td>
                          <td className="px-2 py-2">
                            <p className="font-semibold">
                              {p.item.name}
                              {dup ? <span className="ml-1.5 text-xs font-normal text-muted">(already listed)</span> : null}
                            </p>
                            <p className="text-xs text-muted">{[p.item.category, p.item.supplier].filter(Boolean).join(" · ")}</p>
                            {p.warnings.map((w) => (
                              <p key={w} className="mt-0.5 flex items-start gap-1 text-xs text-warn-fg">
                                <IconAlert size={12} className="mt-0.5 shrink-0" /> {w}
                              </p>
                            ))}
                          </td>
                          <td className="tabular px-2 py-2 text-right">{p.item.quantity}</td>
                          <td className="tabular px-2 py-2 text-right whitespace-nowrap">
                            {formatPeso(p.item.quantity * p.item.unitPrice + p.item.shippingFee)}
                          </td>
                          <td className="px-2 py-2" title={orderStatus(p.item.status).label}>
                            <StatusBadge status={p.item.status} />
                          </td>
                          <td className="px-2 py-2" title={testStatus(p.item.testStatus).label}>
                            <TestBadge status={p.item.testStatus} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4">
                <Notice tone="warn">No rows found under the header row. Check the header row and the Item name column above.</Notice>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-border p-4">
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || toImport.length === 0 || mapping.name < 0}
                onClick={save}
              >
                {saving ? "Importing…" : `Import ${toImport.length} component${toImport.length === 1 ? "" : "s"}`}
              </button>
              <span className="text-xs text-muted">Contributions aren&apos;t imported — record them on the Money page.</span>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
