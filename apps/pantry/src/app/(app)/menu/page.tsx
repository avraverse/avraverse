import { addDays, isDay, MEAL_SLOTS, weekOf } from '@avraverse/cooking';
import { canSeeMoney } from '@avraverse/family';
import { calendarDate } from '@avraverse/pantry';
import type { Metadata } from 'next';
import Link from 'next/link';
import { dateLocales } from '@/i18n';
import { getLocale, getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import AddMissingButton from '../_components/AddMissingButton';
import { SECONDARY_BUTTON } from '../_components/form-styles';
import { PageHeader } from '../_components/PageHeader';
import { addMissingIngredientsAction } from './actions';
import DayMeals from './DayMeals';
import PlanMealForm from './PlanMealForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Menú')} — Family Pantry` };
}

const ARROW =
  'flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-brand)] text-xl text-[var(--color-brand)]';

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const t = await getTranslate();
  const locale = await getLocale();
  const today = calendarDate(new Date());
  const days = weekOf(week && isDay(week) ? week : today);
  const [first, last] = [days[0], days[6]];

  const { membership, familyGroupId, ports } = await openFamilyPantry();
  const isAdult = canSeeMoney(membership);
  const [meals, recipes] = await Promise.all([
    ports.menu.meals(familyGroupId, first, last),
    isAdult ? ports.recipes.list(familyGroupId) : [],
  ]);

  const dayName = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(dateLocales[locale], {
      ...options,
      timeZone: 'UTC',
    });
  const short = { day: 'numeric', month: 'short' } as const;
  const names = days.map((day) => ({ day, name: dayName(day, { weekday: 'long', ...short }) }));
  const from = first > today ? first : today;

  return (
    <main className="space-y-6 pb-16">
      <PageHeader breadcrumbs={[{ label: 'Family Pantry', href: '/' }]} title={t('Menú')} />
      <nav className="flex items-center justify-between">
        <Link href={`/menu?week=${addDays(first, -7)}`} aria-label={t('Semana anterior')} className={ARROW}>
          ‹
        </Link>
        <span className="font-bold">
          {dayName(first, short)} – {dayName(last, short)}
        </span>
        <Link href={`/menu?week=${addDays(first, 7)}`} aria-label={t('Semana siguiente')} className={ARROW}>
          ›
        </Link>
      </nav>

      <div className="space-y-4">
        {names.map(({ day, name }) => (
          <DayMeals
            key={day}
            name={name}
            isToday={day === today}
            canRemove={isAdult}
            meals={meals
              .filter((meal) => meal.day === day)
              .sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot))}
          />
        ))}
      </div>

      {isAdult && (
        <>
          {last >= today && meals.some(({ confirmed, day }) => !confirmed && day >= today) && (
            <AddMissingButton
              action={addMissingIngredientsAction.bind(null, from, last)}
              nothing={t('Tenés todo para las comidas de esta semana.')}
            />
          )}
          {recipes.length > 0 && (
            <PlanMealForm
              key={first}
              days={names}
              initialDay={days.includes(today) ? today : first}
              recipes={recipes.map(({ id, name, servings }) => ({ id, name, servings }))}
            />
          )}
          <Link href="/recipes/generate" className={`${SECONDARY_BUTTON} flex items-center justify-center`}>
            {t('Generar receta con lo que tengo')}
          </Link>
          <Link href="/recipes" className={`${SECONDARY_BUTTON} flex items-center justify-center`}>
            {recipes.length > 0 ? t('Recetas') : t('Creá tu primera receta para armar el menú')}
          </Link>
        </>
      )}
    </main>
  );
}
