import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('installed app name', () => {
  it('manifest installs as Avra Pantry, like the other Avraverse apps', () => {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), 'public/manifest.json'), 'utf8'),
    );
    expect(manifest.name).toBe('Avra Pantry');
    expect(manifest.short_name).toBe('Avra Pantry');
  });

  it('page and home-screen titles match the installed name', () => {
    const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(layout).toContain("title: 'Avra Pantry'");
    expect(layout).toContain("appleWebApp: { capable: true, title: 'Avra Pantry' }");
  });
});
