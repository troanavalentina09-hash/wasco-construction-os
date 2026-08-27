"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Edit3, Plus, Search, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import StatusPill from "@/components/shared/status-pill";

type Option = { label: string; value: string; group?: string };

export type FilterConfig = {
  key: string;
  label: string;
  options: Option[];
};

export type FieldConfig = {
  key: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "date" | "textarea" | "select" | "multiselect" | "systemselect" | "boolean";
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Option[];
  defaultValue?: string | number;
  min?: number;
  max?: number;
  step?: number;
  colSpan?: 1 | 2;
  dependsOnKey?: string;
};

export type ColumnConfig = {
  key: string;
  label: string;
  kind?: "text" | "date" | "money" | "number" | "status" | "percent";
  currencyKey?: string;
};

type Row = Record<string, unknown> & { id: string };

type Props = {
  table: string;
  rows: Row[];
  fields: FieldConfig[];
  columns: ColumnConfig[];
  insertValues?: Record<string, unknown>;
  updateValues?: Record<string, unknown>;
  searchKeys?: string[];
  emptyLabel?: string;
  addLabel?: string;
  allowDelete?: boolean;
  orderColumn?: string;
  createRedirectPattern?: string;
  filters?: FilterConfig[];
  pageSize?: number;
  notifyAssigneeOnSave?: boolean;
  readOnly?: boolean;
  exportFileName?: string;
};

function asInputValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function displayValue(row: Row, column: ColumnConfig) {
  const value = row[column.key];
  switch (column.kind) {
    case "date":
      return formatDate(asInputValue(value));
    case "money":
      return formatMoney(
        Number(value ?? 0),
        column.currencyKey ? asInputValue(row[column.currencyKey]) || "RON" : "RON",
      );
    case "number":
      return formatNumber(Number(value ?? 0));
    case "percent":
      return `${formatNumber(Number(value ?? 0))}%`;
    default:
      return asInputValue(value) || "—";
  }
}


