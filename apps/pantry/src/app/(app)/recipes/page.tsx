import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import { CARD, PRIMARY_BUTTON } from '../_components/form-styles';
import { PageHeader } from '../_components/PageHeader';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Recetas')} — Family Pantry` };
}

export default async function RecipesPage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const recipes = await ports.recipes.list(familyGroupId);
  return (
    <main className="space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[
          { label: 'Family Pantry', href: '/' },
          { label: t('Menú'), href: '/menu' },
        ]}
        title={t('Recetas')}
      />
      {recipes.length === 0 ? (
        <p className="py-6 text-center text-gray-500">{t('Todavía no hay recetas.')}</p>
      ) : (
        <ul className={`${CARD} divide-y divide-gray-100`}>
          {recipes.map(({ id, name, servings }) => (
            <li key={id}>
              <Link href={`/recipes/${id}`} className="block px-4 py-3">
                <span className="block break-words font-bold">{name}</span>
                <span className="text-sm text-gray-500">
                  {t('Porciones: {count}', { count: servings })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/recipes/new" className={`${PRIMARY_BUTTON} flex items-center justify-center`}>
        {t('Nueva receta')}
      </Link>
    </main>
  );
}
