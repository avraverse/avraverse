import type { ShoppingItem } from '@avraverse/shopping';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addBaseListAction,
  addToShoppingListAction,
  changeQuantityAction,
  finishShoppingAction,
  removeFromShoppingListAction,
  saveBaseListItemAction,
  tickAction,
} from './actions';
import AddMissingButton from '../_components/AddMissingButton';
import AddItemForm from './AddItemForm';
import BaseList from './base/BaseList';
import FinishShopping from './FinishShopping';
import ShoppingList from './ShoppingList';
import Suggestions from './Suggestions';

const { refresh, push } = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push }) }));
vi.mock('./actions', () => ({
  addBaseListAction: vi.fn(async () => ({ added: 2 })),
  addToShoppingListAction: vi.fn(async () => ({})),
  changeQuantityAction: vi.fn(async () => ({})),
  finishShoppingAction: vi.fn(async () => ({})),
  removeFromShoppingListAction: vi.fn(async () => ({})),
  saveBaseListItemAction: vi.fn(async () => ({})),
  tickAction: vi.fn(async () => ({})),
}));

const milk: ShoppingItem = {
  id: 'i-1',
  pantryItemId: 'p-1',
  name: 'Leche',
  category: 'frescos',
  unit: 'L',
  quantity: 2,
  ticked: false,
};

beforeEach(() => vi.clearAllMocks());

describe('ShoppingList', () => {
  it('ticks, changes and removes a product', async () => {
    render(<ShoppingList items={[milk]} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Leche' }));
    await waitFor(() => expect(tickAction).toHaveBeenCalledWith('i-1', true));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Más Leche' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Más Leche' }));
    await waitFor(() => expect(changeQuantityAction).toHaveBeenCalledWith('i-1', 3));
    const remove = screen.getByRole('button', { name: 'Sacar Leche de la lista' });
    await waitFor(() => expect(remove).toBeEnabled());
    fireEvent.click(remove);
    await waitFor(() => expect(removeFromShoppingListAction).toHaveBeenCalledWith('i-1'));
  });

  it('never goes below one', () => {
    render(<ShoppingList items={[{ ...milk, quantity: 1 }]} />);
    expect(screen.getByRole('button', { name: 'Menos Leche' })).toBeDisabled();
  });

  it('reloads when the person comes back to it, because others change it too', () => {
    render(<ShoppingList items={[]} />);
    expect(screen.getByText('La lista está vacía.')).toBeInTheDocument();
    fireEvent(document, new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledOnce();
  });
});

describe('AddItemForm', () => {
  const rice = { id: 'p-2', name: 'Arroz', category: 'despensa' as const, unit: 'kg' };
  const add = (name: string) => {
    fireEvent.change(screen.getByLabelText('¿Qué falta?'), { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar a la lista' }));
  };

  it('uses the category and the unit of a product that the family has had', async () => {
    render(<AddItemForm categories={['frescos', 'despensa']} products={[rice]} />);
    add('arroz ');
    await waitFor(() =>
      expect(addToShoppingListAction).toHaveBeenCalledWith([
        { pantryItemId: 'p-2', name: 'arroz ', category: 'despensa', unit: 'kg', quantity: 1 },
      ]),
    );
    await waitFor(() => expect(screen.getByLabelText('¿Qué falta?')).toHaveValue(''));
  });

  it('offers only the categories the person can use', async () => {
    render(<AddItemForm categories={['limpieza']} products={[]} />);
    expect(screen.getAllByRole('option')).toHaveLength(1);
    add('Lavandina');
    await waitFor(() =>
      expect(addToShoppingListAction).toHaveBeenCalledWith([
        expect.objectContaining({ pantryItemId: null, name: 'Lavandina', category: 'limpieza' }),
      ]),
    );
  });
});

describe('FinishShopping', () => {
  it('leaves the pantry to the ticket when there is one', async () => {
    render(<FinishShopping />);
    fireEvent.click(screen.getByRole('button', { name: 'Voy a importar el ticket' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/import-ticket'));
    expect(finishShoppingAction).toHaveBeenCalledWith(false);
  });
});

describe('Suggestions', () => {
  it('adds one or all of them, and only when someone asks', async () => {
    const rice = { ...milk, pantryItemId: 'p-2', name: 'Arroz' };
    render(<Suggestions suggestions={[milk, rice]} />);
    expect(addToShoppingListAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar todo' }));
    await waitFor(() => expect(addToShoppingListAction).toHaveBeenCalledWith([milk, rice]));
  });
});

describe('the base list', () => {
  it('changes how much the family wants to have', async () => {
    const base = { name: 'Leche', category: 'frescos', unit: 'L', quantity: 2, stock: 1 };
    render(<BaseList items={[{ ...base, pantryItemId: 'p-1' }]} />);
    expect(screen.getByText('En casa: 1 L')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Menos Leche' }));
    await waitFor(() =>
      expect(saveBaseListItemAction).toHaveBeenCalledWith({ pantryItemId: 'p-1', quantity: 1 }),
    );
  });

  it('says how many products were missing', async () => {
    render(<AddMissingButton action={addBaseListAction} nothing="No falta nada." />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('2');
    vi.mocked(addBaseListAction).mockResolvedValueOnce({ added: 0 });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText('No falta nada.')).toBeInTheDocument();
  });
});
