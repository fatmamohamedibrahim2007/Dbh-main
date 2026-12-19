import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { HtiDatabaseState, HtiSummary } from '../types/institute';
import {
  HTI_TABLE_SCHEMAS,
  buildRecordUrl,
  getRowKey,
  type FieldSpec,
  type TableSchema,
} from '../config/tableSchemas';
import {
  createRecord,
  deleteRecord,
  getApiBaseUrl,
  updateRecord,
} from '../services/instituteApi';

interface AdminConsoleViewProps {
  db: HtiDatabaseState;
  summary: HtiSummary | null;
  onReload: () => Promise<void>;
}

function buildInitialForm(schema: TableSchema, row?: Record<string, unknown>): Record<string, string | boolean> {
  const state: Record<string, string | boolean> = {};
  for (const field of schema.fields) {
    if (field.type === 'bool') {
      const val = row ? row[field.name] : field.defaultValue;
      state[field.name] = Boolean(val);
    } else if (row) {
      const raw = row[field.name];
      if (raw === null || raw === undefined) {
        state[field.name] = '';
      } else if (field.type === 'time') {
        state[field.name] = String(raw).slice(0, 5);
      } else if (field.type === 'date') {
        state[field.name] = String(raw).slice(0, 10);
      } else {
        state[field.name] = String(raw);
      }
    } else if (field.defaultValue !== undefined) {
      state[field.name] = String(field.defaultValue);
    } else {
      state[field.name] = '';
    }
  }
  return state;
}

