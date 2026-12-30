'use client';

import { versionStamp } from '@avraverse/platform/build-info';
import { useLocale } from '@/i18n/client';
import pkg from '../../package.json';

/**
 * The common Avraverse version stamp (docs/version-stamps.md), shared
 * formatter from @avraverse/platform, always in the bottom footer like
 * every other app — never under the title. Commit and build time are set
 * in next.config.ts at build.
 */
export default function VersionFooter() {
  const locale = useLocale();
  const stamp = versionStamp(
    'Family Pantry',
    {
      version: process.env.NEXT_PUBLIC_BUILD_VERSION || 'dev',
      deployedAt: process.env.NEXT_PUBLIC_BUILD_AT || new Date().toISOString(),
    },
    locale,
    `v${pkg.version}`,
  );
  return (
    <footer className="pb-8 pt-10 text-center">
      <p className="text-xs text-gray-400">{stamp}</p>
    </footer>
  );
}
