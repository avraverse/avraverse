import type { Area, Membership } from '@avraverse/family';
import type { Category } from '@avraverse/pantry';
import { CATEGORIES } from '@/lib/types';

/** The same as `private.area_of` in the database, which is what decides. */
const AREA_CATEGORIES: Record<Area, readonly Category[]> = {
  kitchen: ['despensa', 'frescos'],
  cleaning: ['limpieza'],
};

/** The categories a person can add products to. */
export const categoriesFor = ({ role, areas }: Pick<Membership, 'role' | 'areas'>) =>
  CATEGORIES.map(({ key }) => key).filter(
    (key) => role !== 'helper' || areas.some((area) => AREA_CATEGORIES[area].includes(key)),
  );
