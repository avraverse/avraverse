import { generateRecipeIdeas } from '@avraverse/cooking';
import type { Metadata } from 'next';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import { PageHeader } from '../../_components/PageHeader';
import RecipeIdeas from './RecipeIdeas';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Recetas con tu despensa')} — Avraverse Pantry` };
}

export default async function GenerateRecipePage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const items = await ports.items.list(familyGroupId);
  const inventory = items.map((item) => ({
    id: item.id,
    name: item.name,
    stock: item.stock,
    expiresAt: item.expiresAt,
  }));
  return (
    <main className="space-y-4 pb-16">
      <PageHeader
        breadcrumbs={[
          { label: 'Family Pantry', href: '/' },
          { label: t('Menú'), href: '/menu' },
        ]}
        title={t('Recetas con tu despensa')}
      />
      <p className="text-sm text-gray-500">{t('Solo con lo que hay en casa. Nada inventado.')}</p>
      <RecipeIdeas
        all={generateRecipeIdeas(inventory)}
        vegetarian={generateRecipeIdeas(inventory, { vegetarianOnly: true })}
      />
    </main>
  );
}
