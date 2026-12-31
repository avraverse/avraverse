import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ImportBulkPage from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('./actions', () => ({
  importBulkAction: vi.fn().mockResolvedValue({ batchId: 'b1', imported: 2, skipped: 0, lines: 3 }),
  undoBulkAction: vi.fn().mockResolvedValue({ removed: 2 }),
}));

describe('ImportBulkPage', () => {
  it('sample shows duplicate + error rows, confirms only importable receipts, undoes', async () => {
    render(<ImportBulkPage />);
    fireEvent.click(screen.getByText('Probar con un ejemplo'));
    expect(await screen.findAllByText('Repetido, se saltea')).toHaveLength(2);
    expect(screen.getAllByText(/missing-name/)[0]).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Importar 2 tickets/ }));
    expect(await screen.findByText(/Importados/)).toBeTruthy();
    fireEvent.click(screen.getByText('Deshacer esta importación'));
    await waitFor(() => expect(screen.getByText('Importación deshecha.')).toBeTruthy());
  });
});
