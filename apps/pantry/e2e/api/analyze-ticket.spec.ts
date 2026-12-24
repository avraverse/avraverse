/**
 * E2E API tests for POST /api/analyze-ticket
 *
 * Uses Playwright's `request` fixture (API mode — no browser).
 * Only error paths: real receipts are personal data, so there are no sample files here.
 *
 * Item shape expected from the API:
 *   { name: string; qty: number; unit: string; price: number; category: string }
 */
import { test, expect } from '@playwright/test';

// ---------------------------------------------------------------------------
// Error path — invalid PDF (plain text disguised as PDF)
// ---------------------------------------------------------------------------
test('POST /api/analyze-ticket — invalid PDF: returns HTTP 500 with JSON error', async ({ request }) => {
  const fakePdfBuffer = Buffer.from('This is definitely not a PDF file, just plain text.');

  const response = await request.post('/api/analyze-ticket', {
    multipart: {
      file: {
        name: 'fake.pdf',
        mimeType: 'application/pdf',
        buffer: fakePdfBuffer,
      },
    },
  });

  // Must return 500 with JSON — never HTML (no unhandled crash)
  expect(response.status()).toBe(500);

  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).toContain('application/json');

  const body = await response.json();
  expect(typeof body.error).toBe('string');
  expect(body.error.length).toBeGreaterThan(0);
});

// ---------------------------------------------------------------------------
// Error path — no file in body
// ---------------------------------------------------------------------------
test('POST /api/analyze-ticket — no file: returns 400 with JSON error', async ({ request }) => {
  const response = await request.post('/api/analyze-ticket', {
    multipart: {},
  });

  expect(response.status()).toBe(400);

  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).toContain('application/json');

  const body = await response.json();
  expect(typeof body.error).toBe('string');
});
