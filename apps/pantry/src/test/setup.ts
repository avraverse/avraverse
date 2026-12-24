import '@testing-library/jest-dom';
import { vi } from 'vitest';

// next/navigation redirect() throws internally to stop Server Component render.
// Mocks must replicate this — a plain vi.fn() will let code run past the redirect and crash.
// Pattern:
//   vi.mock('next/navigation', () => ({
//     redirect: vi.fn().mockImplementation((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); }),
//   }));
//   await expect(Component(props)).rejects.toThrow('NEXT_REDIRECT:/target');

// Pages and server actions read the language from the request. Tests run in Spanish, the language of the code.
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ value: 'es' }), getAll: () => [], set: () => {}, delete: () => {} })),
  headers: vi.fn(async () => new Headers()),
}));
