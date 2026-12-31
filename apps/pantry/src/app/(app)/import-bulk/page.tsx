'use client';

import {
  findTicketParser,
  markDuplicates,
  parseBulkCsv,
  receiptFingerprint,
  textFromEml,
  type BulkReceipt,
} from '@avraverse/pantry';
import { useState } from 'react';
import { PageHeader } from '@/app/(app)/_components/PageHeader';
import { useTranslate } from '@/i18n/client';
import { CATEGORIES, categoryLabel, type Category } from '@/lib/types';
import { importBulkAction, undoBulkAction, type BulkImportResult } from './actions';

const today = () => new Date().toISOString().slice(0, 10);

const SAMPLE = [
  'producto;cantidad;precio;categoria;fecha;tienda',
  'Leche entera;2;1,15;frescos;30/12/2026;Mercadona',
  'Arroz;1;0,95;despensa;30/12/2026;Mercadona',
  ';1;1,00;despensa;30/12/2026;Mercadona',
  'Jabón;1;2,50;higiene;29/12/2026;Aldi',
].join('\n');

async function receiptFromFile(file: File): Promise<BulkReceipt[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/analyze-ticket', { method: 'POST', body: formData });
    const data = (await res.json().catch(() => ({}))) as {
      store?: string;
      items?: BulkReceipt['lines'];
      error?: string;
    };
    const lines = data.items ?? [];
    const receipt: BulkReceipt = {
      sourceName: file.name,
      store: data.store ?? 'Import',
      purchasedOn: today(),
      lines,
      errors: lines.length
        ? []
        : [{ row: 0, text: file.name, reason: 'unparsed' }],
      fingerprint: '',
    };
    receipt.fingerprint = receiptFingerprint(receipt);
    return [receipt];
  }
  const text = await file.text();
  if (name.endsWith('.csv')) {
    return parseBulkCsv(text, { sourceName: file.name, purchasedOn: today() });
  }
  // .txt / .eml are read on this phone; nothing leaves it until confirm.
  const plain = name.endsWith('.eml') ? textFromEml(text) : text;
  const parser = findTicketParser({ filename: file.name, text: plain });
  const lines = parser ? await parser.parse({ text: plain }) : [];
  if (lines.length > 0) {
    const receipt: BulkReceipt = {
      sourceName: file.name,
      store: parser!.store,
      purchasedOn: today(),
      lines,
      errors: [],
      fingerprint: '',
    };
    receipt.fingerprint = receiptFingerprint(receipt);
    return [receipt];
  }
  // Not a known ticket: maybe it is CSV-shaped text.
  const asCsv = parseBulkCsv(plain, { sourceName: file.name, purchasedOn: today() });
  if (asCsv.some((r) => r.lines.length > 0)) return asCsv;
  return [
    {
      sourceName: file.name,
      store: 'Import',
      purchasedOn: today(),
      lines: [],
      errors: [{ row: 0, text: file.name, reason: 'unparsed' }],
      fingerprint: receiptFingerprint({ store: 'Import', purchasedOn: today(), lines: [] }),
    },
  ];
}

