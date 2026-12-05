import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// The class-name helper (components.json, the shadcn config, names this file as "utils").
// clsx turns its arguments (strings, arrays, objects like { 'is-open': open }, and false or
// undefined, which it skips) into one class string. twMerge then settles conflicts between
// Tailwind classes by keeping the later one, so a caller's `p-2`, passed last, wins over a
// component's own `p-4` instead of both being applied.
//
// Used by: components/ui/alert-dialog.tsx, button.tsx, cloudscape.tsx, dialog.tsx,
// thinking-indicator.tsx and components/site/umd/lava-card.tsx.
//
// TypeScript: `...inputs` collects every argument into one array (Python's *args), and
// `import { clsx, type ClassValue }` brings in a function and, marked with `type`, a type that
// exists only for the checker.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