function GroupedSystemSelect({ field, value, dependencyValue, onChange }: { field: FieldConfig; value: string; dependencyValue: string; onChange: (value: string) => void }) {
  const [query, setQuery] = useState("");
  const selected = value.split(",").map((item) => item.trim()).filter(Boolean);
  const selectedSet = new Set(selected);
  const dependencySet = new Set(dependencyValue.split(",").map((item) => item.trim()).filter(Boolean));
  const normalizedQuery = query.trim().toLocaleLowerCase("ro");
  const options = (field.options ?? []).filter((option) => {
    const groupAllowed = dependencySet.size === 0 || !option.group || dependencySet.has(option.group);
    const matchesQuery = !normalizedQuery || `${option.group ?? ""} ${option.label}`.toLocaleLowerCase("ro").includes(normalizedQuery);
    return groupAllowed && matchesQuery;
  });
  const groups = new Map<string, Option[]>();
  for (const option of options) {
    const key = option.group ?? "Altele";
    groups.set(key, [...(groups.get(key) ?? []), option]);
  }
  function toggle(option: Option) {
    const next = selectedSet.has(option.value) ? selected.filter((item) => item !== option.value) : [...selected, option.value];
    onChange(next.join(", "));
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Caută sistem / pachet..." className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-cyan-500" />
        <p className="mt-2 text-xs font-semibold text-slate-500">{selected.length} sisteme selectate. Dacă nu selectezi niciun sistem dintr-o specialitate, WASCO păstrează toate pachetele acelei specialități pentru compatibilitate.</p>
      </div>
      <div className="max-h-80 space-y-4 overflow-y-auto p-3">
        {[...groups.entries()].map(([group, groupOptions]) => (
          <section key={group}>
            <p className="sticky top-0 z-[1] mb-2 bg-white py-1 text-xs font-black uppercase tracking-wide text-cyan-700">{group === "PSI" ? "Instalații de incendiu" : group}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {groupOptions.map((option) => (
                <label key={option.value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm ${selectedSet.has(option.value) ? "border-cyan-300 bg-cyan-50" : "border-slate-100 hover:bg-slate-50"}`}>
                  <input type="checkbox" checked={selectedSet.has(option.value)} onChange={() => toggle(option)} className="mt-0.5 h-4 w-4 accent-cyan-600" />
                  <span className="font-semibold text-slate-700">{option.label}</span>
                </label>
              ))}
            </div>
          </section>
        ))}
        {options.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Selectează mai întâi specialitățile sau schimbă filtrul.</p>}
      </div>
    </div>
  );
}

export default function EntityWorkspace({
  table,
  rows,
  fields,
  columns,
  insertValues = {},
  updateValues = {},
  searchKeys = [],
  emptyLabel = "Nu există înregistrări.",
  addLabel = "Adaugă",
  allowDelete = true,
  createRedirectPattern,
  filters = [],
  pageSize = 0,
  notifyAssigneeOnSave = false,
  readOnly = false,
  exportFileName,
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ro");
    const keys = searchKeys.length ? searchKeys : columns.map((column) => column.key);
    return rows.filter((row) => {
      const matchesSearch = !query || keys.some((key) =>
        asInputValue(row[key]).toLocaleLowerCase("ro").includes(query),
      );
      if (!matchesSearch) return false;
      return filters.every((filter) => {
        const selected = filterValues[filter.key];
        if (!selected) return true;
        const value = row[filter.key];
        if (Array.isArray(value)) return value.map(String).includes(selected);
        return asInputValue(value) === selected;
      });
    });
  }, [rows, search, searchKeys, columns, filters, filterValues]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(filteredRows.length / pageSize)) : 1;
  const currentPage = Math.min(page, totalPages);
  const visibleRows = pageSize > 0
    ? filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : filteredRows;

  function openCreate() {
    const next: Record<string, string> = {};
    for (const field of fields) next[field.key] = asInputValue(field.defaultValue);
    setEditing(null);
    setForm(next);
    setError("");
    setEditorOpen(true);
  }

  function openEdit(row: Row) {
    const next: Record<string, string> = {};
    for (const field of fields) next[field.key] = asInputValue(row[field.key]);
    setEditing(row);
    setForm(next);
    setError("");
    setEditorOpen(true);
  }

  function payloadFromForm() {
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const raw = form[field.key] ?? "";
      if (field.type === "number") {
        payload[field.key] = raw === "" ? null : Number(raw);
      } else if (field.type === "boolean") {
        payload[field.key] = raw === "true";
      } else if (field.type === "multiselect" || field.type === "systemselect") {
        payload[field.key] = raw
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
      } else {
        payload[field.key] = raw.trim() === "" && !field.required ? null : raw.trim();
      }
    }
    return payload;
  }

  async function save() {
    for (const field of fields) {
      const raw = (form[field.key] ?? "").trim();
      if (field.required && raw === "") {
        setError(`Completează câmpul „${field.label}”.`);
        return;
      }
      if (field.type === "number" && raw !== "") {
        const value = Number(raw);
        if (!Number.isFinite(value)) { setError(`Valoarea pentru „${field.label}” nu este validă.`); return; }
        if (field.min !== undefined && value < field.min) { setError(`„${field.label}” trebuie să fie ≥ ${field.min}.`); return; }
        if (field.max !== undefined && value > field.max) { setError(`„${field.label}” trebuie să fie ≤ ${field.max}.`); return; }
      }
    }
    setSaving(true);
    setError("");
    const supabase = createClient();
    const payload = payloadFromForm();

    let mutationError: { message: string } | null = null;
    let createdId: string | null = null;

    if (editing) {
      const result = await supabase.from(table).update({ ...payload, ...updateValues }).eq("id", editing.id);
      mutationError = result.error;
    } else {
      const result = await supabase
        .from(table)
        .insert({ ...payload, ...insertValues })
        .select("id")
        .single();
      mutationError = result.error;
      createdId = result.data?.id ? String(result.data.id) : null;
    }

    if (mutationError) {
      setError(mutationError.message);
      setSaving(false);
      return;
    }

    if (notifyAssigneeOnSave && table === "tasks") {
      const taskId = editing?.id ?? createdId;
      const nextAssignee = typeof payload.assignee_user_id === "string" ? payload.assignee_user_id : null;
      const previousAssignee = editing && typeof editing.assignee_user_id === "string" ? editing.assignee_user_id : null;
      if (taskId && nextAssignee && nextAssignee !== previousAssignee) {
        try {
          await fetch("/api/mobile/task-assignment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ taskId }),
          });
        } catch {
          // Task assignment is already saved; push delivery must never roll it back.
        }
      }
    }

    setSaving(false);
    setEditorOpen(false);
    if (createdId && createRedirectPattern) {
      router.push(createRedirectPattern.replace(":id", createdId));
      return;
    }
    router.refresh();
  }

  function exportCsv() {
    const keys = columns.map((column) => column.key);
    const escape = (value: unknown) => `"${asInputValue(value).replaceAll('"', '""')}"`;
    const content = [
      columns.map((column) => escape(column.label)).join(","),
      ...filteredRows.map((row) => keys.map((key) => escape(row[key])).join(",")),
    ].join("\r\n");
    const blob = new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${exportFileName || table}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function remove(row: Row) {
    if (!window.confirm("Ștergi această înregistrare? Acțiunea nu poate fi anulată.")) return;
    setError("");
    const supabase = createClient();
    const { error: deleteError } = await supabase.from(table).delete().eq("id", row.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    router.refresh();
  }

  return (
    <>
      <div className="mb-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              placeholder="Caută..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {filteredRows.length > 0 && <button type="button" onClick={exportCsv} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"><Download size={17}/>CSV</button>}
            {!readOnly && <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              <Plus size={18} />
              {addLabel}
            </button>}
          </div>
        </div>
        {filters.length > 0 && (
          <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {filters.map((filter) => (
              <label key={filter.key} className="min-w-[170px] flex-1 sm:flex-none">
                <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-400">{filter.label}</span>
                <select
                  value={filterValues[filter.key] ?? ""}
                  onChange={(event) => { setFilterValues((current) => ({ ...current, [filter.key]: event.target.value })); setPage(1); }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-cyan-500"
                >
                  <option value="">Toate</option>
                  {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
            ))}
            <div className="ml-auto flex h-10 items-center text-xs font-bold text-slate-500">
              {filteredRows.length} din {rows.length}
            </div>
          </div>
        )}
      </div>

      {error && !editorOpen && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filteredRows.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500">{emptyLabel}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                      {column.label}
                    </th>
                  ))}
                  {!readOnly && <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wide text-slate-500">Acțiuni</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    {columns.map((column) => (
                      <td key={column.key} className="max-w-xs px-4 py-3 text-slate-700">
                        {column.kind === "status" ? (
                          <StatusPill status={asInputValue(row[column.key])} />
                        ) : (
                          <span className={column.key === columns[0]?.key ? "font-semibold text-slate-950" : ""}>
                            {displayValue(row, column)}
                          </span>
                        )}
                      </td>
                    ))}
                    {!readOnly && <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-950"
                          aria-label="Editează"
                        >
                          <Edit3 size={17} />
                        </button>
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => remove(row)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label="Șterge"
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pageSize > 0 && filteredRows.length > pageSize && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-slate-500">
            Pagina {currentPage} din {totalPages} · {filteredRows.length} rezultate
          </span>
          <div className="flex gap-2">
            <button type="button" disabled={currentPage <= 1} onClick={() => setPage(Math.max(1, currentPage - 1))} className="h-10 rounded-xl border border-slate-200 bg-white px-4 font-bold text-slate-700 disabled:opacity-40">Anterior</button>
            <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage(Math.min(totalPages, currentPage + 1))} className="h-10 rounded-xl border border-slate-200 bg-white px-4 font-bold text-slate-700 disabled:opacity-40">Următor</button>
          </div>
        </div>
      )}

      {editorOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60"
            onClick={() => !saving && setEditorOpen(false)}
            aria-label="Închide"
          />
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h2 className="text-lg font-black">{editing ? "Editează" : addLabel}</h2>
                <p className="text-xs text-slate-500">Câmpurile marcate cu * sunt obligatorii.</p>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.key} className={field.colSpan === 2 || field.type === "textarea" ? "sm:col-span-2" : ""}>
                  <span className="mb-1.5 block text-sm font-bold text-slate-700">
                    {field.label}{field.required ? " *" : ""}
                  </span>
                  {field.type === "boolean" ? (
                    <select
                      value={form[field.key] ?? "false"}
                      onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-cyan-500"
                    >
                      <option value="false">Nu</option>
                      <option value="true">Da</option>
                    </select>
                  ) : field.type === "textarea" ? (
                    <textarea
                      value={form[field.key] ?? ""}
                      onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                      placeholder={field.placeholder}
                      rows={4}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500"
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={form[field.key] ?? ""}
                      onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-cyan-500"
                    >
                      {!field.required && <option value="">—</option>}
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : field.type === "systemselect" ? (
                    <GroupedSystemSelect
                      field={field}
                      value={form[field.key] ?? ""}
                      dependencyValue={field.dependsOnKey ? (form[field.dependsOnKey] ?? "") : ""}
                      onChange={(value) => setForm((current) => ({ ...current, [field.key]: value }))}
                    />
                  ) : field.type === "multiselect" ? (
                    <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">
                      {field.options?.map((option) => {
                        const selected = (form[field.key] ?? "")
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean);
                        const checked = selected.includes(option.value);
                        return (
                          <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? selected.filter((value) => value !== option.value)
                                  : [...selected, option.value];
                                setForm((current) => ({ ...current, [field.key]: next.join(", ") }));
                              }}
                              className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                            />
                            <span className="font-semibold text-slate-700">{option.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type={field.type ?? "text"}
                      value={form[field.key] ?? ""}
                      onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                      placeholder={field.placeholder}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-cyan-500"
                    />
                  )}
                  {field.helpText && <p className="mt-1.5 text-xs text-slate-500">{field.helpText}</p>}
                </div>
              ))}
            </div>

            {error && <div className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

            <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-white px-6 py-4">
              <button type="button" onClick={() => setEditorOpen(false)} className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700">Renunță</button>
              <button type="button" onClick={save} disabled={saving} className="h-10 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white disabled:opacity-60">
                {saving ? "Se salvează..." : "Salvează"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
