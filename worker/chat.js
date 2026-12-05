// The Cloudflare Worker entry (wrangler.toml: main = "chat.js"). Not deployed by the site
// build; the deploy steps are in wrangler.toml.
//
// system-prompt.txt is generated from lib/site.ts by scripts/build-system-prompt.mjs and bundled
// as a text module (the [[rules]] Text block in wrangler.toml). Rebuild it whenever lib/site.ts
// changes; scripts/check-text.mjs fails while it is stale.
//
// Two routes: POST /contact is the contact form's mailer (contact.js, setup in CONTACT.md);
// every other path is the chat, as before.
//
// Used by: nothing imports this file. Cloudflare runs it; the browser reaches it from
// components/chat/chat-panel.tsx (the chat) and components/site/contact-form.tsx (the form), both
// at the address in NEXT_PUBLIC_CHAT_URL. Leans on: handler.js, contact.js, lib/site.ts (EMAIL only).
//
// JavaScript: these are ES module imports, the same idea as Python's `from x import y`. Wrangler
// bundles them into one file at deploy time, which is also why a .txt and a .ts file can be
// imported here: the bundler turns each into JavaScript first.
import SYSTEM_PROMPT from './system-prompt.txt';
import { EMAIL } from '../lib/site.ts';
import { handle } from './handler.js';
import { handleContact } from './contact.js';

// The form's daily counter, a Durable Object: its class has to be exported from the entry file.
// JavaScript: `export { X } from './file'` passes another file's export straight through.
export { ContactGate } from './contact.js';

// Pattern: a Worker is an object with a fetch(request, env) method, and it is the default export.
// Cloudflare calls fetch once per HTTP request and sends back whatever Response it returns (or a
// Promise of one). `env` carries the settings and secrets from wrangler.toml; there is no
// process.env here. The last argument to each handler is its dependencies, passed in so the tests
// can swap them (worker/*.test.mjs call handle and handleContact directly, never this file).
const worker = {
  /** @param {Request} request @param {Record<string, any>} env */
  fetch(request, env) {
    if (new URL(request.url).pathname === '/contact') return handleContact(request, env, { to: EMAIL });
    return handle(request, env, { system: SYSTEM_PROMPT });
  },
};

export default worker;
