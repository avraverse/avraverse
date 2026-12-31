import type { MealIngredient, PlannedMeal, Product } from '@avraverse/cooking';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveRecipeAction } from '../recipes/actions';
import RecipeForm from '../recipes/RecipeForm';
import ConfirmMeal from './[id]/ConfirmMeal';
import { confirmMealAction, planMealAction, savePackSizeAction } from './actions';
import DayMeals from './DayMeals';
import PlanMealForm from './PlanMealForm';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('./actions', () => ({
  confirmMealAction: vi.fn(async () => ({})),
  planMealAction: vi.fn(async () => ({})),
  removeMealAction: vi.fn(async () => ({})),
  savePackSizeAction: vi.fn(async () => ({})),
}));
vi.mock('../recipes/actions', () => ({ saveRecipeAction: vi.fn(async () => ({ id: 'r-1' })) }));

const flour: Product = {
  id: 'p-1',
  name: 'Harina',
  category: 'despensa',
  unit: null,
  stock: 2,
  pack: { amount: 1000, measure: 'g' },
};
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe('ConfirmMeal', () => {
  const eggs: Product = { ...flour, id: 'p-2', name: 'Huevos', pack: null };
  const ingredients: MealIngredient[] = [
    { name: 'Harina', quantity: { amount: 200, measure: 'g' }, product: flour, packs: 0.2 },
    { name: 'Huevos', quantity: { amount: 3, measure: 'piece' }, product: eggs, packs: null },
    { name: 'Vainilla', quantity: { amount: 5, measure: 'ml' }, product: null, packs: null },
    { name: 'Sal', quantity: null, product: { ...flour, id: 'p-3', name: 'Sal' }, packs: null },
  ];
  const cooked = () => fireEvent.click(screen.getByRole('button', { name: 'Ya la cociné' }));

  it('takes what the person says that they used, in packs', async () => {
    render(<ConfirmMeal mealId="m-1" ingredients={ingredients} canSetPackSize />);
    expect(screen.getAllByRole('spinbutton', { name: /Cuánto usaste/ })).toHaveLength(2);
    type(/Cuánto usaste de Harina/, '250');
    type(/Cuánto usaste de Huevos/, '0.5');
    cooked();
    await waitFor(() =>
      expect(confirmMealAction).toHaveBeenCalledWith('m-1', [
        { pantryItemId: 'p-1', quantity: 0.25 },
        { pantryItemId: 'p-2', quantity: 0.5 },
      ]),
    );
  });

  it('takes nothing where it does not know how much is in a pack', async () => {
    render(<ConfirmMeal mealId="m-1" ingredients={ingredients} canSetPackSize={false} />);
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    cooked();
    await waitFor(() =>
      expect(confirmMealAction).toHaveBeenCalledWith('m-1', [
        { pantryItemId: 'p-1', quantity: 0.2 },
        { pantryItemId: 'p-2', quantity: 0 },
      ]),
    );
  });

  it('asks an adult how much is in a pack, without confirming the meal', async () => {
    render(<ConfirmMeal mealId="m-1" ingredients={ingredients} canSetPackSize />);
    type('¿Cuánto trae una unidad de Huevos? La app lo recuerda.', '12');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(savePackSizeAction).toHaveBeenCalledWith('p-2', { amount: 12, measure: 'piece' }),
    );
    expect(confirmMealAction).not.toHaveBeenCalled();
  });
});

describe('RecipeForm', () => {
  it('joins an ingredient with its product, and opens the new recipe', async () => {
    render(<RecipeForm products={[flour]} />);
    type('Nombre de la receta', 'Panqueques');
    type('Ingrediente 1', 'harina');
    type('Cantidad del ingrediente 1', '200');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar ingrediente' }));
    type('Ingrediente 2', 'Sal');
    // An empty line is left out.
    fireEvent.click(screen.getByRole('button', { name: 'Agregar ingrediente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar receta' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/recipes/r-1'));
    expect(saveRecipeAction).toHaveBeenCalledWith(
      {
        name: 'Panqueques',
        servings: 4,
        ingredients: [
          { pantryItemId: 'p-1', name: 'harina', quantity: { amount: 200, measure: 'g' } },
          { pantryItemId: null, name: 'Sal', quantity: null },
        ],
      },
      undefined,
    );
  });

  it('ingredient picker opens with the inventory and search filters it', () => {
    const eggs = { ...flour, id: 'p-9', name: 'Huevos frescos', stock: 24 };
    render(<RecipeForm products={[flour, eggs]} />);
    const input = screen.getByLabelText('Ingrediente 1');
    fireEvent.focus(input);
    expect(screen.getByRole('option', { name: /Harina/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Huevos frescos/ })).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'huev' } });
    expect(screen.queryByRole('option', { name: /Harina/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Huevos frescos/ }));
    expect(input).toHaveValue('Huevos frescos');
  });

  it('keeps what was written when it cannot be saved', async () => {
    vi.mocked(saveRecipeAction).mockResolvedValueOnce({ error: 'Las porciones van de 1 a 100.' });
    const recipe = { id: 'r-1', name: 'Pan', servings: 0, ingredients: [] };
    render(<RecipeForm recipe={recipe} products={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar receta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Las porciones');
    expect(screen.getByLabelText('Nombre de la receta')).toHaveValue('Pan');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('the week', () => {
  it('uses the servings of the recipe until someone changes them', async () => {
    const recipes = [
      { id: 'r-1', name: 'Pan', servings: 4 },
      { id: 'r-2', name: 'Sopa', servings: 6 },
    ];
    const days = [{ day: '2026-12-24', name: 'jueves' }];
    render(<PlanMealForm days={days} initialDay="2026-12-24" recipes={recipes} />);
    type('Receta', 'r-2');
    type('Comida', 'lunch');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar al menú' }));
    await waitFor(() =>
      expect(planMealAction).toHaveBeenCalledWith({
        day: '2026-12-24',
        slot: 'lunch',
        recipeId: 'r-2',
        servings: 6,
      }),
    );
  });

  it('lets a helper open a meal but not remove it', () => {
    const meal: PlannedMeal = {
      id: 'm-1',
      day: '2026-12-24',
      slot: 'dinner',
      servings: 4,
      confirmed: false,
      recipe: { id: 'r-1', name: 'Pan', servings: 4, ingredients: [] },
    };
    render(<DayMeals name="jueves" isToday canRemove={false} meals={[meal]} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/menu/m-1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
