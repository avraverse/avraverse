import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ConsumeButton from './ConsumeButton';

vi.mock('../actions', () => ({
  consumeProductAction: vi.fn().mockResolvedValue({}),
  restockProductAction: vi.fn().mockResolvedValue({}),
}));

import { consumeProductAction, restockProductAction } from '../actions';

describe('ConsumeButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the consume button', () => {
    render(<ConsumeButton productId="p-1" currentStock={3} />);
    expect(screen.getByRole('button', { name: /consumir/i })).toBeInTheDocument();
  });

  it('button is disabled when currentStock is 0', () => {
    render(<ConsumeButton productId="p-1" currentStock={0} />);
    expect(screen.getByRole('button', { name: /consumir/i })).toBeDisabled();
  });

  it('clicking with stock > 0 calls consumeProductAction with the productId', async () => {
    render(<ConsumeButton productId="p-1" currentStock={3} />);
    fireEvent.click(screen.getByRole('button', { name: /consumir/i }));
    await waitFor(() => {
      expect(consumeProductAction).toHaveBeenCalledWith('p-1', 1);
    });
  });

  it('does not call consumeProductAction when stock is 0', () => {
    render(<ConsumeButton productId="p-1" currentStock={0} />);
    fireEvent.click(screen.getByRole('button', { name: /consumir/i }));
    expect(consumeProductAction).not.toHaveBeenCalled();
  });

  it('shows error message when action returns an error', async () => {
    vi.mocked(consumeProductAction).mockResolvedValue({ error: 'Stock insuficiente' });
    render(<ConsumeButton productId="p-1" currentStock={3} />);
    fireEvent.click(screen.getByRole('button', { name: /consumir/i }));
    await waitFor(() => {
      expect(screen.getByText('Stock insuficiente')).toBeInTheDocument();
    });
  });

  it('offers undo after consuming, and undo restocks', async () => {
    vi.mocked(consumeProductAction).mockResolvedValue({});
    render(<ConsumeButton productId="p-1" currentStock={3} />);
    fireEvent.click(screen.getByRole('button', { name: /consumir/i }));
    const undo = await screen.findByRole('button', { name: /deshacer/i });
    fireEvent.click(undo);
    await waitFor(() => expect(restockProductAction).toHaveBeenCalledWith('p-1', 1));
  });

  it('eggs: 24-pack, spend 3, toast says 21 left, undo restocks 3/24', async () => {
    render(<ConsumeButton productId="p-1" currentStock={1} pack={{ amount: 24, measure: 'piece' }} unit="ud" />);
    fireEvent.click(screen.getByRole('button', { name: /consumir/i }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    await waitFor(() => expect(consumeProductAction).toHaveBeenCalledWith('p-1', 0.125));
    expect(await screen.findByText(/Quedan 21/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /deshacer/i }));
    await waitFor(() => expect(restockProductAction).toHaveBeenCalledWith('p-1', 0.125));
  });

  it('error message is not visible by default', () => {
    render(<ConsumeButton productId="p-1" currentStock={3} />);
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  });
});