function buildPayload(
  schema: TableSchema,
  form: Record<string, string | boolean>,
  isEdit: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of schema.fields) {
    if (field.readOnly) continue;
    if (isEdit && field.readOnlyOnEdit) continue;

    const raw = form[field.name];
    if (field.type === 'bool') {
      payload[field.name] = Boolean(raw);
      continue;
    }

    const str = String(raw ?? '').trim();
    if (str === '') {
      if (!isEdit && field.name === 'Student_ID' && schema.key === 'students') {
        // Omit Student_ID on create so backend executes dbo.AddStudent
        continue;
      }
      payload[field.name] = null;
      continue;
    }

    if (field.type === 'int' || field.type === 'fk') {
      payload[field.name] = Number.parseInt(str, 10);
    } else if (field.type === 'decimal') {
      payload[field.name] = Number.parseFloat(str);
    } else if (field.type === 'select') {
      const num = Number(str);
      payload[field.name] =
        field.name === 'Day_Of_Week' && !Number.isNaN(num) ? num : str;
    } else {
      payload[field.name] = str;
    }
  }
  return payload;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  db,
  summary,
  onReload,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(HTI_TABLE_SCHEMAS[0].key);
  const schema = useMemo(
    () => HTI_TABLE_SCHEMAS.find((s) => s.key === selectedKey) ?? HTI_TABLE_SCHEMAS[0],
    [selectedKey]
  );

  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [formState, setFormState] = useState<Record<string, string | boolean>>(() =>
    buildInitialForm(HTI_TABLE_SCHEMAS[0])
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const rows = (db[schema.key] as unknown as Array<Record<string, unknown>>) ?? [];

  const switchTable = (nextSchema: TableSchema) => {
    setSelectedKey(nextSchema.key);
    setEditingRow(null);
    setFormState(buildInitialForm(nextSchema));
    setFeedback(null);
  };

  const startEdit = (row: Record<string, unknown>) => {
    setEditingRow(row);
    setFormState(buildInitialForm(schema, row));
    setFeedback(null);
  };

  const cancelEdit = () => {
    setEditingRow(null);
    setFormState(buildInitialForm(schema));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const payload = buildPayload(schema, formState, Boolean(editingRow));
      if (editingRow) {
        await updateRecord(buildRecordUrl(schema, editingRow), payload);
        setFeedback({ type: 'success', text: `تم تحديث السجل في ${schema.sqlName} بنجاح.` });
      } else {
        await createRecord(schema.endpoint, payload);
        setFeedback({ type: 'success', text: `تمت إضافة السجل إلى ${schema.sqlName} بنجاح.` });
      }
      setEditingRow(null);
      setFormState(buildInitialForm(schema));
      await onReload();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'فشلت العملية.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (row: Record<string, unknown>) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteRecord(buildRecordUrl(schema, row));
      if (editingRow && getRowKey(schema, editingRow) === getRowKey(schema, row)) {
        cancelEdit();
      }
      setFeedback({ type: 'success', text: `تم حذف السجل من ${schema.sqlName}.` });
      await onReload();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حذف السجل.',
      });
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo(() => {
    const set = new Set<string>(schema.pkFields);
    for (const f of schema.fields) set.add(f.name);
    return Array.from(set);
  }, [schema]);

  const apiBase = getApiBaseUrl() || '/api (Vite Proxy -> http://localhost:5050)';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="pb-6 border-b border-[#E2E7EB] flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F4C5C] font-latin flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>HTI SQL Server Live CRUD · {apiBase}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">إدارة جداول قاعدة البيانات</h1>
          <p className="text-sm text-[#64748B]">
            عمليات إضافة وتعديل وحذف مباشرة (Create / Read / Update / Delete) لجميع الجداول الـ 21.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFeedback(null);
            try {
              await onReload();
              setFeedback({ type: 'success', text: 'تم تحديث جميع الجداول من SQL Server.' });
            } catch (err) {
              setFeedback({
                type: 'error',
                text: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
              });
            } finally {
              setBusy(false);
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#CBD5E1] bg-white hover:border-[#0F4C5C] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>تحديث من SQL</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-[#EBF4F6] border-[#0F4C5C]/25 text-[#0F4C5C]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span className="font-medium break-words">{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Table selector sidebar */}
        <aside className="lg:col-span-3 bg-white rounded-xl border border-[#E2E7EB] p-2 max-h-[75vh] overflow-y-auto space-y-0.5">
          {HTI_TABLE_SCHEMAS.map((t) => {
            const active = t.key === schema.key;
            const tableCount = ((db[t.key] as unknown as Array<unknown>) ?? []).length;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => switchTable(t)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-right transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] text-white font-semibold'
                    : 'text-[#334155] hover:bg-[#F1F4F6]'
                }`}
              >
                <span className="truncate">{t.label}</span>
                <span className={`font-mono tabular-nums shrink-0 ${active ? 'text-[#E5A96F]' : 'text-[#64748B]'}`}>
                  {tableCount}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Form + Data Grid */}
        <div className="lg:col-span-9 space-y-6 min-w-0">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-[#E2E7EB] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E7EB]">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {editingRow ? `تعديل سجل في ${schema.sqlName}` : `إضافة سجل جديد إلى ${schema.sqlName}`}
                </h2>
                <p className="text-xs font-mono text-[#64748B] mt-0.5" dir="ltr">
                  {schema.endpoint} · PK: {schema.pkFields.join(', ')}
                </p>
              </div>
              {editingRow && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إلغاء التعديل</span>
                </button>
              )}
            </div>

            {schema.note && (
              <p className="text-xs text-[#0F4C5C] bg-[#EBF4F6] border border-[#0F4C5C]/20 rounded-lg px-3.5 py-2.5">
                {schema.note}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {schema.fields.map((field) => {
                const disabled = Boolean(field.readOnly) || (Boolean(editingRow) && Boolean(field.readOnlyOnEdit));
                return (
                  <FieldInput
                    key={field.name}
                    field={field}
                    db={db}
                    value={formState[field.name]}
                    disabled={disabled || busy}
                    onChange={(nextVal) =>
                      setFormState((prev) => ({ ...prev, [field.name]: nextVal }))
                    }
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0A3642] disabled:opacity-60 cursor-pointer"
              >
                {editingRow ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{busy ? 'جاري التنفيذ...' : editingRow ? 'حفظ التعديلات' : 'إضافة السجل'}</span>
              </button>
              {summary && (
                <span className="text-xs text-[#64748B] font-mono">
                  Rows: {rows.length}
                </span>
              )}
            </div>
          </form>

          {/* Table */}
          <div className="bg-white rounded-xl border border-[#E2E7EB] overflow-hidden">
            {rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                لا توجد سجلات في {schema.sqlName}. استخدم النموذج بالأعلى لإضافة أول سجل.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F8F9FA] font-semibold text-[#475569] border-b border-[#E2E7EB]">
                    <tr>
                      {columns.map((col) => (
                        <th key={col} className="py-3 px-3 font-mono whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                      <th className="py-3 px-3 whitespace-nowrap">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E7EB]">
                    {rows.map((row) => (
                      <tr key={getRowKey(schema, row)} className="hover:bg-[#F8F9FA]">
                        {columns.map((col) => {
                          const val = row[col];
                          const display =
                            val === null || val === undefined
                              ? 'NULL'
                              : typeof val === 'boolean'
                                ? val
                                  ? 'true'
                                  : 'false'
                                : String(val);
                          return (
                            <td
                              key={col}
                              className={`py-2.5 px-3 whitespace-nowrap max-w-[220px] truncate ${
                                val === null || val === undefined ? 'text-slate-400 font-mono' : 'text-[#0F172A]'
                              }`}
                              title={display}
                            >
                              {display}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {schema.allowUpdate && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startEdit(row)}
                                className="text-[#0F4C5C] hover:text-[#0A3642] p-1 cursor-pointer disabled:opacity-50"
                                title="تعديل"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(row)}
                              className="text-red-600 hover:text-red-800 p-1 cursor-pointer disabled:opacity-50"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FieldInputProps {
  field: FieldSpec;
  db: HtiDatabaseState;
  value: string | boolean | undefined;
  disabled: boolean;
  onChange: (value: string | boolean) => void;
}

const FieldInput: React.FC<FieldInputProps> = ({ field, db, value, disabled, onChange }) => {
  const inputId = `field-${field.name}`;

  if (field.type === 'bool') {
    return (
      <label
        htmlFor={inputId}
        className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8F9FA] text-xs font-semibold text-[#0F172A] cursor-pointer mt-5"
      >
        <input
          id={inputId}
          type="checkbox"
          disabled={disabled}
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="w-4 h-4 accent-[#0F4C5C]"
        />
        <span className="font-mono">{field.label}</span>
      </label>
    );
  }

  const labelEl = (
    <label htmlFor={inputId} className="block text-xs font-semibold text-[#334155] mb-1 font-mono">
      {field.label}
      {field.required && !field.readOnly ? <span className="text-red-600 mr-1">*</span> : null}
      {field.nullable ? <span className="text-[10px] text-[#64748B] font-normal mr-1">(NULL)</span> : null}
    </label>
  );

  if (field.type === 'fk' || field.type === 'select') {
    const opts = field.type === 'fk' ? field.fkOptions?.(db) ?? [] : field.options ?? [];
    return (
      <div>
        {labelEl}
        <select
          id={inputId}
          required={Boolean(field.required) && !disabled}
          disabled={disabled}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:border-[#0F4C5C] disabled:bg-slate-100"
        >
          <option value="">{field.nullable ? '— غير محدد (NULL) —' : '— اختر —'}</option>
          {opts.map((opt) => (
            <option key={String(opt.value)} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const htmlType =
    field.type === 'int' || field.type === 'decimal'
      ? 'number'
      : field.type === 'date'
        ? 'date'
        : field.type === 'time'
          ? 'time'
          : 'text';

  return (
    <div>
      {labelEl}
      <input
        id={inputId}
        type={htmlType}
        required={Boolean(field.required) && !disabled}
        disabled={disabled}
        readOnly={field.readOnly}
        min={field.min}
        max={field.max}
        step={field.step ?? (field.type === 'int' ? '1' : undefined)}
        maxLength={field.maxLength}
        placeholder={field.readOnly ? 'محسوب تلقائياً (SQL)' : field.placeholder}
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:border-[#0F4C5C] disabled:bg-slate-100 read-only:bg-slate-100"
      />
    </div>
  );
};
