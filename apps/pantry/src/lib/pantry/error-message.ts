import {
  CookingError,
  type CookingErrorCode,
  StorageError as CookingStorageError,
} from '@avraverse/cooking';
import {
  FamilyError,
  type FamilyErrorCode,
  StorageError as FamilyStorageError,
} from '@avraverse/family';
import { PantryError, StorageError, type PantryErrorCode } from '@avraverse/pantry';
import {
  ShoppingError,
  type ShoppingErrorCode,
  StorageError as ShoppingStorageError,
} from '@avraverse/shopping';
import type { MessageKey, Translate } from '@/i18n';
import { AccessError } from './session';

type ErrorCode =
  | PantryErrorCode
  | FamilyErrorCode
  | ShoppingErrorCode
  | CookingErrorCode
  | AccessError['code'];

const MESSAGES: Record<ErrorCode, MessageKey> = {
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
  'email-invalid': 'Ese correo no parece válido.',
  'areas-missing': 'Elegí al menos un área.',
  'not-the-owner': 'Solo quien administra el hogar puede hacer esto.',
  'already-in-the-family': 'Esa persona ya está en tu hogar.',
  'invitation-not-found': 'Esta invitación ya no sirve. Pedí una nueva.',
  'invitation-other-email': 'Esta invitación es para otro correo. Usá la cuenta de Google que invitaron.',
  'quantity-not-positive': 'La cantidad debe ser mayor a 0.',
  'not-an-adult': 'Solo los adultos del hogar pueden hacer esto.',
  'recipe-name-missing': 'Ponele un nombre a la receta.',
  'ingredient-name-missing': 'A un ingrediente le falta el nombre.',
  'ingredient-amount-invalid': 'Revisá las cantidades: tienen que ser números mayores a 0.',
  'servings-invalid': 'Las porciones van de 1 a 100.',
  'meal-invalid': 'Elegí una receta y un día.',
  'recipe-not-found': 'Esta receta ya no existe.',
  'meal-not-found': 'Esta comida ya no está en el menú.',
  'meal-already-confirmed': 'Alguien ya confirmó esta comida.',
  'meal-not-confirmed': 'Esta comida no está confirmada.',
  'product-not-found': 'Un producto ya no está en la despensa. Refrescá la pantalla.',
  'nothing-ticked': 'No hay nada marcado en la lista.',
};

/** The text for an error the family can understand. Throws any other error again. */
export function errorMessage(error: unknown, t: Translate): string {
  if (
    error instanceof PantryError ||
    error instanceof FamilyError ||
    error instanceof ShoppingError ||
    error instanceof CookingError ||
    error instanceof AccessError
  ) {
    return t(MESSAGES[error.code]);
  }
  if (
    error instanceof StorageError ||
    error instanceof FamilyStorageError ||
    error instanceof ShoppingStorageError ||
    error instanceof CookingStorageError
  ) {
    return error.message;
  }
  throw error;
}
