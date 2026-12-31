'use server';

import {
  addItem,
  consumeItem,
  importTicket,
  itemDetails,
  restockItem,
  updateItem,
  type TicketLine,
} from '@avraverse/pantry';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getTranslate } from '@/i18n/server';
import { errorMessage } from '@/lib/pantry/error-message';
import { PushLowStockNotifier } from '@/lib/pantry/push-low-stock-notifier';
import { openFamilyPantry } from '@/lib/pantry/session';
import { createClient } from '@/lib/supabase/server';

// Server actions only read the form, call a use case of `@avraverse/pantry` and answer with a text.

type ActionResult = { error?: string };

const text = (formData: FormData, field: string): string =>
  (formData.get(field) as string | null)?.trim() ?? '';

function readItemDetails(formData: FormData, { defaultStock }: { defaultStock: number }) {
  const expiresAt = text(formData, 'expires_at');
  return itemDetails({
    name: text(formData, 'name'),
    category: text(formData, 'category'),
    brand: text(formData, 'brand') || null,
    unit: text(formData, 'unit') || null,
    stock: Number(formData.get('current_stock') || defaultStock),
    minStock: Number(formData.get('min_stock') ?? 0),
    price: Number(formData.get('price') ?? 0),
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
  });
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  try {
    /* Bounded, local-only: a stalled global signOut must never trap the
       user on "Logging out..." (the menu button signs out client-side;
       this covers the onboarding form). */
    await Promise.race([
      supabase.auth.signOut({ scope: 'local' }),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    // Still redirect: leaving is the point of logout.
  }
  redirect('/login');
}

export async function addProductAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const t = await getTranslate();
  try {
    const details = readItemDetails(formData, { defaultStock: 1 });
    const { familyGroupId, ports } = await openFamilyPantry();
    await addItem(ports, familyGroupId, { ...details, barcode: text(formData, 'barcode') || null });
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function updateProductAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const t = await getTranslate();
  const id = text(formData, 'id');
  if (!id) return { error: t('ID del producto es obligatorio.') };
  try {
    const details = readItemDetails(formData, { defaultStock: 0 });
    const { familyGroupId, ports } = await openFamilyPantry();
    await updateItem(ports, familyGroupId, id, details);
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function importTicketItemsAction(
  items: TicketLine[],
): Promise<{ error?: string; imported: number }> {
  const t = await getTranslate();
  if (items.length === 0) return { imported: 0 };
  try {
    const { familyGroupId, ports } = await openFamilyPantry();
    const imported = await importTicket(ports.purchases, familyGroupId, items, new Date());
    revalidatePath('/', 'layout');
    return { imported };
  } catch (error) {
    return { error: errorMessage(error, t), imported: 0 };
  }
}

export async function consumeProductAction(productId: string, quantity = 1): Promise<ActionResult> {
  const t = await getTranslate();
  if (!productId) return { error: t('ID del producto es obligatorio.') };
  try {
    const { supabase, familyGroupId, ports } = await openFamilyPantry();
    const notifier = new PushLowStockNotifier(supabase, familyGroupId, t);
    await consumeItem({ ...ports, notifier }, productId, quantity);
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function restockProductAction(productId: string, quantity = 1): Promise<ActionResult> {
  const t = await getTranslate();
  if (!productId) return { error: t('ID del producto es obligatorio.') };
  try {
    const { ports } = await openFamilyPantry();
    await restockItem(ports.items, productId, quantity);
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function deleteProductAction(productId: string): Promise<ActionResult> {
  const t = await getTranslate();
  if (!productId) return { error: t('ID del producto es obligatorio.') };
  return removeProducts([productId]);
}

export async function bulkDeleteProductsAction(productIds: string[]): Promise<ActionResult> {
  const t = await getTranslate();
  if (!productIds || productIds.length === 0) {
    return { error: t('Se requiere al menos un producto para eliminar.') };
  }
  return removeProducts(productIds);
}

async function removeProducts(productIds: string[]): Promise<ActionResult> {
  const t = await getTranslate();
  try {
    const { familyGroupId, ports } = await openFamilyPantry();
    await ports.items.remove(familyGroupId, productIds);
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/', 'layout');
  return {};
}