export default function ImportBulkPage() {
  const t = useTranslate();
  const [receipts, setReceipts] = useState<BulkReceipt[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [undone, setUndone] = useState(false);

  const refresh = (next: BulkReceipt[]) =>
    setReceipts(
      markDuplicates(
        next.map((r) => ({ ...r, fingerprint: receiptFingerprint(r), duplicateOf: undefined })),
      ),
    );

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setResult(null);
    setUndone(false);
    const parsed: BulkReceipt[] = [];
    for (const file of Array.from(files)) {
      if (file.name.toLowerCase().endsWith('.xlsx')) {
        parsed.push({
          sourceName: file.name,
          store: 'Import',
          purchasedOn: today(),
          lines: [],
          errors: [{ row: 0, text: t('Excel todavía no: exportá como CSV.'), reason: 'unparsed' }],
          fingerprint: `xlsx-${file.name}`,
        });
        continue;
      }
      parsed.push(...(await receiptFromFile(file)));
    }
    refresh([...receipts, ...parsed]);
    setBusy(false);
  }

  const patchReceipt = (i: number, patch: Partial<BulkReceipt>) =>
    refresh(receipts.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const patchLine = (i: number, k: number, patch: Partial<BulkReceipt['lines'][number]>) =>
    patchReceipt(i, {
      lines: receipts[i].lines.map((l, j) => (j === k ? { ...l, ...patch } : l)),
    });

  const importable = receipts.filter((r) => r.lines.length > 0 && !r.duplicateOf);
  const totalLines = importable.reduce((sum, r) => sum + r.lines.length, 0);

  async function confirm() {
    setBusy(true);
    const outcome = await importBulkAction(
      importable.map((r) => ({
        store: r.store,
        purchasedOn: r.purchasedOn,
        lines: r.lines.map((l) => ({
          name: l.name,
          qty: l.qty,
          price: l.price,
          category: l.category,
          unit: l.unit ?? 'ud',
        })),
      })),
    );
    setResult(outcome);
    setBusy(false);
  }

  async function undo() {
    if (!result?.batchId) return;
    setBusy(true);
    const outcome = await undoBulkAction(result.batchId);
    if (!outcome.error) setUndone(true);
    else setResult({ error: outcome.error });
    setBusy(false);
  }

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 px-5 py-8">
      <PageHeader breadcrumbs={[{ label: 'Family Pantry', href: '/' }]} title={t('Importación masiva')} />
      <p className="text-sm opacity-80">
        {t('Adjuntá muchos tickets a la vez (PDF, CSV, TXT o correo .eml). Revisás todo antes de importar; los repetidos se saltean solos.')}
      </p>
      <label className="cursor-pointer rounded-lg border-2 border-dashed border-[var(--color-brand)] px-4 py-6 text-center font-semibold text-[var(--color-brand)]">
        {busy ? t('Leyendo…') : t('Adjuntar tickets')}
        <input
          type="file"
          multiple
          accept=".pdf,.csv,.txt,.eml,.xlsx"
          className="hidden"
          onChange={(e) => void onFiles(e.target.files)}
        />
      </label>
      <button
        type="button"
        className="rounded-lg border px-4 py-2 text-sm"
        onClick={() => {
          const sample = parseBulkCsv(SAMPLE, { sourceName: 'ejemplo.csv', purchasedOn: today() });
          refresh([...sample, ...sample.map((r) => ({ ...r, sourceName: 'ejemplo-copia.csv' }))]);
        }}
      >
        {t('Probar con un ejemplo')}
      </button>

      {receipts.map((receipt, i) => (
        <section key={`${receipt.sourceName}-${i}`} className="rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label={t('Tienda')}
              className="w-32 rounded border px-2 py-1 font-semibold"
              value={receipt.store}
              onChange={(e) => patchReceipt(i, { store: e.target.value })}
            />
            <input
              aria-label={t('Fecha')}
              type="date"
              className="rounded border px-2 py-1"
              value={receipt.purchasedOn}
              onChange={(e) => patchReceipt(i, { purchasedOn: e.target.value })}
            />
            <span className="text-xs opacity-70">{receipt.sourceName}</span>
            {receipt.duplicateOf && (
              <span className="rounded bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-900">
                {t('Repetido, se saltea')}
              </span>
            )}
          </div>
          {receipt.errors.map((error, k) => (
            <p key={k} className="mt-2 rounded bg-red-100 px-2 py-1 text-xs text-red-900">
              {t('Fila')} {error.row}: {error.text} ({error.reason})
            </p>
          ))}
          <ul className="mt-3 flex flex-col gap-2">
            {receipt.lines.map((line, k) => (
              <li key={k} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-28 flex-1">{line.name}</span>
                <input
                  aria-label={t('Cantidad')}
                  type="number"
                  min="0"
                  step="any"
                  className="w-16 rounded border px-2 py-1"
                  value={line.qty}
                  onChange={(e) => patchLine(i, k, { qty: Number(e.target.value) })}
                />
                <select
                  aria-label={t('Categoría')}
                  className="rounded border px-2 py-1"
                  value={line.category}
                  onChange={(e) => patchLine(i, k, { category: e.target.value as Category })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {t(categoryLabel(c.key))}
                    </option>
                  ))}
                </select>
                <span className="w-16 text-right">{line.price.toFixed(2)} €</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {receipts.length > 0 && !result?.batchId && (
        <button
          type="button"
          disabled={busy || totalLines === 0}
          onClick={() => void confirm()}
          className="rounded-xl bg-[var(--color-brand)] py-4 text-lg font-bold text-white disabled:opacity-50"
        >
          {t('Importar')} {importable.length} {t('tickets')} · {totalLines} {t('productos')}
        </button>
      )}
      {result?.error && <p className="rounded bg-red-100 px-3 py-2 text-red-900">{result.error}</p>}
      {result?.batchId && !undone && (
        <div className="rounded-xl border p-4">
          <p>
            {t('Importados')}: {result.imported} · {t('salteados por repetidos')}: {result.skipped} ·{' '}
            {result.lines} {t('productos')}
          </p>
          <button type="button" disabled={busy} onClick={() => void undo()} className="mt-3 rounded-lg border px-4 py-2 font-semibold">
            {t('Deshacer esta importación')}
          </button>
        </div>
      )}
      {undone && <p className="rounded bg-green-100 px-3 py-2 text-green-900">{t('Importación deshecha.')}</p>}
    </main>
  );
}
