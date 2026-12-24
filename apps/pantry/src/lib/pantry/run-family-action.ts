import { revalidatePath } from 'next/cache';
import { getTranslate } from '@/i18n/server';
import { errorMessage } from './error-message';
import { openFamilyPantry } from './session';

export type ActionResult = { error?: string };

type FamilyPantry = Awaited<ReturnType<typeof openFamilyPantry>>;

/** For server actions: makes a change in the signed-in person's home and refreshes the screens. */
export async function runFamilyAction(
  change: (family: FamilyPantry) => Promise<unknown>,
): Promise<ActionResult> {
  try {
    await change(await openFamilyPantry());
  } catch (error) {
    return { error: errorMessage(error, await getTranslate()) };
  }
  revalidatePath('/', 'layout');
  return {};
}
