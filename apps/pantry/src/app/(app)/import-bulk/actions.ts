'use server';

import { detectPack, isCategory, receiptFingerprint } from '@avraverse/pantry';
import { revalidatePath } from 'next/cache';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';

export interface BulkReceiptInput {
  store: string;
  purchasedOn: string;
  lines: { name: string; qty: number; price: number; category: string; unit: string }[];
}

export interface BulkImportResult {
  error?: string;
  batchId?: string;
  imported?: number;
  skipped?: number;
  lines?: number;
}

const valid = (r: BulkReceiptInput) =>
  r.store.trim() !== '' &&
  /^\d{4}-\d{2}-\d{2}$/.test(r.purchasedOn) &&
  r.lines.length > 0 &&
  r.lines.every(
    (l) => l.name.trim() !== '' && l.qty > 0 && l.price >= 0 && isCategory(l.category),
  );

/** Confirms a previewed batch. Fingerprints are recomputed here, never trusted from the phone. */
export async function importBulkAction(receipts: BulkReceiptInput[]): Promise<BulkImportResult> {
  const t = await getTranslate();
  const clean = receipts.filter(valid);
  if (clean.length === 0) return { error: t('No hay tickets válidos para importar.') };
  try {
    const { supabase, familyGroupId } = await openFamilyPantry();
    const payload = clean.map((r) => ({
      fingerprint: receiptFingerprint({
        store: r.store,
        purchasedOn: r.purchasedOn,
        lines: r.lines.map((l) => ({ ...l, category: l.category as never })),
      }),
      store: r.store,
      purchased_on: r.purchasedOn,
      lines: r.lines.map((l) => {
        const pack = detectPack(l.name);
        return {
          name: l.name,
          quantity: l.qty,
          unit_price: l.price,
          category: l.category,
          pack_amount: pack?.amount ?? null,
          pack_measure: pack?.measure ?? null,
        };
      }),
    }));
    const { data, error } = await supabase.rpc('import_ticket_batch', {
      p_family_group_id: familyGroupId,
      p_receipts: payload,
    });
    if (error) throw error;
    revalidatePath('/', 'layout');
    const result = data as { batch_id: string; imported: number; skipped: number; lines: number };
    return {
      batchId: result.batch_id,
      imported: result.imported,
      skipped: result.skipped,
      lines: result.lines,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    return {
      error: /import_ticket_batch|function|schema cache/i.test(message)
        ? t('La importación masiva todavía no está activada en la base de datos.')
        : t('No se pudo importar. Intentá de nuevo.'),
    };
  }
}

export async function undoBulkAction(batchId: string): Promise<{ error?: string; removed?: number }> {
  const t = await getTranslate();
  try {
    const { supabase } = await openFamilyPantry();
    const { data, error } = await supabase.rpc('undo_import_batch', { p_batch_id: batchId });
    if (error) throw error;
    revalidatePath('/', 'layout');
    return { removed: data as number };
  } catch {
    return { error: t('No se pudo deshacer la importación.') };
  }
}
