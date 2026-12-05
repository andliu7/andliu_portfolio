import { sites } from '@openai/sites-vite-plugin';
import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';
import hostingConfig from './.openai/hosting.json';

// The build tool's config. `npm run dev` and `npm run build` run vinext, which runs Vite, which
// reads this file. Nothing in the site imports it. It wires up four things:
//   vinext()      the Next App Router API (app/layout.tsx, app/page.tsx, 'use client') on Vite
//   tailwindcss   Tailwind, as a PostCSS plugin, for the class names in the components
//   sites()       the hosting plugin that goes with .openai/hosting.json
//   cloudflare()  runs vinext's server code in Cloudflare's Workers runtime on this machine.
//                 This is separate from worker/, the chat and contact Worker, which has its
//                 own wrangler.toml and is deployed on its own.
// The d1 and r2 blocks only fill in when .openai/hosting.json names a database or a bucket.
const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  '00000000-0000-4000-8000-000000000000';

// JavaScript: destructuring. Pulls the keys d1 and r2 out of the imported JSON into two constants.
const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === 'seatbelt';

// The settings handed to the cloudflare() plugin below. `d1 ? [ ... ] : []` is the conditional
// operator (Python's `x if cond else y`): one binding when a name is set, else none.
const localBindingConfig = {
  main: 'vinext/server/fetch-handler',
  compatibility_flags: ['nodejs_compat'],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: 'site-creator-d1',
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: 'site-creator-r2',
        },
      ]
    : [],
};

// defineConfig is given a function, so the config can be worked out at start-up; it is async so
// the plugin import below can wait until the environment variables are set.
export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  // JavaScript: `a ??= b` sets a only if it is null or undefined, so a value already set in the
  // shell wins.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  // `await import(...)` is a dynamic import: it loads the module here, at this line, instead of
  // at the top of the file, which is the point of the comment above.
  const { cloudflare } = await import('@cloudflare/vite-plugin');

  return {
    css: { postcss: { plugins: [tailwindcss()] } },
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
        config: localBindingConfig,
      }),
    ],
  };
});
