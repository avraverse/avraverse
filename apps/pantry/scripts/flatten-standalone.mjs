// Next traces Pantry from the monorepo root (linked ../../packages), so the
// standalone output nests at .next/standalone/apps/pantry/.next. OpenNext
// expects .next/standalone/.next. Copy the nested .next and node_modules up
// one level so the adapter finds them. Run after `next build`, before
// `opennextjs-cloudflare build --skipNextBuild`.
import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const standalone = path.join(appDir, '.next/standalone');
const nested = path.join(standalone, 'apps/pantry');

if (!existsSync(path.join(nested, '.next'))) {
  console.log('flatten-standalone: no nested output, nothing to do');
  process.exit(0);
}
cpSync(path.join(nested, '.next'), path.join(standalone, '.next'), {
  recursive: true,
  verbatimSymlinks: true,
});
if (existsSync(path.join(nested, 'node_modules'))) {
  cpSync(
    path.join(nested, 'node_modules'),
    path.join(standalone, 'node_modules'),
    { recursive: true, force: false, verbatimSymlinks: true },
  );
}
console.log('flatten-standalone: copied apps/pantry output to standalone root');
