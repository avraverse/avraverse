import { StorageError as FamilyStorageError } from '@avraverse/family';
import { PantryError, StorageError, type PantryErrorCode } from '@avraverse/pantry';
import type { MessageKey, Translate } from '@/i18n';
import { AccessError } from './session';

const MESSAGES: Record<PantryErrorCode | AccessError['code'], MessageKey> = {
  'not-signed-in': 'No autenticado',
  'no-family-group': 'No se encontró el hogar',
  'item-name-missing': 'El nombre del producto es obligatorio.',
  'category-unknown': 'Categoría inválida.',
  'item-not-found': 'Producto no encontrado',
  'out-of-stock': 'No hay stock disponible',
  'amount-not-positive': 'El monto debe ser mayor a 0.',
  'period-unknown': 'Período inválido.',
  'start-date-invalid': 'Fecha de inicio inválida.',
  'currency-unknown': 'Moneda inválida.',
  'budget-not-found': 'Budget no encontrado',
  'purchase-date-invalid': 'La fecha es inválida.',
  'purchase-tag-missing': 'El tag es requerido.',
  'purchase-tag-unknown': 'Tag inválido.',
  'purchase-not-found': 'La transacción no existe.',
  'purchase-not-manual': 'Solo se pueden editar gastos manuales.',
};

/** The text for an error the family can understand. Throws any other error again. */
export function errorMessage(error: unknown, t: Translate): string {
  if (error instanceof PantryError || error instanceof AccessError) return t(MESSAGES[error.code]);
  if (error instanceof StorageError || error instanceof FamilyStorageError) return error.message;
  throw error;
}
