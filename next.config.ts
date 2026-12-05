import type { NextConfig } from 'next';

// The Next-style config, which vinext reads (vinext gives the Next App Router API on top of
// Vite; see vite.config.ts). The one setting, output: 'export', asks for a static site: every
// page is rendered to HTML at build time, into dist/client, and no server is needed to host it.
// TypeScript: `import type` brings in a type only, and `nextConfig: NextConfig` checks the
// object against it, so a misspelt option is an error in the editor.
const nextConfig: NextConfig = {
  output: 'export',
};

export default nextConfig;
