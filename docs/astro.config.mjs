import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import starlight from '@astrojs/starlight';
import { unified } from '@astrojs/markdown-remark';

import { withTheme } from './src/preset/theme/with-theme.js';
import { rehypeInlineCodeBreaks } from './src/preset/theme/inline-code-breaks.js';
import {
  polipagePreset,
  enforcePageShape,
  canonicalSlugs,
  PROFILES,
} from './src/preset/index.js';

// The preset lives at docs/src/preset/. It's vendored from the
// sdk-docs-preset reference repo; see docs/src/preset/README.md.
// The `@preset` alias is what every MDX file uses to import shared
// components (e.g. `@preset/components/ApiKeyCallout.astro`) and the
// shared CSS path (`@preset/styles/poli-page.css`).
const presetRoot = fileURLToPath(new URL('./src/preset', import.meta.url));

// Pages embed their code from the example app's files: `@example-app/…?raw`.
const exampleAppRoot = fileURLToPath(new URL('../example-app', import.meta.url));

// The site has no home page (`/` redirects to the Install page, below), but the
// preset's integration profile lists `index.mdx` as a required page. The preset is
// vendored and never edited here, so the requirement is dropped from this site's
// config instead.
PROFILES.integration.requiredPages = PROFILES.integration.requiredPages.filter(
  (page) => page !== 'index.mdx',
);

// The page-set lint, with the integration profile. It goes in both places:
// `markdown.processor` lints `.md` pages, `mdx()` lints `.mdx` pages.
const lint = [enforcePageShape, [canonicalSlugs, { profile: 'integration' }]];

// Keeps inline code chips whole and wraps tables so a wide one scrolls (the
// theme's plugin). Same two places as the lint.
const rehypePlugins = [rehypeInlineCodeBreaks];

// Run `astro build` from this folder (`npm run build` in docs/): the preset
// and the lint read the pages from the working directory.
export default defineConfig({
  site: 'https://poli-page.github.io',
  base: '/nextjs',
  // The site has no home page: `/` opens the Install page.
  redirects: { '/': '/nextjs/getting-started/install/' },
  vite: {
    resolve: {
      alias: { '@preset': presetRoot, '@example-app': exampleAppRoot },
    },
  },
  markdown: {
    processor: unified({ remarkPlugins: lint, rehypePlugins }),
  },
  integrations: [
    starlight(
      withTheme(
        polipagePreset({
          profile: 'integration',
          framework: 'Next.js',
          repo: 'poli-page/nextjs',
        }),
      ),
    ),
    // After starlight(), so Starlight uses this mdx() instead of its own.
    mdx({ optimize: true, gfm: true, remarkPlugins: lint, rehypePlugins }),
  ],
});
