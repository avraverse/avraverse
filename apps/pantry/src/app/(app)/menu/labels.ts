import type { MealSlot, Measure } from '@avraverse/cooking';
import type { MessageKey } from '@/i18n';

export const SLOT_LABELS: Record<MealSlot, MessageKey> = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  snack: 'Merienda',
  dinner: 'Cena',
};

export const MEASURE_LABELS: Record<Measure, MessageKey> = {
  g: 'gramos',
  ml: 'mililitros',
  piece: 'piezas',
};
